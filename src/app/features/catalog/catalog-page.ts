import { Component, computed, inject, signal } from '@angular/core';
import { forkJoin, map, tap } from 'rxjs';

import { Action } from '../../core/action';
import { Page } from '../../shared/page';
import { RecordForm } from '../../shared/record-form';
import { RecordList } from '../../shared/record-list';
import { Records } from '../../shared/records';
import { Product, ProductsApi } from '../products/products';
import {
  CatalogApi,
  SERVICE_FIELDS,
  ServiceInput,
  WorkshopService,
  serviceInputSchema,
} from './catalog';
import { ProductLine, ProductLines } from './product-lines';

@Component({
  selector: 'app-catalog-page',
  imports: [Page, ProductLines, RecordForm, RecordList],
  providers: [Action, Records],
  template: `
    <app-page heading="Serviços" addLabel="Novo serviço" (add)="records.startCreating()">
      <app-record-list
        appList
        [headers]="['Nome', 'Preço (R$)', 'Horas']"
        [rows]="rows()"
        [selected]="records.selected()?.id"
        [isLoading]="records.action.isBusy()"
        (picked)="records.open($event)"
      />
      @if (records.isCreating()) {
        <h2 class="detail-title-text">Novo serviço</h2>
        <app-record-form
          [fields]="fields"
          [schema]="schema"
          [isBusy]="records.action.isBusy()"
          (saved)="create($event)"
        />
      } @else if (records.selected(); as service) {
        <h2 class="detail-title-text">{{ service.name }}</h2>
        <app-record-form
          [fields]="fields"
          [schema]="schema"
          [value]="service"
          [isBusy]="records.action.isBusy()"
          (saved)="update(service.id, $event)"
        />
        <section class="action-section">
          <h3>Peças usadas neste serviço</h3>
          <app-product-lines
            [products]="products()"
            [lines]="service.product_lines"
            (linesChange)="updateLines(service.id, $event)"
          />
        </section>
      } @else {
        <p class="model-detail-message">Nenhum serviço selecionado.</p>
      }
    </app-page>
  `,
})
export class CatalogPage {
  private readonly api = inject(CatalogApi);

  protected readonly records = inject<Records<WorkshopService>>(Records);
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly fields = SERVICE_FIELDS;
  protected readonly schema = serviceInputSchema;
  protected readonly rows = computed(() =>
    this.records.items().map((service) => ({
      id: service.id,
      cells: [service.name, service.base_price, service.estimated_hours],
    })),
  );

  constructor() {
    const sources = { products: inject(ProductsApi).list(), services: this.api.list() };
    this.records.load(
      forkJoin(sources).pipe(
        tap(({ products }) => this.products.set(products)),
        map(({ services }) => services),
      ),
    );
  }

  protected create(body: ServiceInput): void {
    this.records.save(this.api.create(body), 'Serviço cadastrado.');
  }

  protected update(id: string, body: ServiceInput): void {
    this.records.save(this.api.update(id, body), 'Serviço atualizado.');
  }

  protected updateLines(id: string, lines: readonly ProductLine[]): void {
    this.records.save(this.api.update(id, { product_lines: lines }), 'Peças atualizadas.');
  }
}
