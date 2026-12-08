import { screen } from '@testing-library/angular';

import { Screen, open } from '../../testing';
import { ServiceOrdersPage } from './service-orders-page';

const URL = '/os-service/service-orders';
const order = {
  id: 5,
  customer_id: 1,
  vehicle_id: 7,
  status: 'Recebida',
  priority: 'Normal',
  mechanic_name: null,
  started_at: null,
  finished_at: null,
  created_at: '2026-12-07T10:00:00Z',
  history: [],
};
const inDiagnosis = { ...order, status: 'Em diagnóstico', mechanic_name: 'João' };
const saga = {
  id: 'saga-1',
  status: 'STARTED',
  stock: 'PENDING',
  paid: false,
  total: '110.00',
  approval_url: null,
  failure_reason: null,
};
const customer = {
  id: 1,
  name: 'Ana',
  email: 'ana@example.com',
  address: 'Rua A',
  phone: null,
  status: 'Ativo',
  documents: [],
};
const vehicle = {
  id: 7,
  customer_id: 1,
  plate: 'ABC1D23',
  state: 'SP',
  city: 'Campinas',
  color: 'Azul',
  brand: 'Fiat',
  model: 'Uno',
  year: 2010,
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });

async function openPage(orders: readonly object[], total = orders.length): Promise<Screen> {
  const page = await open(ServiceOrdersPage);
  await page.reply('GET', '/os-service/customers', [customer]);
  await page.reply('GET', '/os-service/vehicles', [vehicle]);
  await page.reply('GET', URL, { items: orders, total });
  return page;
}

async function openOrder(current: object, currentSaga?: object): Promise<Screen> {
  const page = await openPage([current]);
  await page.user.click(button(/Ana/));
  await page.reply('GET', `${URL}/5`, current);
  await page.reply('GET', `${URL}/5/saga`, currentSaga ?? {}, currentSaga ? 200 : 404);
  return page;
}

describe('ServiceOrdersPage', () => {
  it('should open an order for the owner of the vehicle', async () => {
    const { user, reply } = await openPage([]);
    await user.click(button('Abrir OS'));
    await user.selectOptions(screen.getByLabelText('Veículo'), 'ABC1D23 - Ana');
    await user.click(screen.getAllByRole('button', { name: 'Abrir OS' })[1] as HTMLElement);
    expect(await reply('POST', URL, order, 201)).toEqual({
      vehicle_id: 7,
      customer_id: 1,
      priority: 'Normal',
    });
    await reply('GET', `${URL}/5`, order);
    await reply('GET', `${URL}/5/saga`, {}, 404);
    expect(screen.getByText('Fiat Uno (ABC1D23)')).toBeTruthy();
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('should filter and change pages', async () => {
    const { user, http } = await openPage([{ ...order, customer_id: 9, vehicle_id: 9 }], 21);
    const params = () => {
      const call = http.expectOne(({ url }) => url === URL);
      const sent = call.request.params.toString();
      call.flush({ items: [order], total: 21 });
      return sent;
    };
    expect(button(/Cliente #9/)).toBeTruthy();
    await user.click(button('Próxima'));
    expect(params()).toContain('page=2');
    expect(await screen.findByText('Página 2 de 2')).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Status'), 'Entregue');
    expect(params()).toMatch(/page=1&.*status=Entregue/);
    await user.click(screen.getByLabelText('Incluir encerradas'));
    expect(params()).toContain('include_closed=true');
  });

  it('should assign the mechanic, set the priority and correct the status', async () => {
    const { user, reply } = await openOrder(order);
    await user.type(screen.getByLabelText('Mecânico'), 'João');
    await user.click(button('Salvar mecânico'));
    expect(await reply('PATCH', `${URL}/5/assign-mechanic`, inDiagnosis)).toEqual({
      mechanic_name: 'João',
    });
    expect(button(/Ana.*Em diagnóstico/)).toBeTruthy();
    await reply('GET', '/execution-service/services', []);
    await reply('GET', '/execution-service/products', []);

    await user.selectOptions(screen.getByLabelText('Prioridade'), 'Alta');
    await user.click(button('Salvar prioridade'));
    const urgent = { ...inDiagnosis, priority: 'Alta' };
    expect(await reply('PATCH', `${URL}/5/priority`, urgent)).toEqual({ priority: 'Alta' });

    await user.click(screen.getByText('Correção administrativa de status'));
    await user.selectOptions(screen.getByLabelText('Novo status'), 'Recebida');
    await user.type(screen.getAllByLabelText('Motivo')[0] as HTMLElement, 'engano');
    await user.click(button('Corrigir status'));
    expect(await reply('PATCH', `${URL}/5/status-override`, order)).toEqual({
      status: 'Recebida',
      reason: 'engano',
    });
  });

  it('should request the budget with the chosen services', async () => {
    const { user, reply } = await openOrder(inDiagnosis);
    const service = {
      id: 's1',
      name: 'Troca de óleo',
      base_price: '80.00',
      estimated_hours: '1.00',
      description: null,
      product_lines: [],
    };
    await reply('GET', '/execution-service/services', [service]);
    await reply('GET', '/execution-service/products', []);
    const choice = screen.getByLabelText(/Troca de óleo/);
    await user.click(choice);
    await user.click(choice);
    expect((button('Gerar orçamento') as HTMLButtonElement).disabled).toBe(true);
    await user.click(choice);
    await user.click(button('Gerar orçamento'));
    expect(await reply('POST', `${URL}/5/budget`, saga, 202)).toEqual({
      service_ids: ['s1'],
      products: [],
    });
    expect(screen.getByText('Gerando o orçamento')).toBeTruthy();
    expect(screen.queryByText('Novo orçamento')).toBeNull();
  });

  it('should cancel the budget with a reason', async () => {
    const { user, reply } = await openOrder(inDiagnosis, saga);
    await user.type(screen.getByLabelText('Motivo do cancelamento'), 'desistiu');
    await user.click(button('Cancelar orçamento'));
    const compensating = { ...saga, status: 'COMPENSATING', failure_reason: 'desistiu' };
    const sent = await reply('POST', `${URL}/5/budget/cancel`, compensating, 202);
    expect(sent).toEqual({ reason: 'desistiu' });
    expect(screen.getByText('desistiu')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancelar orçamento' })).toBeNull();
  });

  it('should deliver a finished order', async () => {
    const times = { started_at: order.created_at, finished_at: order.created_at };
    const finished = { ...inDiagnosis, ...times, status: 'Finalizada' };
    const { user, reply } = await openOrder(finished, { ...saga, status: 'COMPLETED' });
    await user.click(button('Entregar veículo'));
    await reply('POST', `${URL}/5/deliver`, { ...finished, status: 'Entregue' });
    expect(screen.queryByRole('button', { name: 'Entregar veículo' })).toBeNull();
  });

  it('should refuse an approval link that is not http', async () => {
    await openOrder(inDiagnosis, { ...saga, approval_url: 'javascript:alert(1)' });
    expect(screen.getByRole('alert').textContent).toContain('formato inesperado');
  });
});

describe('saga follow-up', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }));
  afterEach(() => vi.useRealTimers());

  it('should update by itself, keep the typed text and stop at the end', async () => {
    const { user, reply, http } = await openOrder(inDiagnosis, saga);
    await user.type(screen.getByLabelText('Motivo do cancelamento'), 'desis');

    vi.advanceTimersByTime(4_000);
    await reply('GET', `${URL}/5`, inDiagnosis);
    const approval = { status: 'AWAITING_APPROVAL', approval_url: 'https://example.com/b/1' };
    await reply('GET', `${URL}/5/saga`, { ...saga, ...approval });
    expect(screen.getByRole('link', { name: /aprovar e pagar/ }).getAttribute('href')).toBe(
      'https://example.com/b/1',
    );
    expect((screen.getByLabelText('Motivo do cancelamento') as HTMLInputElement).value).toBe(
      'desis',
    );

    vi.advanceTimersByTime(4_000);
    await reply('GET', `${URL}/5`, {}, 503);
    http.match(`${URL}/5/saga`);
    expect(screen.queryByRole('alert')).toBeNull();

    vi.advanceTimersByTime(4_000);
    await reply('GET', `${URL}/5`, { ...inDiagnosis, status: 'Finalizada' });
    await reply('GET', `${URL}/5/saga`, { ...saga, status: 'COMPLETED', paid: true });
    expect(screen.getByText('Concluída')).toBeTruthy();

    vi.advanceTimersByTime(12_000);
    http.expectNone(`${URL}/5`);
  });
});
