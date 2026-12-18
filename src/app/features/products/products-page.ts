import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { catchError, forkJoin, map, of, tap } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { BrlPipe, firstName } from '../../shared/format';
import { PageState } from '../../shared/page-state';
import { Plate } from '../../shared/plate';
import { RecordForm } from '../../shared/record-form';
import { Records } from '../../shared/records';
import { Budget, BudgetsApi } from '../budgets/budgets';
import { ServiceOrder, ServiceOrdersApi } from '../service-orders/service-orders';
import { Cars, CarsApi } from '../vehicles/cars';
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
import { findShortages } from './shortages';

interface Waiting {
  readonly orders: readonly ServiceOrder[];
  readonly budgets: readonly Budget[];
  readonly cars: Cars;
}

@Component({
  selector: 'app-products-page',
  imports: [BrlPipe, PageState, Plate, RecordForm, RouterLink],
  providers: [Action, PageLoad, Records],
  templateUrl: './products-page.html',
  styleUrl: './products-page.css',
})
export class ProductsPage {
  private readonly api = inject(ProductsApi);
  private readonly waiting = signal<Waiting>({ orders: [], budgets: [], cars: new Map() });

  protected readonly records = inject<Records<Product>>(Records);
  protected readonly createFields = PRODUCT_CREATE_FIELDS;
  protected readonly createSchema = productCreateSchema;
  protected readonly updateFields = PRODUCT_UPDATE_FIELDS;
  protected readonly updateSchema = productUpdateSchema;
  protected readonly restockFields = RESTOCK_FIELDS;
  protected readonly restockSchema = restockSchema;
  protected readonly firstName = firstName;
  /** Depois da entrada a peça sai da lista, mesmo antes de a OS mudar de status. */
  protected readonly shortages = computed(() => {
    const { orders, budgets, cars } = this.waiting();
    const found = findShortages(orders, budgets, this.records.items(), cars);
    return found.filter(({ missing }) => missing.length > 0);
  });

  constructor() {
    // O estoque abre mesmo sem os outros serviços: só falta o aviso de carro parado.
    const waiting = forkJoin({
      orders: inject(ServiceOrdersApi).inShop(),
      budgets: inject(BudgetsApi).list(),
      cars: inject(CarsApi).all(),
    }).pipe(catchError(() => of(this.waiting())));
    this.records.page.start(
      forkJoin({ products: this.api.list(), waiting }).pipe(
        tap((data) => this.waiting.set(data.waiting)),
        map(({ products }) => products),
      ),
    );
  }

  protected create(body: ProductCreate): void {
    this.records.save(this.api.create(body), 'Peça cadastrada.');
  }

  protected update(id: string, body: ProductUpdate): void {
    this.records.save(this.api.update(id, body), 'Peça atualizada.');
  }

  protected restock(id: string, quantity: number): void {
    this.records.save(this.api.restock(id, quantity), 'Entrada registrada.');
  }
}
