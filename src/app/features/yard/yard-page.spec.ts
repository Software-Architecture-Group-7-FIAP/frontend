import { screen } from '@testing-library/angular';

import { open } from '../../testing';
import { orderIn, replyCars, replyInShop, saga } from '../../testing-data';
import { Cars } from '../vehicles/cars';
import { toBoard } from './board';
import { YardPage } from './yard-page';

const QUEUE = '/execution-service/executions/queue';
const cars: Cars = new Map([
  [
    7,
    {
      id: 7,
      customerId: 1,
      plate: 'ABC1D23',
      name: 'Fiat Uno',
      detail: '',
      owner: 'Ana Lima',
      phone: '',
    },
  ],
]);

describe('toBoard', () => {
  it.each([
    [orderIn('Recebida'), 'Ana, chegou agora', 'Definir mecânico', ['/ordens', 5]],
    [
      orderIn('Em diagnóstico'),
      'Ana, em diagnóstico agora',
      'Montar orçamento',
      ['/ordens', 5, 'orcamento'],
    ],
    [
      orderIn('Em diagnóstico', 'budget_rejected'),
      'Ana, recusou o orçamento agora',
      'Refazer orçamento',
      ['/ordens', 5, 'orcamento'],
    ],
    [
      orderIn('Em diagnóstico', 'budget_compensated', 'Pagamento recusado (orçamento: x)'),
      'Ana, pagamento recusado agora',
      'Refazer orçamento',
      ['/ordens', 5, 'orcamento'],
    ],
    [
      orderIn('Em diagnóstico', 'budget_compensated', 'Cancelado por admin: x'),
      'Ana, orçamento cancelado agora',
      'Refazer orçamento',
      ['/ordens', 5, 'orcamento'],
    ],
    [orderIn('Aguardando compra'), 'Ana, falta peça agora', 'Repor peça', ['/estoque']],
    [orderIn('Finalizada'), 'Ana, pronta agora', 'Entregar', ['/ordens', 5]],
  ])('should ask the desk for an action when it is their turn', (order, note, action, link) => {
    expect(toBoard([order], cars, []).desk).toMatchObject([{ note, action, link }]);
  });

  it('should put the refused payment before the car that just arrived', () => {
    const arrived = { ...orderIn('Recebida'), id: 1 };
    const refused = { ...orderIn('Em diagnóstico', 'budget_rejected'), id: 2 };
    expect(toBoard([arrived, refused], cars, []).desk.map(({ id }) => id)).toEqual([2, 1]);
  });

  it.each([
    [orderIn('Aguardando aprovação'), [], 'Com o cliente', 'Ana, sem resposta agora'],
    [orderIn('Aguardando início'), [], 'Com o cliente', 'Ana, pagando'],
    [orderIn('Aguardando início'), [5], 'Na fila', 'Normal, agora'],
    [orderIn('Em execução'), [5], 'Em reparo', 'João, agora'],
  ])('should place the car in its lane', (order, queue, name, note) => {
    const { desk, lanes } = toBoard([order], cars, queue);
    expect(desk).toEqual([]);
    expect(lanes.filter((lane) => lane.cars.length)).toMatchObject([{ name, cars: [{ note }] }]);
  });

  it('should follow the workshop order in the queue', () => {
    const orders = [1, 2].map((id) => ({ ...orderIn('Aguardando início'), id }));
    const [, queued] = toBoard(orders, cars, [2, 1]).lanes;
    expect(queued?.cars.map(({ id }) => id)).toEqual([2, 1]);
  });
});

describe('YardPage', () => {
  it('should show the cars and filter by plate', async () => {
    const page = await open(YardPage);
    await replyCars(page);
    await replyInShop(page, [orderIn('Recebida')]);
    await page.reply('GET', QUEUE, []);
    expect(screen.getByRole('heading', { name: '1 carro no pátio' })).toBeTruthy();
    const search = screen.getByLabelText('Buscar por placa ou cliente');
    await page.user.type(search, 'abc');
    expect(screen.getByText('Fiat Uno')).toBeTruthy();
    await page.user.type(search, 'zzz');
    expect(screen.getByText('Nenhum carro esperando a recepção.')).toBeTruthy();
  });

  it('should say the system is off and try again', async () => {
    const page = await open(YardPage);
    await page.reply('GET', QUEUE, {}, 503);
    expect(screen.getByRole('alert').textContent).toContain('sistema desligado');
    page.http.match(() => true);
    await page.user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await replyCars(page);
    await replyInShop(page, []);
    await page.reply('GET', QUEUE, []);
    expect(screen.getByRole('heading', { name: 'Nenhum carro no pátio' })).toBeTruthy();
  });

  it('should keep the cars on screen when the refresh fails', async () => {
    const page = await open(YardPage);
    await replyCars(page);
    await replyInShop(page, [orderIn('Recebida')]);
    await page.reply('GET', QUEUE, []);
    document.dispatchEvent(new Event('visibilitychange'));
    await page.reply('GET', QUEUE, { detail: saga.id }, 500);
    expect(screen.getByRole('alert').textContent).toContain('saga-1');
    expect(screen.getByText('Fiat Uno')).toBeTruthy();
  });
});

describe('PageState', () => {
  beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] }));
  afterEach(() => vi.useRealTimers());

  it('should explain the wait when the database is waking up', async () => {
    await open(YardPage);
    expect(screen.getByRole('status').textContent).toContain('Carregando');
    vi.advanceTimersByTime(3_000);
    vi.useRealTimers();
    expect(await screen.findByText(/estava em pausa/)).toBeTruthy();
  });
});
