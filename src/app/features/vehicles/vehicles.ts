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
  customer_id: wholeNumber('Selecione o cliente.', 1, Number.MAX_SAFE_INTEGER),
  plate: z
    .string()
    .transform((value) => value.toUpperCase().replace(/[-\s]/g, ''))
    .pipe(z.string().regex(/^[A-Z]{3}\d[A-Z\d]\d{2}$/, 'Placa inválida.')),
});

export type Vehicle = z.infer<typeof vehicleSchema>;
export type VehicleCreate = z.infer<typeof vehicleCreateSchema>;
export type VehicleUpdate = z.infer<typeof vehicleUpdateSchema>;

export const PLATE_FIELD: Field = {
  name: 'plate',
  label: 'Placa',
  size: 'medium',
  placeholder: 'ABC1D23',
};
export const VEHICLE_UPDATE_FIELDS: readonly Field[] = [
  { name: 'brand', label: 'Marca', size: 'medium' },
  { name: 'model', label: 'Modelo', size: 'medium' },
  { name: 'color', label: 'Cor', size: 'medium' },
  { name: 'year', label: 'Ano', type: 'number', size: 'small' },
  { name: 'city', label: 'Cidade', size: 'medium' },
  { name: 'state', label: 'UF', size: 'small', placeholder: 'SP' },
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
