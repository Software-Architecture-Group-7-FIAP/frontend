import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';
import { Field } from '../../shared/field';
import { decimalText, optionalText, requiredText } from '../../shared/inputs';
import { Product } from '../products/products';
import { ProductLine, productLineSchema } from './part-picker';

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
  { name: 'base_price', label: 'Mão de obra (R$)', inputmode: 'decimal' },
  { name: 'estimated_hours', label: 'Tempo (horas)', inputmode: 'decimal' },
  { name: 'description', label: 'Descrição' },
];

export function partsSummary(
  { product_lines: lines }: WorkshopService,
  products: readonly Product[],
): string {
  if (lines.length === 0) return 'Só mão de obra';
  const names = new Map(products.map(({ id, name }) => [id, name]));
  const parts = lines.map((line) => `${line.quantity} ${names.get(line.product_id) ?? 'peça'}`);
  return `Inclui ${parts.join(', ')}`;
}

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
