import { screen } from '@testing-library/angular';

import { open } from '../../testing';
import { ORDERS_URL, budget, orderIn, replyCars, saga } from '../../testing-data';
import { OrderPage } from './order-page';

const URL = `${ORDERS_URL}/5`;
const BUDGETS = '/billing-service/budgets';
const waiting = orderIn('Aguardando aprovação');
const button = (name: string) => screen.getByRole('button', { name });
const heading = (name: string) => screen.getByRole('heading', { name });

async function openOrder(order: object, currentSaga?: object, budgetStatus = 200) {
  const page = await open(OrderPage, { id: '5' });
  await replyCars(page);
  await page.reply('GET', URL, order);
  await page.reply('GET', `${URL}/saga`, currentSaga ?? {}, currentSaga ? 200 : 404);
  if (currentSaga) await page.reply('GET', BUDGETS, [budget], budgetStatus);
  return page;
}

describe('OrderPage', () => {
  it('should assign the mechanic when the car arrives', async () => {
    const { user, reply } = await openOrder(orderIn('Recebida'));
    expect(heading('Fiat Uno de Ana Lima')).toBeTruthy();
    await user.type(screen.getByLabelText('Mecânico'), 'João');
    await user.click(button('Definir mecânico'));
    const sent = await reply('PATCH', `${URL}/assign-mechanic`, orderIn('Em diagnóstico'));
    expect(sent).toEqual({ mechanic_name: 'João' });
    expect(screen.getByRole('link', { name: 'Montar orçamento' }).getAttribute('href')).toBe(
      '/ordens/5/orcamento',
    );
  });

  it('should change the mechanic with a reason', async () => {
    const order = orderIn('Em diagnóstico');
    const { user, reply } = await openOrder(order);
    await user.click(button('Trocar mecânico'));
    await user.clear(screen.getByLabelText('Mecânico'));
    await user.type(screen.getByLabelText('Mecânico'), 'Sandra');
    await user.type(screen.getByLabelText('Motivo da troca'), 'folga');
    await user.click(button('Salvar mecânico'));
    const changed = { ...order, mechanic_name: 'Sandra' };
    expect(await reply('PATCH', `${URL}/assign-mechanic`, changed)).toEqual({
      mechanic_name: 'Sandra',
      reason: 'folga',
    });
    expect(screen.queryByLabelText('Motivo da troca')).toBeNull();
  });

  it('should change the priority and correct the status', async () => {
    const order = orderIn('Em diagnóstico');
    const { user, reply } = await openOrder(order);
    await user.click(button('Mudar prioridade'));
    await user.selectOptions(screen.getByLabelText('Prioridade'), 'Alta');
    await user.click(button('Salvar prioridade'));
    const urgent = { ...order, priority: 'Alta' };
    expect(await reply('PATCH', `${URL}/priority`, urgent)).toEqual({ priority: 'Alta' });

    await user.click(button('Corrigir status'));
    await user.selectOptions(screen.getByLabelText('Novo status'), 'Recebida');
    await user.type(screen.getByLabelText('Motivo'), 'engano');
    await user.click(button('Salvar status'));
    expect(await reply('PATCH', `${URL}/status-override`, orderIn('Recebida'))).toEqual({
      status: 'Recebida',
      reason: 'engano',
    });
  });

  it('should copy the approval link', async () => {
    const { user } = await openOrder(waiting, saga);
    await user.click(button('Copiar link do orçamento'));
    expect(await navigator.clipboard.readText()).toBe('https://example.com/b/1');
    expect(await screen.findByText('Link copiado.')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Ver como cliente' }).getAttribute('href')).toBe(
      'https://example.com/b/1',
    );
  });

  it('should say when the link cannot be copied', async () => {
    const { user } = await openOrder(waiting, saga);
    vi.spyOn(navigator.clipboard, 'writeText').mockRejectedValue(new Error('denied'));
    await user.click(button('Copiar link do orçamento'));
    expect((await screen.findByRole('alert')).textContent).toContain('Não deu para copiar');
  });

  it('should refuse an approval link that is not http', async () => {
    const page = await open(OrderPage, { id: '5' });
    await replyCars(page);
    await page.reply('GET', URL, waiting);
    await page.reply('GET', `${URL}/saga`, { ...saga, approval_url: 'javascript:alert(1)' });
    expect(screen.getByRole('alert').textContent).toContain('formato inesperado');
  });

  it('should cancel the budget with a reason', async () => {
    const { user, reply } = await openOrder(waiting, saga);
    await user.click(button('Cancelar orçamento'));
    await user.type(screen.getByLabelText('Motivo do cancelamento'), 'desistiu');
    await user.click(button('Confirmar cancelamento'));
    const compensating = { ...saga, status: 'COMPENSATING', failure_reason: 'desistiu' };
    const sent = await reply('POST', `${URL}/budget/cancel`, compensating, 202);
    expect(sent).toEqual({ reason: 'desistiu' });
    expect(heading('Desfazendo o orçamento')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Cancelar orçamento' })).toBeNull();
  });

  it('should show what was undone and offer a new budget', async () => {
    const undone = { ...saga, status: 'COMPENSATED', failure_reason: 'Pagamento recusado' };
    await openOrder(orderIn('Em diagnóstico', 'budget_compensated', 'Pagamento recusado'), undone);
    expect(heading('O que foi desfeito')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Montar novo orçamento' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: 'Ver como cliente' })).toBeNull();
  });

  it('should send to the stock when a part is missing, even without the billing', async () => {
    const short = { ...saga, status: 'PREPARING', stock: 'SHORTAGE' };
    await openOrder(orderIn('Aguardando compra'), short, 503);
    expect(screen.getByRole('link', { name: 'Repor peça' })).toBeTruthy();
    expect(screen.queryByText('1 Filtro')).toBeNull();
  });

  it('should deliver a finished order', async () => {
    const completed = { ...saga, status: 'COMPLETED' };
    const { user, reply } = await openOrder(orderIn('Finalizada'), completed);
    await user.click(button('Entregar carro'));
    await reply('POST', `${URL}/deliver`, orderIn('Entregue'));
    expect(heading('Carro entregue')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Entregar carro' })).toBeNull();
  });
});

describe('saga follow-up', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] }));
  afterEach(() => vi.useRealTimers());

  it('should update by itself, keep the typed text and stop at the end', async () => {
    const started = { ...saga, status: 'STARTED', approval_url: null };
    const { user, reply, http } = await openOrder(waiting, started);
    expect(screen.queryByText('1 Filtro')).toBeNull();
    await user.click(button('Cancelar orçamento'));
    await user.type(screen.getByLabelText('Motivo do cancelamento'), 'desis');

    vi.advanceTimersByTime(4_000);
    await reply('GET', URL, waiting);
    await reply('GET', `${URL}/saga`, saga);
    await reply('GET', BUDGETS, [budget]);
    expect(screen.getByText('1 Filtro')).toBeTruthy();
    const reason = screen.getByLabelText('Motivo do cancelamento') as HTMLInputElement;
    expect(reason.value).toBe('desis');

    vi.advanceTimersByTime(4_000);
    await reply('GET', URL, {}, 503);
    http.match(`${URL}/saga`);
    expect(screen.queryByRole('alert')).toBeNull();

    vi.advanceTimersByTime(4_000);
    await reply('GET', URL, waiting);
    await reply('GET', `${URL}/saga`, saga);
    http.expectNone(BUDGETS);

    vi.advanceTimersByTime(4_000);
    await reply('GET', URL, orderIn('Finalizada'));
    await reply('GET', `${URL}/saga`, { ...saga, status: 'COMPLETED', paid: true });
    await reply('GET', BUDGETS, [{ ...budget, status: 'Pago' }]);
    expect(heading('O carro está pronto')).toBeTruthy();

    vi.advanceTimersByTime(12_000);
    http.expectNone(URL);
  });
});
