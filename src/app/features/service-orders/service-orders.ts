import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, catchError, of, throwError } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';
import { optionalText, requiredText, wholeNumber } from '../../shared/inputs';
import { ProductLine } from '../catalog/product-lines';

export const PRIORITIES = ['Baixa', 'Normal', 'Alta', 'Urgente'] as const;
/** Estados que o ajuste administrativo pode corrigir. */
export const INITIAL_STATUSES = [
  'Recebida',
  'Em diagnóstico',
  'Aguardando aprovação',
  'Aguardando início',
  'Aguardando compra',
] as const;
export const ORDER_STATUSES = [
  ...INITIAL_STATUSES,
  'Em execução',
  'Finalizada',
  'Entregue',
] as const;

const transitionSchema = z.object({
  to_status: z.enum(ORDER_STATUSES),
  reason: z.string().nullable(),
  actor: z.string().nullable(),
  occurred_at: z.string(),
});

const orderSchema = z.object({
  id: z.number(),
  customer_id: z.number(),
  vehicle_id: z.number(),
  status: z.enum(ORDER_STATUSES),
  priority: z.enum(PRIORITIES),
  mechanic_name: z.string().nullable(),
  started_at: z.string().nullable(),
  finished_at: z.string().nullable(),
  created_at: z.string().nullable(),
  history: z.array(transitionSchema),
});

const orderPageSchema = z.object({ items: z.array(orderSchema), total: z.number() });

const sagaSchema = z.object({
  id: z.string(),
  status: z.enum([
    'STARTED',
    'AWAITING_APPROVAL',
    'PREPARING',
    'QUEUED',
    'EXECUTING',
    'COMPENSATING',
    'COMPLETED',
    'COMPENSATED',
  ]),
  stock: z.enum(['PENDING', 'RESERVED', 'SHORTAGE']),
  paid: z.boolean(),
  total: z.string(),
  approval_url: z.url({ protocol: /^https?$/ }).nullable(),
  failure_reason: z.string().nullable(),
});

export const orderCreateSchema = z.object({
  vehicle_id: wholeNumber('Selecione o veículo.', 1, Number.MAX_SAFE_INTEGER),
  priority: z.enum(PRIORITIES, 'Selecione a prioridade.'),
});
export const mechanicSchema = z.object({
  mechanic_name: requiredText('Informe o mecânico.'),
  reason: optionalText.optional(),
});
export const prioritySchema = z.object({ priority: z.enum(PRIORITIES, 'Selecione a prioridade.') });
export const cancelSchema = z.object({ reason: requiredText('Informe o motivo.') });
export const overrideSchema = z.object({
  status: z.enum(INITIAL_STATUSES, 'Selecione o status.'),
  reason: requiredText('Informe o motivo.'),
});

export type ServiceOrder = z.infer<typeof orderSchema>;
export type Saga = z.infer<typeof sagaSchema>;
export type OrderCreate = z.infer<typeof orderCreateSchema>;
export type MechanicInput = z.infer<typeof mechanicSchema>;
export type OverrideInput = z.infer<typeof overrideSchema>;

export interface OrderFilter {
  readonly status: string;
  readonly isClosedIncluded: boolean;
  readonly page: number;
}

export interface BudgetRequest {
  readonly service_ids: readonly string[];
  readonly products: readonly ProductLine[];
}

export const SAGA_LABELS: Readonly<Record<Saga['status'], string>> = {
  STARTED: 'Gerando o orçamento',
  AWAITING_APPROVAL: 'Aguardando aprovação do cliente',
  PREPARING: 'Aprovado: pagamento e peças em andamento',
  QUEUED: 'Na fila da oficina',
  EXECUTING: 'Em execução',
  COMPENSATING: 'Desfazendo: devolvendo peças e pagamento',
  COMPLETED: 'Concluída',
  COMPENSATED: 'Cancelada e desfeita',
};

export const STOCK_LABELS: Readonly<Record<Saga['stock'], string>> = {
  PENDING: 'Pendente',
  RESERVED: 'Reservado',
  SHORTAGE: 'Em falta: reponha o estoque',
};

const ENDED: readonly Saga['status'][] = ['COMPLETED', 'COMPENSATED'];
const CANCELLABLE: readonly Saga['status'][] = [
  'STARTED',
  'AWAITING_APPROVAL',
  'PREPARING',
  'QUEUED',
];

export function isActive(saga: Saga | undefined): boolean {
  return saga !== undefined && !ENDED.includes(saga.status);
}

export function isCancellable(saga: Saga): boolean {
  return CANCELLABLE.includes(saga.status);
}

const URL = '/os-service/service-orders';
const NOT_FOUND = 404;
export const PAGE_SIZE = 20;

@Injectable({ providedIn: 'root' })
export class ServiceOrdersApi {
  private readonly api = inject(Api);

  list(filter: OrderFilter): Observable<z.infer<typeof orderPageSchema>> {
    return this.api.get(URL, orderPageSchema, {
      params: {
        page: filter.page,
        page_size: PAGE_SIZE,
        include_closed: filter.isClosedIncluded,
        ...(filter.status ? { status: filter.status } : {}),
      },
    });
  }

  get(id: number): Observable<ServiceOrder> {
    return this.api.get(`${URL}/${id}`, orderSchema);
  }

  create(body: OrderCreate & { readonly customer_id: number }): Observable<ServiceOrder> {
    return this.api.send('POST', URL, orderSchema, body);
  }

  assignMechanic(id: number, body: MechanicInput): Observable<ServiceOrder> {
    return this.api.send('PATCH', `${URL}/${id}/assign-mechanic`, orderSchema, body);
  }

  setPriority(id: number, body: z.infer<typeof prioritySchema>): Observable<ServiceOrder> {
    return this.api.send('PATCH', `${URL}/${id}/priority`, orderSchema, body);
  }

  overrideStatus(id: number, body: OverrideInput): Observable<ServiceOrder> {
    return this.api.send('PATCH', `${URL}/${id}/status-override`, orderSchema, body);
  }

  deliver(id: number): Observable<ServiceOrder> {
    return this.api.send('POST', `${URL}/${id}/deliver`, orderSchema);
  }

  /** A OS sem orçamento responde 404: aqui vira `undefined`. */
  saga(id: number): Observable<Saga | undefined> {
    return this.api
      .get(`${URL}/${id}/saga`, sagaSchema)
      .pipe(
        catchError((error: unknown) =>
          error instanceof HttpErrorResponse && error.status === NOT_FOUND
            ? of(undefined)
            : throwError(() => error),
        ),
      );
  }

  requestBudget(id: number, body: BudgetRequest): Observable<Saga> {
    return this.api.send('POST', `${URL}/${id}/budget`, sagaSchema, body);
  }

  cancelBudget(id: number, body: z.infer<typeof cancelSchema>): Observable<Saga> {
    return this.api.send('POST', `${URL}/${id}/budget/cancel`, sagaSchema, body);
  }
}
