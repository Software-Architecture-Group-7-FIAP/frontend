import { budget, orderIn, saga } from '../../testing-data';
import { nextStep, undoneSteps } from './next-step';
import { Saga, ServiceOrder } from './service-orders';

const inStatus = (status: ServiceOrder['status'], type?: string) => orderIn(status, type);
const withSaga = (change: Partial<Saga>): Saga => ({ ...saga, ...change });
const refusedOrder = inStatus('Em diagnóstico', 'budget_compensated');
const plain = (text: string) => text.replace(/\s/g, ' ');

const compensated = (failure_reason: string) => withSaga({ status: 'COMPENSATED', failure_reason });
const short = withSaga({ status: 'PREPARING', stock: 'SHORTAGE' });

describe('nextStep', () => {
  it.each<[string, ServiceOrder, Saga | undefined]>([
    ['Quem vai cuidar do carro?', inStatus('Recebida'), undefined],
    ['Monte o orçamento', inStatus('Em diagnóstico'), undefined],
    ['Gerando o orçamento', inStatus('Em diagnóstico'), withSaga({ status: 'STARTED' })],
    ['Ana precisa aprovar e pagar', inStatus('Aguardando aprovação'), saga],
    [
      'Ana aprovou. Falta o pagamento',
      inStatus('Aguardando início'),
      withSaga({ status: 'PREPARING' }),
    ],
    [
      'Pago. Reservando as peças',
      inStatus('Aguardando início'),
      withSaga({ status: 'PREPARING', paid: true }),
    ],
    ['Falta peça no estoque', inStatus('Aguardando compra'), short],
    [
      'Pago. O carro está na fila da oficina',
      inStatus('Aguardando início'),
      withSaga({ status: 'QUEUED' }),
    ],
    ['João está com o carro', inStatus('Em execução'), withSaga({ status: 'EXECUTING' })],
    ['Desfazendo o orçamento', inStatus('Aguardando início'), withSaga({ status: 'COMPENSATING' })],
    [
      'O pagamento de R$ 110,00 foi recusado',
      refusedOrder,
      compensated('Pagamento recusado (orçamento: x)'),
    ],
    [
      'Ana recusou o orçamento',
      inStatus('Em diagnóstico', 'budget_rejected'),
      compensated('Orçamento recusado pelo cliente'),
    ],
    [
      'O reparo não pôde ser concluído',
      refusedOrder,
      compensated('Reparo não concluído: bloco trincado (orçamento: Reembolsado)'),
    ],
    ['Orçamento cancelado', refusedOrder, compensated('Cancelado por admin: x')],
    ['O carro está pronto', inStatus('Finalizada'), withSaga({ status: 'COMPLETED' })],
    ['Carro entregue', inStatus('Entregue'), withSaga({ status: 'COMPLETED' })],
    ['Aguardando início', inStatus('Aguardando início'), undefined],
  ])('should say "%s"', (title, order, current) => {
    expect(plain(nextStep(order, current, 'Ana Lima').title)).toBe(title);
  });

  it('should say the payment is safe when a part is missing', () => {
    const { note } = nextStep(inStatus('Aguardando compra'), { ...short, paid: true }, 'Ana');
    expect(note).toContain('O pagamento está confirmado.');
  });
});

describe('undoneSteps', () => {
  it('should list parts and refund when the paid budget was cancelled', () => {
    const undone = withSaga({ status: 'COMPENSATED', stock: 'RESERVED', paid: true });
    expect(undoneSteps(refusedOrder, undone, budget).map(plain)).toEqual([
      'Peças de volta ao estoque: 1 Filtro',
      'R$ 110,00 devolvido ao cliente',
      'Orçamento cancelado e link encerrado',
      'OS de volta ao diagnóstico',
    ]);
  });

  it('should not claim a refund when nothing was paid', () => {
    const rejected = inStatus('Em diagnóstico', 'budget_rejected');
    expect(undoneSteps(rejected, withSaga({ status: 'COMPENSATED' }), undefined)).toEqual([
      'Orçamento recusado e link encerrado',
      'OS de volta ao diagnóstico',
    ]);
  });

  it('should list nothing while the saga is running', () => {
    expect(undoneSteps(refusedOrder, saga, undefined)).toEqual([]);
  });
});
