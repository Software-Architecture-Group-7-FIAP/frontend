import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { Observable, catchError, forkJoin, of } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { PageState } from '../../shared/page-state';
import { CatalogApi } from '../catalog/catalog';
import { ChosenItems } from '../catalog/chosen-items';
import { ItemPicker } from '../catalog/item-picker';
import { Catalog, ItemRequest, NO_ITEMS } from '../catalog/items';
import { ProductsApi } from '../products/products';
import { Cars, CarsApi } from '../vehicles/cars';
import { normalizePlate, plateSchema } from '../vehicles/vehicles';
import { PRIORITIES, Priority, ServiceOrdersApi } from './service-orders';

interface NewOrderData {
  readonly cars: Cars;
  readonly catalog: Catalog | undefined;
}

@Component({
  selector: 'app-new-order-page',
  imports: [ChosenItems, ItemPicker, PageState, RouterLink],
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
  protected readonly load = inject<PageLoad<NewOrderData>>(PageLoad);
  protected readonly priorities = PRIORITIES;
  protected readonly priority = signal<Priority>('Normal');
  protected readonly items = signal<ItemRequest>(NO_ITEMS);
  protected readonly plate = linkedSignal(
    () => this.load.data()?.cars.get(Number(this.veiculo()))?.plate ?? '',
  );
  protected readonly car = computed(() => {
    const plate = normalizePlate(this.plate());
    return [...(this.load.data()?.cars.values() ?? [])].find((car) => car.plate === plate);
  });
  protected readonly isUnknown = computed(
    () => !this.car() && plateSchema.safeParse(this.plate()).success,
  );

  constructor() {
    const catalog: Observable<Catalog | undefined> = forkJoin({
      services: inject(CatalogApi).list(),
      products: inject(ProductsApi).list(),
    }).pipe(catchError(() => of(undefined))); // sem o catálogo, a OS abre do mesmo jeito
    this.load.start(forkJoin({ cars: inject(CarsApi).all(), catalog }));
  }

  protected create(event: Event): void {
    event.preventDefault();
    const car = this.car();
    if (!car) return;
    const body = {
      vehicle_id: car.id,
      customer_id: car.customerId,
      priority: this.priority(),
      ...this.items(),
    };
    this.action.run(
      this.api.create(body),
      ({ id }) => void this.router.navigate(['/ordens', id], { replaceUrl: true }),
    );
  }
}
