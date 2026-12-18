import { firstName, matches, timeSince } from '../../shared/format';
import { ServiceOrder, currentEntry, isBudgetUndone } from '../service-orders/service-orders';
import { Car, Cars, carOf } from '../vehicles/cars';

export interface YardCar {
  readonly id: number;
  readonly car: Car;
  readonly note: string;
}

/** Carro parado esperando uma ação da recepção. */
export interface DeskCar extends YardCar {
  readonly action: string;
  readonly link: readonly (string | number)[];
  readonly isMain: boolean;
}

export interface Board {
  readonly desk: readonly DeskCar[];
  readonly lanes: readonly { readonly name: string; readonly cars: readonly YardCar[] }[];
}

interface Step {
  readonly rank: number;
  readonly note: string;
  readonly action: string;
  readonly link: readonly (string | number)[];
  readonly isMain?: boolean;
}

function undoneNote(order: ServiceOrder): string {
  const { reason, transition_type: type } = currentEntry(order) ?? {};
  if (type === 'budget_rejected') return 'recusou o orçamento';
  return reason?.startsWith('Pagamento recusado') ? 'pagamento recusado' : 'orçamento cancelado';
}

function deskStep(order: ServiceOrder): Step | undefined {
  const page = ['/ordens', order.id];
  const budget = [...page, 'orcamento'];
  switch (order.status) {
    case 'Recebida':
      return { rank: 4, note: 'chegou', action: 'Definir mecânico', link: page };
    case 'Em diagnóstico':
      return isBudgetUndone(order)
        ? {
            rank: 0,
            note: undoneNote(order),
            action: 'Refazer orçamento',
            link: budget,
            isMain: true,
          }
        : { rank: 2, note: 'em diagnóstico', action: 'Montar orçamento', link: budget };
    case 'Aguardando compra':
      return { rank: 3, note: 'falta peça', action: 'Repor peça', link: ['/estoque'] };
    case 'Finalizada':
      return { rank: 1, note: 'pronta', action: 'Entregar', link: page, isMain: true };
    default:
      return undefined;
  }
}

interface ShownOrder {
  readonly order: ServiceOrder;
  readonly car: Car;
  readonly since: string;
}

function toDesk(shown: readonly ShownOrder[]): readonly DeskCar[] {
  return shown
    .flatMap(({ order, car, since }) => {
      const step = deskStep(order);
      if (!step) return [];
      const { rank, action, link, isMain = false } = step;
      const note = `${firstName(car.owner)}, ${step.note} ${since}`;
      return [{ rank, id: order.id, car, note, action, link, isMain }];
    })
    .sort((left, right) => left.rank - right.rank);
}

type LaneName = 'Com o cliente' | 'Na fila' | 'Em reparo';

function laneOf({ order, car, since }: ShownOrder, isQueued: boolean): [LaneName, string] | [] {
  switch (order.status) {
    case 'Aguardando aprovação':
      return ['Com o cliente', `${firstName(car.owner)}, sem resposta ${since}`];
    case 'Aguardando início':
      return isQueued
        ? ['Na fila', `${order.priority}, ${since}`]
        : ['Com o cliente', `${firstName(car.owner)}, pagando`];
    case 'Em execução':
      return ['Em reparo', `${order.mechanic_name ?? 'Sem mecânico'}, ${since}`];
    default:
      return [];
  }
}

/** Separa quem espera a recepção de quem está com o cliente, na fila ou em reparo. */
export function toBoard(
  orders: readonly ServiceOrder[],
  cars: Cars,
  queue: readonly number[],
  search = '',
): Board {
  const shown = orders
    .map((order) => ({
      order,
      car: carOf(cars, order.vehicle_id),
      since: timeSince(currentEntry(order)?.occurred_at ?? null),
    }))
    .filter(({ car }) => matches(search, car.plate, car.name, car.owner))
    .sort((left, right) => queue.indexOf(left.order.id) - queue.indexOf(right.order.id));
  const placed = shown.map((item) => {
    const [name, note = ''] = laneOf(item, queue.includes(item.order.id));
    return { name, id: item.order.id, car: item.car, note };
  });
  const lanes = (['Com o cliente', 'Na fila', 'Em reparo'] as const).map((name) => ({
    name,
    cars: placed.filter((item) => item.name === name),
  }));
  return { desk: toDesk(shown), lanes };
}
