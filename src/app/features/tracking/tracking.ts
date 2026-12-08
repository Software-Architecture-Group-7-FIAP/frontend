import { HttpErrorResponse, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, map, switchMap, throwError } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';

const CPF_DIGITS = 11;
const PAGE_SIZE = 100;
/** Só estes vêm da lambda-auth por causa do CPF. 403 e 404 são do gateway: rota fora do ar. */
const REFUSED_STATUSES = [401, 422];

const tokenSchema = z.object({ access_token: z.string().min(1) });
const ordersSchema = z.object({
  items: z.array(
    z.object({
      id: z.number(),
      status: z.string(),
      created_at: z.string().nullable(),
      started_at: z.string().nullable(),
      finished_at: z.string().nullable(),
    }),
  ),
});

export const cpfSchema = z.object({
  cpf: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .refine((value) => value.length === CPF_DIGITS, 'Informe os 11 dígitos do CPF.'),
});

export type CustomerOrder = z.infer<typeof ordersSchema>['items'][number];

/** O token do cliente vive só durante a consulta: nada fica guardado no navegador. */
@Injectable({ providedIn: 'root' })
export class TrackingApi {
  private readonly api = inject(Api);

  orders(cpf: string): Observable<readonly CustomerOrder[]> {
    return this.api.send('POST', '/auth/customer/token', tokenSchema, { cpf }).pipe(
      catchError((error: unknown) => throwError(() => this.explain(error))),
      switchMap(({ access_token: token }) =>
        this.api.get('/os-service/customer/service-orders', ordersSchema, {
          params: { page_size: PAGE_SIZE },
          headers: new HttpHeaders({ Authorization: `Bearer ${token}` }),
        }),
      ),
      map(({ items }) => items),
    );
  }

  private explain(error: unknown): unknown {
    const isRefused = error instanceof HttpErrorResponse && REFUSED_STATUSES.includes(error.status);
    if (!isRefused) return error;
    return new HttpErrorResponse({
      status: error.status,
      error: { detail: 'CPF inválido ou sem cadastro ativo na oficina.' },
    });
  }
}
