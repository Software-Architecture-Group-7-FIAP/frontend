import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';
import { Field } from '../../shared/field';
import { requiredText } from '../../shared/inputs';

const customerSchema = z.object({
  id: z.number(),
  name: z.string(),
  email: z.string(),
  address: z.string(),
  phone: z.string().nullable(),
  status: z.string(),
  documents: z.array(z.string()),
});

const contactShape = {
  name: requiredText('Informe o nome.'),
  email: z.string().trim().pipe(z.email('E-mail inválido.')),
  phone: z
    .string()
    .trim()
    .transform((value) => value || null),
  address: requiredText('Informe o endereço.'),
};

const CPF_OR_CNPJ_DIGITS = [11, 14];

export const documentSchema = z.object({
  document: z
    .string()
    .transform((value) => value.replace(/\D/g, ''))
    .refine((value) => CPF_OR_CNPJ_DIGITS.includes(value.length), 'Informe um CPF ou CNPJ.'),
});
export const customerUpdateSchema = z.object(contactShape);
export const customerCreateSchema = documentSchema.extend(contactShape);

export type Customer = z.infer<typeof customerSchema>;
export type CustomerCreate = z.infer<typeof customerCreateSchema>;
export type CustomerUpdate = z.infer<typeof customerUpdateSchema>;

const NAME_FIELD: Field = { name: 'name', label: 'Nome' };
export const DOCUMENT_FIELD: Field = { name: 'document', label: 'CPF ou CNPJ', size: 'medium' };
const CONTACT_FIELDS: readonly Field[] = [
  { name: 'email', label: 'E-mail', type: 'email' },
  { name: 'phone', label: 'Telefone', size: 'medium' },
  { name: 'address', label: 'Endereço' },
];
export const CUSTOMER_UPDATE_FIELDS: readonly Field[] = [NAME_FIELD, ...CONTACT_FIELDS];
export const CUSTOMER_CREATE_FIELDS: readonly Field[] = [
  NAME_FIELD,
  DOCUMENT_FIELD,
  ...CONTACT_FIELDS,
];

const URL = '/os-service/customers';

@Injectable({ providedIn: 'root' })
export class CustomersApi {
  private readonly api = inject(Api);

  list(): Observable<readonly Customer[]> {
    return this.api.get(URL, z.array(customerSchema));
  }

  create(body: CustomerCreate): Observable<Customer> {
    return this.api.send('POST', URL, customerSchema, body);
  }

  update(id: number, body: CustomerUpdate): Observable<Customer> {
    return this.api.send('PUT', `${URL}/${id}`, customerSchema, body);
  }

  addDocument(id: number, document: string): Observable<Customer> {
    return this.api.send('POST', `${URL}/${id}/documents`, customerSchema, { document });
  }
}
