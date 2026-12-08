import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';

const budgetSchema = z.object({
  id: z.string(),
  service_order_id: z.number(),
  customer_name: z.string(),
  status: z.string(),
  lines: z.array(
    z.object({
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

  list(): Observable<readonly Budget[]> {
    return this.api.get('/billing-service/budgets', z.array(budgetSchema));
  }
}
