import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { defer, forkJoin, shareReplay } from 'rxjs';

import { PageLoad } from '../../core/page-load';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { Cars, CarsApi, carOf } from '../vehicles/cars';
import {
  ORDER_STATUSES,
  OrderFilter,
  PAGE_SIZE,
  ServiceOrder,
  ServiceOrdersApi,
  isWithDesk,
} from './service-orders';

interface OrdersData {
  readonly cars: Cars;
  readonly orders: { readonly items: readonly ServiceOrder[]; readonly total: number };
}

@Component({
  selector: 'app-service-orders-page',
  imports: [PageState, Plate, RouterLink],
  providers: [PageLoad],
  template: `
    @if (load.data(); as data) {
      <div class="top">
        <h1>Ordens de serviço</h1>
        <a class="btn" routerLink="/ordens/nova">Abrir OS</a>
      </div>
      <div class="panel">
        <div class="actions">
          <select
            class="control control--search"
            aria-label="Status"
            (change)="show({ status: status.value })"
            #status
          >
            <option value="">Todos os status</option>
            @for (option of statuses; track option) {
              <option>{{ option }}</option>
            }
          </select>
          <label class="check">
            <input
              type="checkbox"
              [checked]="filter().isClosedIncluded"
              (change)="show({ isClosedIncluded: closed.checked })"
              #closed
            />
            Incluir prontas e entregues
          </label>
        </div>
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Veículo</th>
                <th>Cliente</th>
                <th>Status</th>
                <th>Mecânico</th>
                <th>Prioridade</th>
                <th class="num">OS</th>
              </tr>
            </thead>
            <tbody>
              @for (order of data.orders.items; track order.id) {
                @let car = carOf(data.cars, order.vehicle_id);
                <tr>
                  <td>
                    <a class="row-link" [routerLink]="['/ordens', order.id]">
                      <app-plate [code]="car.plate" />{{ car.name }}
                    </a>
                  </td>
                  <td>{{ car.owner }}</td>
                  <td>
                    <span [class.wait]="isWithDesk(order)">{{ order.status }}</span>
                  </td>
                  <td>{{ order.mechanic_name ?? 'A definir' }}</td>
                  <td [class.strong]="order.priority === 'Urgente'">{{ order.priority }}</td>
                  <td class="num muted">{{ order.id }}</td>
                </tr>
              } @empty {
                <tr>
                  <td class="muted" colspan="6">Nenhuma OS com este filtro.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <div class="split pages">
          <span class="muted small" aria-live="polite">{{ range() }}</span>
          <span class="actions">
            <button
              class="btn btn--outline"
              type="button"
              [disabled]="filter().page === 1"
              (click)="show({ page: filter().page - 1 })"
            >
              Anterior
            </button>
            <button
              class="btn btn--outline"
              type="button"
              [disabled]="filter().page * pageSize >= data.orders.total"
              (click)="show({ page: filter().page + 1 })"
            >
              Próxima
            </button>
          </span>
        </div>
      </div>
    } @else {
      <app-page-state [load]="load" />
    }
  `,
  styles: `
    .table-scroll {
      margin-top: 20px;
    }
    table {
      min-width: 820px;
    }
    .pages {
      align-items: center;
      margin-top: 16px;
    }
  `,
})
export class ServiceOrdersPage {
  private readonly api = inject(ServiceOrdersApi);

  protected readonly load = inject<PageLoad<OrdersData>>(PageLoad);
  protected readonly filter = signal<OrderFilter>({ status: '', isClosedIncluded: false, page: 1 });
  protected readonly statuses = ORDER_STATUSES;
  protected readonly pageSize = PAGE_SIZE;
  protected readonly carOf = carOf;
  protected readonly isWithDesk = isWithDesk;
  protected readonly range = computed(() => {
    const { total, items } = this.load.data()?.orders ?? { total: 0, items: [] };
    if (items.length === 0) return '';
    const first = (this.filter().page - 1) * PAGE_SIZE + 1;
    return `${first} a ${first + items.length - 1} de ${total}`;
  });

  constructor() {
    const cars = inject(CarsApi).all().pipe(shareReplay(1));
    const orders = defer(() => this.api.list(this.filter()));
    this.load.start(forkJoin({ cars, orders }));
  }

  protected show(change: Partial<OrderFilter>): void {
    this.filter.update((filter) => ({ ...filter, page: 1, ...change }));
    this.load.reload();
  }
}
