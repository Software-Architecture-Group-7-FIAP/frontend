import { Budget } from '../budgets/budgets';
import { ServiceOrder } from '../service-orders/service-orders';
import { Car, Cars, carOf } from '../vehicles/cars';
import { Product } from './products';

export interface Shortage {
  readonly orderId: number;
  readonly car: Car;
  readonly missing: readonly Product[];
}

/** A API não diz qual peça falta: compara o orçamento da OS parada com o estoque livre. */
export function findShortages(
  orders: readonly ServiceOrder[],
  budgets: readonly Budget[],
  products: readonly Product[],
  cars: Cars,
): readonly Shortage[] {
  return orders
    .filter(({ status }) => status === 'Aguardando compra')
    .map((order) => {
      const lines = budgets.find(({ service_order_id: id }) => id === order.id)?.lines ?? [];
      const needed = (id: string) =>
        lines.filter((line) => line.item_id === id).reduce((sum, line) => sum + line.quantity, 0);
      const missing = products.filter(({ id, available_quantity: free }) => needed(id) > free);
      return { orderId: order.id, car: carOf(cars, order.vehicle_id), missing };
    });
}
