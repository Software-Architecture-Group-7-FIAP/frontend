import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin } from 'rxjs';

import { Action } from '../../core/action';
import { Notifications } from '../../core/notifications';
import { Field, toOptions } from '../../shared/field';
import { Page } from '../../shared/page';
import { RecordForm } from '../../shared/record-form';
import { RecordList } from '../../shared/record-list';
import { Customer, CustomersApi } from '../customers/customers';
import { Vehicle, VehiclesApi } from '../vehicles/vehicles';
import { ServiceOrderDetail } from './service-order-detail';
import {
  ORDER_STATUSES,
  OrderCreate,
  OrderFilter,
  PAGE_SIZE,
  PRIORITIES,
  ServiceOrder,
  ServiceOrdersApi,
  orderCreateSchema,
} from './service-orders';

const FIRST_PAGE: OrderFilter = { status: '', isClosedIncluded: false, page: 1 };

@Component({
  selector: 'app-service-orders-page',
  imports: [Page, RecordForm, RecordList, ServiceOrderDetail],
  providers: [Action],
  templateUrl: './service-orders-page.html',
})
export class ServiceOrdersPage {
  private readonly api = inject(ServiceOrdersApi);
  private readonly notifications = inject(Notifications);
  private readonly customers = signal<ReadonlyMap<number, Customer>>(new Map());
  private readonly vehicles = signal<ReadonlyMap<number, Vehicle>>(new Map());
  private readonly total = signal(0);

  protected readonly action = inject(Action);
  protected readonly orders = signal<readonly ServiceOrder[]>([]);
  protected readonly filter = signal(FIRST_PAGE);
  protected readonly openOrders = signal<readonly ServiceOrder[]>([]);
  protected readonly isCreating = signal(false);

  protected readonly statuses = ORDER_STATUSES;
  protected readonly createSchema = orderCreateSchema;
  protected readonly createDefaults = { priority: 'Normal' };
  protected readonly pages = computed(() => Math.max(1, Math.ceil(this.total() / PAGE_SIZE)));
  protected readonly rows = computed(() =>
    this.orders().map((order) => ({
      id: order.id,
      cells: [order.id, this.customerOf(order), order.status, order.priority],
    })),
  );
  protected readonly createFields = computed<readonly Field[]>(() => [
    {
      name: 'vehicle_id',
      label: 'Veículo',
      options: [...this.vehicles().values()].map((vehicle) => ({
        value: vehicle.id,
        label: `${vehicle.plate} - ${this.customerOf(vehicle)}`,
      })),
    },
    { name: 'priority', label: 'Prioridade', options: toOptions(PRIORITIES) },
  ]);

  constructor() {
    const sources = {
      customers: inject(CustomersApi).list(),
      vehicles: inject(VehiclesApi).list(),
      orders: this.api.list(FIRST_PAGE),
    };
    this.action.run(forkJoin(sources), ({ customers, vehicles, orders }) => {
      this.customers.set(new Map(customers.map((customer) => [customer.id, customer])));
      this.vehicles.set(new Map(vehicles.map((vehicle) => [vehicle.id, vehicle])));
      this.orders.set(orders.items);
      this.total.set(orders.total);
    });
  }

  protected customerOf(owned: { readonly customer_id: number }): string {
    return this.customers().get(owned.customer_id)?.name ?? `Cliente #${owned.customer_id}`;
  }

  protected vehicleOf({ vehicle_id: id }: ServiceOrder): string {
    const vehicle = this.vehicles().get(id);
    return vehicle ? `${vehicle.brand} ${vehicle.model} (${vehicle.plate})` : `Veículo #${id}`;
  }

  protected load(change: Partial<OrderFilter> = {}): void {
    const filter = { ...this.filter(), page: 1, ...change };
    this.filter.set(filter);
    this.action.run(this.api.list(filter), ({ items, total }) => {
      this.orders.set(items);
      this.total.set(total);
    });
  }

  protected startCreating(): void {
    this.openOrders.set([]);
    this.isCreating.set(true);
  }

  protected open(id: string | number): void {
    this.isCreating.set(false);
    this.openOrders.set(this.orders().filter((order) => order.id === id));
  }

  protected create(body: OrderCreate): void {
    const vehicle = this.vehicles().get(body.vehicle_id);
    if (!vehicle) return;
    const order = { ...body, customer_id: vehicle.customer_id };
    this.action.run(this.api.create(order), (created) => {
      this.orders.update((orders) => [created, ...orders]);
      this.total.update((total) => total + 1);
      this.open(created.id);
      this.notifications.success('OS aberta.');
    });
  }

  protected refresh(changed: ServiceOrder): void {
    this.orders.update((orders) =>
      orders.map((order) => (order.id === changed.id ? changed : order)),
    );
  }
}
