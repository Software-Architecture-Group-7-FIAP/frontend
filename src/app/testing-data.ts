import { Budget } from './features/budgets/budgets';
import { Saga } from './features/service-orders/service-orders';
import { Screen } from './testing';

export const ORDERS_URL = '/os-service/service-orders';

export const ana = {
  id: 1,
  name: 'Ana Lima',
  email: 'ana@example.com',
  address: 'Rua A',
  phone: '13999990000',
  status: 'Ativo',
  documents: ['52998224725'],
};
export const uno = {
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
export const oilFilter = {
  id: 'p1',
  name: 'Filtro',
  sku: 'F-1',
  unit_price: '30.00',
  available_quantity: 2,
  reserved_quantity: 1,
  description: null,
};
export const oilChange = {
  id: 's1',
  name: 'Troca de óleo',
  base_price: '80.00',
  estimated_hours: '1.50',
  description: null,
  product_lines: [{ product_id: 'p1', quantity: 1 }],
};
export const budget: Budget = {
  id: 'b1',
  service_order_id: 5,
  customer_name: 'Ana Lima',
  status: 'Aguardando aprovação',
  lines: [
    { kind: 'service', item_id: 's1', name: 'Troca de óleo', quantity: 1, total: '80.00' },
    { kind: 'product', item_id: 'p1', name: 'Filtro', quantity: 1, total: '30.00' },
  ],
  total: '110.00',
  payment_id: null,
  created_at: '2026-12-07T10:00:00Z',
};

export const saga: Saga = {
  id: 'saga-1',
  status: 'AWAITING_APPROVAL',
  stock: 'PENDING',
  paid: false,
  total: '110.00',
  approval_url: 'https://example.com/b/1',
  failure_reason: null,
};

/** OS com a última mudança do jeito que a API registra. */
export function orderIn<Status extends string>(status: Status, type = 'workflow', reason = '') {
  const isNew = status === 'Recebida';
  const entry = { actor: 'saga', occurred_at: new Date().toISOString() };
  return {
    id: 5,
    customer_id: 1,
    vehicle_id: 7,
    status,
    priority: 'Normal' as const,
    mechanic_name: isNew ? null : 'João',
    started_at: null,
    finished_at: null,
    created_at: '2026-12-07T10:00:00Z',
    history: [{ ...entry, to_status: status, transition_type: type, reason: reason || null }],
    service_ids: [],
    products: [],
  };
}

export async function replyCars({ reply }: Screen): Promise<void> {
  await reply('GET', '/os-service/customers', [ana]);
  await reply('GET', '/os-service/vehicles', [uno]);
}

export async function replyCatalog({ reply }: Screen): Promise<void> {
  await reply('GET', '/execution-service/services', [oilChange]);
  await reply('GET', '/execution-service/products', [oilFilter]);
}

/** As OS na oficina vêm em duas chamadas: as abertas e as finalizadas. */
export async function replyInShop({ http }: Screen, orders: readonly object[]): Promise<void> {
  const [open, finished] = http.match(({ url }) => url === ORDERS_URL);
  open?.flush({ items: orders, total: orders.length });
  finished?.flush({ items: [], total: 0 });
}
