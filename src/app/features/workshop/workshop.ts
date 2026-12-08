import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';
import { requiredText } from '../../shared/inputs';

const executionSchema = z.object({
  service_order_id: z.number(),
  priority: z.string(),
  status: z.enum(['Na fila', 'Em diagnóstico', 'Em reparo', 'Finalizada', 'Cancelada']),
  queued_at: z.string(),
});

export const failSchema = z.object({ reason: requiredText('Informe o motivo.') });

export type FailInput = z.infer<typeof failSchema>;
export type Execution = z.infer<typeof executionSchema>;

export interface NextStep {
  readonly path: 'diagnosis' | 'repair' | 'finish';
  readonly label: string;
}

export const NEXT_STEP: Readonly<Partial<Record<Execution['status'], NextStep>>> = {
  'Na fila': { path: 'diagnosis', label: 'Iniciar diagnóstico' },
  'Em diagnóstico': { path: 'repair', label: 'Iniciar reparo' },
  'Em reparo': { path: 'finish', label: 'Finalizar reparo' },
};

const URL = '/execution-service/executions';

@Injectable({ providedIn: 'root' })
export class WorkshopApi {
  private readonly api = inject(Api);

  queue(): Observable<readonly Execution[]> {
    return this.api.get(`${URL}/queue`, z.array(executionSchema));
  }

  advance(orderId: number, step: NextStep): Observable<Execution> {
    return this.api.send('POST', `${URL}/${orderId}/${step.path}`, executionSchema);
  }

  /** Devolve as peças ao estoque; a saga reembolsa o cliente e a OS volta ao diagnóstico. */
  fail(orderId: number, body: FailInput): Observable<Execution> {
    return this.api.send('POST', `${URL}/${orderId}/fail`, executionSchema, body);
  }
}
