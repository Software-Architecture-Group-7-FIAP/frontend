import {
  Component,
  OnInit,
  booleanAttribute,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, map, tap } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { matches } from '../../shared/format';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { RecordForm } from '../../shared/record-form';
import { Records } from '../../shared/records';
import {
  VEHICLE_CREATE_FIELDS,
  VEHICLE_UPDATE_FIELDS,
  Vehicle,
  VehicleInput,
  VehicleUpdate,
  VehiclesApi,
  vehicleCreateSchema,
  vehicleUpdateSchema,
} from '../vehicles/vehicles';
import {
  CUSTOMER_CREATE_FIELDS,
  CUSTOMER_UPDATE_FIELDS,
  Customer,
  CustomerCreate,
  CustomerUpdate,
  CustomersApi,
  DOCUMENT_FIELD,
  customerCreateSchema,
  customerUpdateSchema,
  documentSchema,
} from './customers';

const VISIBLE_DIGITS = 3;
const CPF_DIGITS = 11;

/** Qual formulário está aberto no cliente: um carro (pelo id), um carro novo ou o documento. */
type Panel = number | 'new-car' | 'document';

@Component({
  selector: 'app-customers-page',
  imports: [PageState, Plate, RecordForm, RouterLink],
  providers: [Action, PageLoad, Records],
  templateUrl: './customers-page.html',
  styleUrl: './customers-page.css',
})
export class CustomersPage implements OnInit {
  /** `?novo=true`: vem de "Abrir OS", com o carro ainda sem cadastro. */
  readonly novo = input(false, { transform: booleanAttribute });

  private readonly api = inject(CustomersApi);
  private readonly vehiclesApi = inject(VehiclesApi);
  private readonly vehicles = signal<readonly Vehicle[]>([]);

  protected readonly records = inject<Records<Customer>>(Records);
  protected readonly search = signal('');
  protected readonly rows = computed(() =>
    this.records
      .items()
      .map((customer) => ({ customer, cars: this.carsOf(customer) }))
      .filter(({ customer: { name, documents }, cars }) =>
        matches(this.search(), name, ...documents, ...cars.map(({ plate }) => plate)),
      )
      .sort((left, right) => left.customer.name.localeCompare(right.customer.name)),
  );
  protected readonly cars = computed(() => {
    const customer = this.records.selected();
    return customer ? this.carsOf(customer) : [];
  });
  /** Cliente sem carro já abre o cadastro do carro. */
  protected readonly panel = linkedSignal<number | undefined, Panel | undefined>({
    source: () => this.records.selected()?.id,
    computation: () => (this.cars().length ? undefined : 'new-car'),
  });

  protected readonly createFields = CUSTOMER_CREATE_FIELDS;
  protected readonly createSchema = customerCreateSchema;
  protected readonly updateFields = CUSTOMER_UPDATE_FIELDS;
  protected readonly updateSchema = customerUpdateSchema;
  protected readonly documentFields = [DOCUMENT_FIELD];
  protected readonly documentSchema = documentSchema;
  protected readonly carCreateFields = VEHICLE_CREATE_FIELDS;
  protected readonly carCreateSchema = vehicleCreateSchema;
  protected readonly carUpdateFields = VEHICLE_UPDATE_FIELDS;
  protected readonly carUpdateSchema = vehicleUpdateSchema;

  ngOnInit(): void {
    if (this.novo()) this.records.startCreating();
    const sources = { customers: this.api.list(), vehicles: this.vehiclesApi.list() };
    this.records.page.start(
      forkJoin(sources).pipe(
        tap(({ vehicles }) => this.vehicles.set(vehicles)),
        map(({ customers }) => customers),
      ),
    );
  }

  protected toggle(panel: Panel): void {
    this.panel.update((open) => (open === panel ? undefined : panel));
  }

  /** O documento inteiro não precisa ficar exposto na tela do balcão. */
  protected masked({ documents }: Customer): string {
    return documents
      .map((value) => {
        const kind = value.length === CPF_DIGITS ? 'CPF' : 'CNPJ';
        return `${kind} terminado em ${value.slice(-VISIBLE_DIGITS)}`;
      })
      .join(', ');
  }

  protected create(body: CustomerCreate): void {
    this.records.save(this.api.create(body), 'Cliente cadastrado.');
  }

  protected update(id: number, body: CustomerUpdate): void {
    this.records.save(this.api.update(id, body), 'Contato atualizado.');
  }

  protected addDocument(id: number, document: string): void {
    const closed = this.api.addDocument(id, document).pipe(tap(() => this.panel.set(undefined)));
    this.records.save(closed, 'Documento adicionado.');
  }

  protected createCar(customer: Customer, body: VehicleInput): void {
    const source = this.vehiclesApi.create({ ...body, customer_id: customer.id });
    this.records.action.run(source, (created) => {
      this.vehicles.update((vehicles) => [...vehicles, created]);
      this.panel.set(undefined);
    });
  }

  protected updateCar(id: number, body: VehicleUpdate): void {
    this.records.action.run(this.vehiclesApi.update(id, body), (saved) => {
      this.vehicles.update((vehicles) => vehicles.map((item) => (item.id === id ? saved : item)));
      this.panel.set(undefined);
    });
  }

  private carsOf({ id }: Customer): readonly Vehicle[] {
    return this.vehicles().filter(({ customer_id }) => customer_id === id);
  }
}
