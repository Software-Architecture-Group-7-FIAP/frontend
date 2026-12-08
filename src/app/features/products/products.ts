import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';
import { Field } from '../../shared/field';
import { decimalText, optionalText, requiredText, wholeNumber } from '../../shared/inputs';

const productSchema = z.object({
  id: z.string(),
  name: z.string(),
  sku: z.string(),
  unit_price: z.string(),
  available_quantity: z.number(),
  reserved_quantity: z.number(),
  description: z.string().nullable(),
});

const MAX_STOCK = 1_000_000;
const INVALID_QUANTITY = 'Quantidade inválida.';

export const productUpdateSchema = z.object({
  name: requiredText('Informe o nome.'),
  unit_price: decimalText('Preço inválido.'),
  description: optionalText,
});
export const productCreateSchema = productUpdateSchema.extend({
  sku: requiredText('Informe o SKU.'),
  initial_quantity: wholeNumber(INVALID_QUANTITY, 0, MAX_STOCK),
});
export const restockSchema = z.object({
  quantity: wholeNumber(INVALID_QUANTITY, 1, MAX_STOCK),
});

export type Product = z.infer<typeof productSchema>;
export type ProductCreate = z.infer<typeof productCreateSchema>;
export type ProductUpdate = z.infer<typeof productUpdateSchema>;

export const PRODUCT_UPDATE_FIELDS: readonly Field[] = [
  { name: 'name', label: 'Nome' },
  { name: 'unit_price', label: 'Preço unitário (R$)', size: 'medium' },
  { name: 'description', label: 'Descrição' },
];
export const PRODUCT_CREATE_FIELDS: readonly Field[] = [
  { name: 'sku', label: 'SKU', size: 'medium' },
  ...PRODUCT_UPDATE_FIELDS,
  { name: 'initial_quantity', label: 'Estoque inicial', type: 'number', size: 'small' },
];
export const RESTOCK_FIELDS: readonly Field[] = [
  { name: 'quantity', label: 'Quantidade que chegou', type: 'number', size: 'small' },
];

const URL = '/execution-service/products';

@Injectable({ providedIn: 'root' })
export class ProductsApi {
  private readonly api = inject(Api);

  list(): Observable<readonly Product[]> {
    return this.api.get(URL, z.array(productSchema));
  }

  create(body: ProductCreate): Observable<Product> {
    return this.api.send('POST', URL, productSchema, body);
  }

  update(id: string, body: ProductUpdate): Observable<Product> {
    return this.api.send('PUT', `${URL}/${id}`, productSchema, body);
  }

  restock(id: string, quantity: number): Observable<Product> {
    return this.api.send('POST', `${URL}/${id}/restock`, productSchema, { quantity });
  }
}
