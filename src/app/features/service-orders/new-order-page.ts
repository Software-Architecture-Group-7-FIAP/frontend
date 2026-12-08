import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { PageState } from '../../shared/page-state';
import { Cars, CarsApi } from '../vehicles/cars';
import { normalizePlate, plateSchema } from '../vehicles/vehicles';
import { PRIORITIES, Priority, ServiceOrdersApi } from './service-orders';

@Component({
  selector: 'app-new-order-page',
  imports: [PageState, RouterLink],
  providers: [Action, PageLoad],
  templateUrl: './new-order-page.html',
  styleUrl: './new-order-page.css',
})
export class NewOrderPage {
  /** `?veiculo=7`: vem do cadastro do cliente. */
  readonly veiculo = input('');

  private readonly api = inject(ServiceOrdersApi);
  private readonly router = inject(Router);

  protected readonly action = inject(Action);
  protected readonly load = inject<PageLoad<Cars>>(PageLoad);
  protected readonly priorities = PRIORITIES;
  protected readonly priority = signal<Priority>('Normal');
  protected readonly plate = linkedSignal(
    () => this.load.data()?.get(Number(this.veiculo()))?.plate ?? '',
  );
  protected readonly car = computed(() => {
    const plate = normalizePlate(this.plate());
    return [...(this.load.data()?.values() ?? [])].find((car) => car.plate === plate);
  });
  protected readonly isUnknown = computed(
    () => !this.car() && plateSchema.safeParse(this.plate()).success,
  );

  constructor() {
    this.load.start(inject(CarsApi).all());
  }

  protected create(event: Event): void {
    event.preventDefault();
    const car = this.car();
    if (!car) return;
    const body = { vehicle_id: car.id, customer_id: car.customerId, priority: this.priority() };
    this.action.run(
      this.api.create(body),
      ({ id }) => void this.router.navigate(['/ordens', id], { replaceUrl: true }),
    );
  }
}
