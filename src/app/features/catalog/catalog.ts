import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';
import { Field } from '../../shared/field';
import { decimalText, optionalText, requiredText } from '../../shared/inputs';
import { ProductLine, productLineSchema } from './product-lines';

const serviceSchema = z.object({
  id: z.string(),
  name: z.string(),
  base_price: z.string(),
  estimated_hours: z.string(),
  description: z.string().nullable(),
  product_lines: z.array(productLineSchema),
});

export const serviceInputSchema = z.object({
  name: requiredText('Informe o nome.'),
  base_price: decimalText('Preço inválido.'),
  estimated_hours: decimalText('Horas inválidas.'),
  description: optionalText,
});

export type WorkshopService = z.infer<typeof serviceSchema>;
export type ServiceInput = z.infer<typeof serviceInputSchema>;

export const SERVICE_FIELDS: readonly Field[] = [
  { name: 'name', label: 'Nome' },
  { name: 'base_price', label: 'Preço base (R$)', size: 'medium' },
  { name: 'estimated_hours', label: 'Horas estimadas', size: 'small' },
  { name: 'description', label: 'Descrição' },
];

const URL = '/execution-service/services';

@Injectable({ providedIn: 'root' })
export class CatalogApi {
  private readonly api = inject(Api);

  list(): Observable<readonly WorkshopService[]> {
    return this.api.get(URL, z.array(serviceSchema));
  }

  create(body: ServiceInput): Observable<WorkshopService> {
    return this.api.send('POST', URL, serviceSchema, body);
  }

  update(
    id: string,
    body: ServiceInput | { readonly product_lines: readonly ProductLine[] },
  ): Observable<WorkshopService> {
    return this.api.send('PUT', `${URL}/${id}`, serviceSchema, body);
  }
}
