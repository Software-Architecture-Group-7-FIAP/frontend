import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import * as z from 'zod';

import { Api } from '../../core/api';
import { Field } from '../../shared/field';
import { requiredText, wholeNumber } from '../../shared/inputs';

const vehicleSchema = z.object({
  id: z.number(),
  customer_id: z.number(),
  plate: z.string(),
  state: z.string(),
  city: z.string(),
  color: z.string(),
  brand: z.string(),
  model: z.string(),
  year: z.number(),
});

const MIN_YEAR = 1900;
const MAX_YEAR = 2100;

export function normalizePlate(value: string): string {
  return value.toUpperCase().replace(/[-\s]/g, '');
}

export const plateSchema = z
  .string()
  .transform(normalizePlate)
  .pipe(z.string().regex(/^[A-Z]{3}\d[A-Z\d]\d{2}$/, 'Placa inválida.'));

export const vehicleUpdateSchema = z.object({
  state: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-Z]{2}$/, 'Informe a UF com 2 letras.'),
  city: requiredText('Informe a cidade.'),
  brand: requiredText('Informe a marca.'),
  model: requiredText('Informe o modelo.'),
  color: requiredText('Informe a cor.'),
  year: wholeNumber('Ano inválido.', MIN_YEAR, MAX_YEAR),
});
export const vehicleCreateSchema = vehicleUpdateSchema.extend({
  plate: plateSchema,
});

export type Vehicle = z.infer<typeof vehicleSchema>;
export type VehicleInput = z.infer<typeof vehicleCreateSchema>;
export type VehicleCreate = VehicleInput & { readonly customer_id: number };
export type VehicleUpdate = z.infer<typeof vehicleUpdateSchema>;

export const VEHICLE_UPDATE_FIELDS: readonly Field[] = [
  { name: 'brand', label: 'Marca' },
  { name: 'model', label: 'Modelo' },
  { name: 'color', label: 'Cor' },
  { name: 'year', label: 'Ano', type: 'number' },
  { name: 'city', label: 'Cidade' },
  { name: 'state', label: 'UF', placeholder: 'SP' },
];
export const VEHICLE_CREATE_FIELDS: readonly Field[] = [
  { name: 'plate', label: 'Placa', placeholder: 'ABC1D23' },
  ...VEHICLE_UPDATE_FIELDS,
];

const URL = '/os-service/vehicles';

@Injectable({ providedIn: 'root' })
export class VehiclesApi {
  private readonly api = inject(Api);

  list(): Observable<readonly Vehicle[]> {
    return this.api.get(URL, z.array(vehicleSchema));
  }

  create(body: VehicleCreate): Observable<Vehicle> {
    return this.api.send('POST', URL, vehicleSchema, body);
  }

  update(id: number, body: VehicleUpdate): Observable<Vehicle> {
    return this.api.send('PUT', `${URL}/${id}`, vehicleSchema, body);
  }
}
