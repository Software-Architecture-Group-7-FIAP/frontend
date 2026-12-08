import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Observable, forkJoin, switchMap } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { Field } from '../../shared/field';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { RecordForm } from '../../shared/record-form';
import { ServiceOrder, ServiceOrdersApi } from '../service-orders/service-orders';
import { Cars, CarsApi, carOf } from '../vehicles/cars';
import { Execution, FailInput, NEXT_STEP, NextStep, WorkshopApi, failSchema } from './workshop';

interface WorkshopData {
  readonly queue: readonly Execution[];
  readonly orders: readonly ServiceOrder[];
  readonly cars: Cars;
}

/** Tablet da oficina: placa grande e um botão por carro, para usar de luva. */
@Component({
  selector: 'app-workshop-page',
  imports: [PageState, Plate, RecordForm, RouterLink],
  providers: [Action, PageLoad],
  templateUrl: './workshop-page.html',
  styleUrl: './workshop-page.css',
})
export class WorkshopPage {
  private readonly api = inject(WorkshopApi);

  protected readonly action = inject(Action);
  protected readonly load = inject<PageLoad<WorkshopData>>(PageLoad);
  protected readonly failSchema = failSchema;
  protected readonly failFields: readonly Field[] = [{ name: 'reason', label: 'O que impede?' }];
  /** Carro com o formulário de "não dá para concluir" aberto. */
  protected readonly failing = signal<number | undefined>(undefined);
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
    this.change(this.api.advance(id, step));
  }

  protected toggleFail(id: number): void {
    this.failing.update((open) => (open === id ? undefined : id));
  }

  protected fail(id: number, body: FailInput): void {
    this.change(this.api.fail(id, body));
  }

  private change(source: Observable<Execution>): void {
    this.action.run(source.pipe(switchMap(() => this.api.queue())), (queue) => {
      this.failing.set(undefined);
      this.load.data.update((data) => data && { ...data, queue });
    });
  }
}
