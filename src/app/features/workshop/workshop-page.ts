import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { forkJoin, switchMap } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { ServiceOrder, ServiceOrdersApi } from '../service-orders/service-orders';
import { Cars, CarsApi, carOf } from '../vehicles/cars';
import { NEXT_STEP, NextStep, WorkshopApi, Execution } from './workshop';

interface WorkshopData {
  readonly queue: readonly Execution[];
  readonly orders: readonly ServiceOrder[];
  readonly cars: Cars;
}

/** Tablet da oficina: placa grande e um botão por carro, para usar de luva. */
@Component({
  selector: 'app-workshop-page',
  imports: [PageState, Plate, RouterLink],
  providers: [Action, PageLoad],
  templateUrl: './workshop-page.html',
  styleUrl: './workshop-page.css',
})
export class WorkshopPage {
  private readonly api = inject(WorkshopApi);

  protected readonly action = inject(Action);
  protected readonly load = inject<PageLoad<WorkshopData>>(PageLoad);
  private readonly jobs = computed(() => {
    const { queue, orders, cars } = this.load.data() ?? { queue: [], orders: [], cars: new Map() };
    return queue.map((execution) => {
      const order = orders.find(({ id }) => id === execution.service_order_id);
      return {
        ...execution,
        id: execution.service_order_id,
        car: carOf(cars, order?.vehicle_id ?? 0),
        mechanic: order?.mechanic_name ?? 'sem mecânico',
        step: NEXT_STEP[execution.status],
      };
    });
  });
  protected readonly inBoxes = computed(() =>
    this.jobs().filter(({ status }) => status !== 'Na fila'),
  );
  protected readonly waiting = computed(() =>
    this.jobs().filter(({ status }) => status === 'Na fila'),
  );

  constructor() {
    this.load.start(
      forkJoin({
        queue: this.api.queue(),
        orders: inject(ServiceOrdersApi).inShop(),
        cars: inject(CarsApi).all(),
      }),
    );
    this.load.refreshOnReturn();
  }

  protected advance(id: number, step: NextStep): void {
    const updated = this.api.advance(id, step).pipe(switchMap(() => this.api.queue()));
    this.action.run(updated, (queue) =>
      this.load.data.update((data) => data && { ...data, queue }),
    );
  }
}
