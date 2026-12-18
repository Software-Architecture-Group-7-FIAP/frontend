import { Injectable, inject } from '@angular/core';
import { Observable, forkJoin, map } from 'rxjs';

import { Customer, CustomersApi } from '../customers/customers';
import { Vehicle, VehiclesApi } from './vehicles';

/** Carro com o dono, do jeito que as telas mostram. */
export interface Car {
  readonly id: number;
  readonly customerId: number;
  readonly plate: string;
  readonly name: string;
  readonly detail: string;
  readonly owner: string;
  readonly phone: string;
}

export type Cars = ReadonlyMap<number, Car>;

function toCar(vehicle: Vehicle, owner: Customer | undefined): Car {
  const name = `${vehicle.brand} ${vehicle.model}`;
  return {
    id: vehicle.id,
    customerId: vehicle.customer_id,
    plate: vehicle.plate,
    name,
    detail: `${name} ${vehicle.year}, ${vehicle.color.toLowerCase()}`,
    owner: owner?.name ?? `Cliente ${vehicle.customer_id}`,
    phone: owner?.phone ?? '',
  };
}

export function carOf(cars: Cars, id: number): Car {
  const unknown = { id, customerId: 0, plate: 'SEM PLACA', detail: '', owner: '', phone: '' };
  return cars.get(id) ?? { ...unknown, name: `Veículo ${id}` };
}

@Injectable({ providedIn: 'root' })
export class CarsApi {
  private readonly customers = inject(CustomersApi);
  private readonly vehicles = inject(VehiclesApi);

  all(): Observable<Cars> {
    return forkJoin({ customers: this.customers.list(), vehicles: this.vehicles.list() }).pipe(
      map(({ customers, vehicles }) => {
        const owners = new Map(customers.map((customer) => [customer.id, customer]));
        return new Map(vehicles.map((car) => [car.id, toCar(car, owners.get(car.customer_id))]));
      }),
    );
  }
}
