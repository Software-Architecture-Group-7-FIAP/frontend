import { Component, OnInit, computed, inject, input, numberAttribute, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { forkJoin } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { BrlPipe, sumPrices } from '../../shared/format';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { CatalogApi, WorkshopService, partsSummary } from '../catalog/catalog';
import { PartPicker, ProductLine } from '../catalog/part-picker';
import { Product, ProductsApi } from '../products/products';
import { Cars, CarsApi, carOf } from '../vehicles/cars';
import { ServiceOrder, ServiceOrdersApi } from './service-orders';

interface BudgetData {
  readonly order: ServiceOrder;
  readonly cars: Cars;
  readonly services: readonly WorkshopService[];
  readonly products: readonly Product[];
}

interface PricedLine {
  readonly key: string;
  readonly label: string;
  readonly price: string;
  readonly quantity: number;
  /** Só a peça avulsa sai sozinha; as do serviço saem com ele. */
  readonly looseId?: string;
}

function partLine(line: ProductLine, products: readonly Product[]): Omit<PricedLine, 'key'> {
  const { product_id: id, quantity } = line;
  const product = products.find((item) => item.id === id);
  const label = `${quantity} ${product?.name ?? id}`;
  return { label, price: product?.unit_price ?? '0', quantity };
}

@Component({
  selector: 'app-new-budget-page',
  imports: [BrlPipe, PageState, PartPicker, Plate, RouterLink],
  providers: [Action, PageLoad],
  templateUrl: './new-budget-page.html',
  styleUrl: './new-budget-page.css',
})
export class NewBudgetPage implements OnInit {
  readonly id = input.required({ transform: numberAttribute });

  private readonly api = inject(ServiceOrdersApi);
  private readonly cars = inject(CarsApi);
  private readonly catalog = inject(CatalogApi);
  private readonly products = inject(ProductsApi);
  private readonly router = inject(Router);
  private readonly serviceIds = signal<readonly string[]>([]);
  private readonly parts = signal<readonly ProductLine[]>([]);

  protected readonly action = inject(Action);
  protected readonly load = inject<PageLoad<BudgetData>>(PageLoad);
  protected readonly partsSummary = partsSummary;
  protected readonly sumPrices = sumPrices;
  protected readonly car = computed(() => {
    const data = this.load.data();
    return data && carOf(data.cars, data.order.vehicle_id);
  });
  protected readonly lines = computed<readonly PricedLine[]>(() => {
    const { services = [], products = [] } = this.load.data() ?? {};
    return [
      ...services
        .filter(({ id }) => this.isChosen(id))
        .flatMap((service) => [
          { key: service.id, label: service.name, price: service.base_price, quantity: 1 },
          ...service.product_lines.map((line) => ({
            key: `${service.id}/${line.product_id}`,
            ...partLine(line, products),
          })),
        ]),
      ...this.parts().map((line) => ({
        key: line.product_id,
        looseId: line.product_id,
        ...partLine(line, products),
      })),
    ];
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

  protected isChosen(id: string): boolean {
    return this.serviceIds().includes(id);
  }

  protected toggle(id: string): void {
    this.serviceIds.update((ids) =>
      ids.includes(id) ? ids.filter((current) => current !== id) : [...ids, id],
    );
  }

  /** Repetir a peça troca a quantidade. */
  protected addPart(line: ProductLine): void {
    this.removePart(line.product_id);
    this.parts.update((parts) => [...parts, line]);
  }

  protected removePart(id: string): void {
    this.parts.update((parts) => parts.filter(({ product_id }) => product_id !== id));
  }

  protected submit(): void {
    const body = { service_ids: this.serviceIds(), products: this.parts() };
    this.action.run(
      this.api.requestBudget(this.id(), body),
      () => void this.router.navigate(['/ordens', this.id()], { replaceUrl: true }),
    );
  }
}
