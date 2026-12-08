import { Component, computed, inject } from '@angular/core';

import { Action } from '../../core/action';
import { Page } from '../../shared/page';
import { RecordForm } from '../../shared/record-form';
import { RecordList } from '../../shared/record-list';
import { Records } from '../../shared/records';
import {
  PRODUCT_CREATE_FIELDS,
  PRODUCT_UPDATE_FIELDS,
  Product,
  ProductCreate,
  ProductUpdate,
  ProductsApi,
  RESTOCK_FIELDS,
  productCreateSchema,
  productUpdateSchema,
  restockSchema,
} from './products';

@Component({
  selector: 'app-products-page',
  imports: [Page, RecordForm, RecordList],
  providers: [Action, Records],
  template: `
    <app-page heading="Produtos e estoque" addLabel="Novo produto" (add)="records.startCreating()">
      <app-record-list
        appList
        [headers]="['SKU', 'Nome', 'Disponível', 'Reservado']"
        [rows]="rows()"
        [selected]="records.selected()?.id"
        [isLoading]="records.action.isBusy()"
        (picked)="records.open($event)"
      />
      @if (records.isCreating()) {
        <h2 class="detail-title-text">Novo produto</h2>
        <app-record-form
          [fields]="createFields"
          [schema]="createSchema"
          [isBusy]="records.action.isBusy()"
          (saved)="create($event)"
        />
      } @else if (records.selected(); as product) {
        <h2 class="detail-title-text">{{ product.name }} ({{ product.sku }})</h2>
        <app-record-form
          [fields]="updateFields"
          [schema]="updateSchema"
          [value]="product"
          [isBusy]="records.action.isBusy()"
          (saved)="update(product.id, $event)"
        />
        <section class="action-section">
          <h3>Repor estoque</h3>
          <p class="note">
            Disponível: {{ product.available_quantity }}. Reservado:
            {{ product.reserved_quantity }}. A reposição libera as OS que aguardam esta peça.
          </p>
          <app-record-form
            submitLabel="Repor"
            [fields]="restockFields"
            [schema]="restockSchema"
            [value]="product"
            [isBusy]="records.action.isBusy()"
            (saved)="restock(product.id, $event.quantity)"
          />
        </section>
      } @else {
        <p class="model-detail-message">Nenhum produto selecionado.</p>
      }
    </app-page>
  `,
})
export class ProductsPage {
  private readonly api = inject(ProductsApi);

  protected readonly records = inject<Records<Product>>(Records);
  protected readonly createFields = PRODUCT_CREATE_FIELDS;
  protected readonly createSchema = productCreateSchema;
  protected readonly updateFields = PRODUCT_UPDATE_FIELDS;
  protected readonly updateSchema = productUpdateSchema;
  protected readonly restockFields = RESTOCK_FIELDS;
  protected readonly restockSchema = restockSchema;
  protected readonly rows = computed(() =>
    this.records.items().map((product) => ({
      id: product.id,
      cells: [product.sku, product.name, product.available_quantity, product.reserved_quantity],
    })),
  );

  constructor() {
    this.records.load(this.api.list());
  }

  protected create(body: ProductCreate): void {
    this.records.save(this.api.create(body), 'Produto cadastrado.');
  }

  protected update(id: string, body: ProductUpdate): void {
    this.records.save(this.api.update(id, body), 'Produto atualizado.');
  }

  protected restock(id: string, quantity: number): void {
    this.records.save(this.api.restock(id, quantity), 'Estoque reposto.');
  }
}
