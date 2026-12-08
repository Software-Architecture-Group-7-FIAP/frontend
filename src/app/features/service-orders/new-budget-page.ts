import {
  Component,
  OnInit,
  computed,
  inject,
  input,
  linkedSignal,
  numberAttribute,
} from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { CatalogApi } from '../catalog/catalog';
import { ChosenItems } from '../catalog/chosen-items';
import { ItemPicker } from '../catalog/item-picker';
import { Catalog, ItemRequest, NO_ITEMS, stillSold } from '../catalog/items';
import { ProductsApi } from '../products/products';
import { Cars, CarsApi, carOf } from '../vehicles/cars';
import { ServiceOrder, ServiceOrdersApi } from './service-orders';

interface BudgetData extends Catalog {
  readonly order: ServiceOrder;
  readonly cars: Cars;
}

@Component({
  selector: 'app-new-budget-page',
  imports: [ChosenItems, ItemPicker, PageState, Plate, RouterLink],
  providers: [Action, PageLoad],
  templateUrl: './new-budget-page.html',
})
export class NewBudgetPage implements OnInit {
  readonly id = input.required({ transform: numberAttribute });

  private readonly api = inject(ServiceOrdersApi);
  private readonly cars = inject(CarsApi);
  private readonly catalog = inject(CatalogApi);
  private readonly products = inject(ProductsApi);
  private readonly router = inject(Router);

  protected readonly action = inject(Action);
  protected readonly load = inject<PageLoad<BudgetData>>(PageLoad);
  /** Parte do que o cliente pediu na abertura da OS. */
  protected readonly items = linkedSignal<ItemRequest>(() => {
    const data = this.load.data();
    return data ? stillSold(data.order, data) : NO_ITEMS;
  });
  protected readonly isEmpty = computed(
    () => this.items().service_ids.length + this.items().products.length === 0,
  );
  protected readonly car = computed(() => {
    const data = this.load.data();
    return data && carOf(data.cars, data.order.vehicle_id);
  });

  ngOnInit(): void {
    this.load.start(
      forkJoin({
        order: this.api.get(this.id()),
        cars: this.cars.all(),
        services: this.catalog.list(),
        products: this.products.list(),
      }),
    );
  }

  protected submit(): void {
    this.action.run(
      this.api.requestBudget(this.id(), this.items()),
      () => void this.router.navigate(['/ordens', this.id()], { replaceUrl: true }),
    );
  }
}
