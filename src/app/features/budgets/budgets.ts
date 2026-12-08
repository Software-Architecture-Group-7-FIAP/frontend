import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';

export const BUDGET_STATUSES = [
  'Aguardando aprovação',
  'Aguardando pagamento',
  'Pago',
  'Recusado',
  'Pagamento recusado',
  'Cancelado',
  'Reembolsado',
] as const;

const budgetSchema = z.object({
  id: z.string(),
  service_order_id: z.number(),
  customer_name: z.string(),
  status: z.enum(BUDGET_STATUSES),
  lines: z.array(
    z.object({
      kind: z.enum(['service', 'product']),
      item_id: z.string(),
      name: z.string(),
      quantity: z.number(),
      total: z.string(),
    }),
  ),
  total: z.string(),
  payment_id: z.string().nullable(),
  created_at: z.string(),
});

export type Budget = z.infer<typeof budgetSchema>;

@Injectable({ providedIn: 'root' })
export class BudgetsApi {
  private readonly api = inject(Api);

  /** Mais recentes primeiro. */
  list(): Observable<readonly Budget[]> {
    return this.api.get('/billing-service/budgets', z.array(budgetSchema));
  }
}
