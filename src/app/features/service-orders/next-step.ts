import { brl, firstName } from '../../shared/format';
import { Budget } from '../budgets/budgets';
import { Saga, ServiceOrder, currentEntry, isBudgetUndone } from './service-orders';

export interface NextStep {
  readonly title: string;
  readonly note: string;
  readonly isProblem?: boolean;
}

const FEW_SECONDS = 'Leva alguns segundos.';

function undone(saga: Saga, owner: string): NextStep {
  const reason = saga.failure_reason ?? '';
  const note = 'O carro voltou para o diagnóstico. Nada ficou cobrado nem reservado.';
  if (reason.startsWith('Pagamento recusado')) {
    return { title: `O pagamento de ${brl(saga.total)} foi recusado`, note, isProblem: true };
  }
  if (reason.startsWith('Orçamento recusado')) {
    return { title: `${firstName(owner)} recusou o orçamento`, note, isProblem: true };
  }
  if (reason.startsWith('Reparo não concluído')) {
    const title = 'O reparo não pôde ser concluído';
    return { title, note: `${reason}. ${note}`, isProblem: true };
  }
  return { title: 'Orçamento cancelado', note: `${reason}. ${note}`, isProblem: true };
}

function preparing(saga: Saga, owner: string): NextStep {
  if (saga.stock === 'SHORTAGE') {
    const payment = saga.paid ? 'O pagamento está confirmado.' : 'O pagamento ainda não chegou.';
    return {
      title: 'Falta peça no estoque',
      note: `${payment} A OS continua sozinha assim que a peça entrar.`,
      isProblem: true,
    };
  }
  if (saga.paid) return { title: 'Pago. Reservando as peças', note: FEW_SECONDS };
  return {
    title: `${firstName(owner)} aprovou. Falta o pagamento`,
    note: 'O carro entra na fila quando o pagamento for confirmado.',
  };
}

function withSaga(saga: Saga, order: ServiceOrder, owner: string): NextStep | undefined {
  switch (saga.status) {
    case 'STARTED':
      return { title: 'Gerando o orçamento', note: FEW_SECONDS };
    case 'AWAITING_APPROVAL':
      return {
        title: `${firstName(owner)} precisa aprovar e pagar`,
        note: 'Enviamos o orçamento por e-mail. Se não chegar, copie o link e mande por outro canal.',
      };
    case 'PREPARING':
      return preparing(saga, owner);
    case 'QUEUED':
      return { title: 'Pago. O carro está na fila da oficina', note: 'As peças estão separadas.' };
    case 'EXECUTING':
      return {
        title: `${order.mechanic_name ?? 'A oficina'} está com o carro`,
        note: 'O mecânico avisa pela fila quando terminar.',
      };
    case 'COMPENSATING':
      return { title: 'Desfazendo o orçamento', note: FEW_SECONDS };
    default:
      return isUndone(order, saga) ? undone(saga, owner) : undefined;
  }
}

function isUndone(order: ServiceOrder, saga: Saga | undefined): saga is Saga {
  return saga?.status === 'COMPENSATED' && isBudgetUndone(order);
}

/** O que a recepção lê no topo da OS: em que pé está e o que fazer agora. */
export function nextStep(order: ServiceOrder, saga: Saga | undefined, owner: string): NextStep {
  const fromSaga = saga && withSaga(saga, order, owner);
  switch (order.status) {
    case 'Recebida':
      return {
        title: 'Quem vai cuidar do carro?',
        note: 'Com o mecânico definido, a OS passa para o diagnóstico.',
      };
    case 'Finalizada':
      return { title: 'O carro está pronto', note: `Avisamos ${firstName(owner)} por e-mail.` };
    case 'Entregue':
      return { title: 'Carro entregue', note: 'Esta OS está encerrada.' };
    case 'Em diagnóstico':
      return (
        fromSaga ?? {
          title: 'Monte o orçamento',
          note: 'Escolha os serviços e as peças. O cliente recebe por e-mail o link para aprovar e pagar.',
        }
      );
    default:
      return (
        fromSaga ?? {
          title: order.status,
          note: 'Não há orçamento em andamento. Se o status estiver errado, corrija no histórico.',
        }
      );
  }
}

/** Passos da compensação, na ordem em que a saga desfaz. */
export function undoneSteps(
  order: ServiceOrder,
  saga: Saga | undefined,
  budget: Budget | undefined,
): readonly string[] {
  if (!isUndone(order, saga)) return [];
  const parts = (budget?.lines ?? [])
    .filter(({ kind }) => kind === 'product')
    .map(({ quantity, name }) => `${quantity} ${name}`);
  const isRejected = currentEntry(order)?.transition_type === 'budget_rejected';
  const hadParts = saga.stock === 'RESERVED' && parts.length > 0;
  return [
    ...(hadParts ? [`Peças de volta ao estoque: ${parts.join(', ')}`] : []),
    ...(saga.paid ? [`${brl(saga.total)} devolvido ao cliente`] : []),
    `Orçamento ${isRejected ? 'recusado' : 'cancelado'} e link encerrado`,
    'OS de volta ao diagnóstico',
  ];
}
