import { Component, computed, inject, input, output, signal } from '@angular/core';
import { forkJoin } from 'rxjs';

import { Action } from '../../core/action';
import { CatalogApi, WorkshopService } from '../catalog/catalog';
import { ProductLine, ProductLines } from '../catalog/product-lines';
import { Product, ProductsApi } from '../products/products';
import { BudgetRequest } from './service-orders';

/** Escolha de serviços e peças avulsas. As peças de cada serviço já entram sozinhas. */
@Component({
  selector: 'app-budget-request',
  imports: [ProductLines],
  providers: [Action],
  template: `
    <fieldset class="choice-list">
      <legend>Serviços</legend>
      @for (service of services(); track service.id) {
        <label>
          <input
            type="checkbox"
            [checked]="serviceIds().includes(service.id)"
            (change)="toggle(service.id)"
          />
          {{ service.name }} (R$ {{ service.base_price }})
        </label>
      } @empty {
        <p class="note">Nenhum serviço no catálogo.</p>
      }
    </fieldset>
    <h4>Peças avulsas</h4>
    <app-product-lines [products]="products()" [(lines)]="lines" />
    <div class="button-list">
      <button
        class="btn btn-primary"
        type="button"
        [disabled]="isBusy() || isEmpty()"
        (click)="submit()"
      >
        Gerar orçamento
      </button>
    </div>
  `,
})
export class BudgetRequestForm {
  readonly isBusy = input(false);
  readonly requested = output<BudgetRequest>();

  protected readonly services = signal<readonly WorkshopService[]>([]);
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly serviceIds = signal<readonly string[]>([]);
  protected readonly lines = signal<readonly ProductLine[]>([]);
  protected readonly isEmpty = computed(
    () => this.serviceIds().length === 0 && this.lines().length === 0,
  );

  constructor() {
    const sources = {
      services: inject(CatalogApi).list(),
      products: inject(ProductsApi).list(),
    };
    inject(Action).run(forkJoin(sources), ({ services, products }) => {
      this.services.set(services);
      this.products.set(products);
    });
  }

  protected toggle(id: string): void {
    this.serviceIds.update((ids) =>
      ids.includes(id) ? ids.filter((current) => current !== id) : [...ids, id],
    );
  }

  protected submit(): void {
    this.requested.emit({ service_ids: this.serviceIds(), products: this.lines() });
  }
}
