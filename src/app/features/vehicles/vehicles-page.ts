import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin, map, tap } from 'rxjs';

import { Action } from '../../core/action';
import { Field } from '../../shared/field';
import { Page } from '../../shared/page';
import { RecordForm } from '../../shared/record-form';
import { RecordList } from '../../shared/record-list';
import { Records } from '../../shared/records';
import { Customer, CustomersApi } from '../customers/customers';
import {
  PLATE_FIELD,
  VEHICLE_UPDATE_FIELDS,
  Vehicle,
  VehicleCreate,
  VehicleUpdate,
  VehiclesApi,
  vehicleCreateSchema,
  vehicleUpdateSchema,
} from './vehicles';

@Component({
  selector: 'app-vehicles-page',
  imports: [Page, RecordForm, RecordList],
  providers: [Action, Records],
  template: `
    <app-page heading="Veículos" addLabel="Novo veículo" (add)="records.startCreating()">
      <app-record-list
        appList
        [headers]="['Placa', 'Veículo', 'Cliente']"
        [rows]="rows()"
        [selected]="records.selected()?.id"
        [isLoading]="records.action.isBusy()"
        (picked)="records.open($event)"
      />
      @if (records.isCreating()) {
        <h2 class="detail-title-text">Novo veículo</h2>
        <app-record-form
          [fields]="createFields()"
          [schema]="createSchema"
          [isBusy]="records.action.isBusy()"
          (saved)="create($event)"
        />
      } @else if (records.selected(); as vehicle) {
        <h2 class="detail-title-text">Veículo {{ vehicle.plate }}</h2>
        <app-record-form
          [fields]="updateFields"
          [schema]="updateSchema"
          [value]="vehicle"
          [isBusy]="records.action.isBusy()"
          (saved)="update(vehicle.id, $event)"
        />
      } @else {
        <p class="model-detail-message">Nenhum veículo selecionado.</p>
      }
    </app-page>
  `,
})
export class VehiclesPage {
  private readonly api = inject(VehiclesApi);
  private readonly customers = signal<readonly Customer[]>([]);

  protected readonly records = inject<Records<Vehicle>>(Records);
  protected readonly createSchema = vehicleCreateSchema;
  protected readonly updateFields = VEHICLE_UPDATE_FIELDS;
  protected readonly updateSchema = vehicleUpdateSchema;
  protected readonly createFields = computed<readonly Field[]>(() => [
    {
      name: 'customer_id',
      label: 'Cliente',
      options: this.customers().map(({ id, name }) => ({ value: id, label: name })),
    },
    PLATE_FIELD,
    ...VEHICLE_UPDATE_FIELDS,
  ]);
  protected readonly rows = computed(() => {
    const names = new Map(this.customers().map(({ id, name }) => [id, name]));
    return this.records.items().map((vehicle) => ({
      id: vehicle.id,
      cells: [
        vehicle.plate,
        `${vehicle.brand} ${vehicle.model}`,
        names.get(vehicle.customer_id) ?? `#${vehicle.customer_id}`,
      ],
    }));
  });

  constructor() {
    const sources = { customers: inject(CustomersApi).list(), vehicles: this.api.list() };
    this.records.load(
      forkJoin(sources).pipe(
        tap(({ customers }) => this.customers.set(customers)),
        map(({ vehicles }) => vehicles),
      ),
    );
  }

  protected create(body: VehicleCreate): void {
    this.records.save(this.api.create(body), 'Veículo cadastrado.');
  }

  protected update(id: number, body: VehicleUpdate): void {
    this.records.save(this.api.update(id, body), 'Veículo atualizado.');
  }
}
