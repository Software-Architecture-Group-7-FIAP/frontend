import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { PageLoad } from '../../core/page-load';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { ServiceOrder, ServiceOrdersApi } from '../service-orders/service-orders';
import { Cars, CarsApi } from '../vehicles/cars';
import { Execution, WorkshopApi } from '../workshop/workshop';
import { toBoard } from './board';

interface YardData {
  readonly orders: readonly ServiceOrder[];
  readonly cars: Cars;
  readonly queue: readonly Execution[];
}

@Component({
  selector: 'app-yard-page',
  imports: [PageState, Plate, RouterLink],
  providers: [PageLoad],
  template: `
    @if (board(); as board) {
      <div class="top">
        <h1>{{ heading() }}</h1>
        <input
          class="control control--search"
          type="search"
          aria-label="Buscar por placa ou cliente"
          placeholder="Placa ou cliente"
          (input)="search.set(box.value)"
          #box
        />
        <a class="btn" routerLink="/ordens/nova">Abrir OS</a>
      </div>
      <div class="columns">
        <section class="panel desk">
          <div class="title">
            <h2>Esperando a recepção</h2>
            @if (board.desk.length) {
              <span class="wait">{{ board.desk.length }}</span>
            }
          </div>
          <ul class="rows">
            @for (item of board.desk; track item.id) {
              <li>
                <a class="car" [routerLink]="['/ordens', item.id]">
                  <app-plate [code]="item.car.plate" />
                  <span>
                    <span class="strong">{{ item.car.name }}</span>
                    <span class="muted small">{{ item.note }}</span>
                  </span>
                </a>
                <a class="btn" [class.btn--outline]="!item.isMain" [routerLink]="item.link">{{
                  item.action
                }}</a>
              </li>
            } @empty {
              <li class="muted">Nenhum carro esperando a recepção.</li>
            }
          </ul>
        </section>
        @for (lane of board.lanes; track lane.name) {
          <section class="lane">
            <h2>
              {{ lane.name }} <span class="muted">{{ lane.cars.length }}</span>
            </h2>
            <ul class="rows">
              @for (item of lane.cars; track item.id) {
                <li>
                  <a class="car" [routerLink]="['/ordens', item.id]">
                    <app-plate [code]="item.car.plate" />
                    <span>
                      <span class="strong">{{ item.car.name }}</span>
                      <span class="muted small">{{ item.note }}</span>
                    </span>
                  </a>
                </li>
              }
            </ul>
          </section>
        }
      </div>
    } @else {
      <app-page-state [load]="load" />
    }
  `,
  styles: `
    .desk {
      flex: 3 1 480px;
    }
    .lane {
      flex: 1 1 170px;
      padding-top: 24px;
    }
    .title {
      display: flex;
      align-items: center;
      gap: 10px;
    }
    .rows {
      margin-top: 12px;
    }
    .desk li {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 12px 16px;
    }
    .car {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 8px 16px;
      color: var(--ink);
      text-decoration: none;
    }
    .desk .car {
      flex: 1 1 280px;
      flex-wrap: nowrap;
    }
    .car > span {
      display: grid;
    }
    .car:hover .strong {
      text-decoration: underline;
    }
    h2 .muted {
      font-weight: 500;
    }
    @media (max-width: 799px) {
      .desk .btn {
        width: 100%;
      }
      .lane {
        flex-basis: 100%;
        padding-top: 0;
      }
    }
  `,
})
export class YardPage {
  protected readonly load = inject<PageLoad<YardData>>(PageLoad);
  protected readonly search = signal('');

  protected readonly board = computed(() => {
    const data = this.load.data();
    if (!data) return undefined;
    const queue = data.queue.map(({ service_order_id: id }) => id);
    return toBoard(data.orders, data.cars, queue, this.search());
  });
  protected readonly heading = computed(() => {
    const count = this.load.data()?.orders.length ?? 0;
    if (count === 0) return 'Nenhum carro no pátio';
    return count === 1 ? '1 carro no pátio' : `${count} carros no pátio`;
  });

  constructor() {
    this.load.start(
      forkJoin({
        orders: inject(ServiceOrdersApi).inShop(),
        cars: inject(CarsApi).all(),
        queue: inject(WorkshopApi).queue(),
      }),
    );
    this.load.refreshOnReturn();
  }
}
