import { Component, inject, signal } from '@angular/core';
import { forkJoin, map, tap } from 'rxjs';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { BrlPipe } from '../../shared/format';
import { PageState } from '../../shared/page-state';
import { RecordForm } from '../../shared/record-form';
import { Records } from '../../shared/records';
import { Product, ProductsApi } from '../products/products';
import {
  CatalogApi,
  SERVICE_FIELDS,
  ServiceInput,
  WorkshopService,
  partsSummary,
  serviceInputSchema,
} from './catalog';
import { PartPicker, ProductLine } from './part-picker';

@Component({
  selector: 'app-catalog-page',
  imports: [BrlPipe, PageState, PartPicker, RecordForm],
  providers: [Action, PageLoad, Records],
  template: `
    @if (records.page.data(); as services) {
      <div class="top">
        <h1>Serviços</h1>
        <button class="btn" type="button" (click)="records.startCreating()">
          Cadastrar serviço
        </button>
      </div>
      <div class="columns">
        <div class="col-main table-scroll">
          <table>
            <thead>
              <tr>
                <th>Serviço</th>
                <th class="num">Tempo</th>
                <th class="num">Mão de obra</th>
              </tr>
            </thead>
            <tbody>
              @for (service of services; track service.id) {
                <tr [class.selected]="service === records.selected()">
                  <td>
                    <button
                      class="row-btn"
                      type="button"
                      [attr.aria-pressed]="service === records.selected()"
                      (click)="records.open(service.id)"
                    >
                      {{ service.name }}
                    </button>
                    <div class="muted small">{{ partsSummary(service, products()) }}</div>
                  </td>
                  <td class="num">{{ hours(service) }} h</td>
                  <td class="num">{{ service.base_price | brl }}</td>
                </tr>
              } @empty {
                <tr>
                  <td class="muted" colspan="3">Nenhum serviço cadastrado.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <section class="panel col-half stack">
          @if (records.isCreating()) {
            <h2>Novo serviço</h2>
            <app-record-form
              submitLabel="Salvar serviço"
              [fields]="fields"
              [schema]="schema"
              [isBusy]="records.action.isBusy()"
              (saved)="create($event)"
            />
          } @else if (records.selected(); as service) {
            <h2>{{ service.name }}</h2>
            <app-record-form
              submitLabel="Salvar serviço"
              [fields]="fields"
              [schema]="schema"
              [value]="service"
              [isBusy]="records.action.isBusy()"
              (saved)="update(service.id, $event)"
            />
            <section>
              <h3>Peças que entram junto</h3>
              <ul class="rows">
                @for (line of service.product_lines; track line.product_id) {
                  <li class="split">
                    <span>{{ line.quantity }} {{ nameOf(line) }}</span>
                    <button
                      class="link-btn"
                      type="button"
                      [attr.aria-label]="'Tirar ' + nameOf(line)"
                      [disabled]="records.action.isBusy()"
                      (click)="setLines(service.id, without(service, line))"
                    >
                      Tirar
                    </button>
                  </li>
                } @empty {
                  <li class="muted">Só mão de obra.</li>
                }
              </ul>
              <app-part-picker
                [products]="products()"
                [isBusy]="records.action.isBusy()"
                (picked)="setLines(service.id, [...without(service, $event), $event])"
              />
            </section>
          } @else {
            <p class="muted">Escolha um serviço para editar.</p>
          }
        </section>
      </div>
    } @else {
      <app-page-state [load]="records.page" />
    }
  `,
  styles: `
    :host {
      --field-min: 140px;
    }
    table {
      min-width: 440px;
    }
    td {
      border-color: var(--line-floor);
    }
    .rows {
      margin: 8px 0 12px;
    }
    .rows .split {
      align-items: center;
      padding: 2px 0;
    }
  `,
})
export class CatalogPage {
  private readonly api = inject(CatalogApi);

  protected readonly records = inject<Records<WorkshopService>>(Records);
  protected readonly products = signal<readonly Product[]>([]);
  protected readonly fields = SERVICE_FIELDS;
  protected readonly schema = serviceInputSchema;
  protected readonly partsSummary = partsSummary;

  constructor() {
    const sources = { products: inject(ProductsApi).list(), services: this.api.list() };
    this.records.page.start(
      forkJoin(sources).pipe(
        tap(({ products }) => this.products.set(products)),
        map(({ services }) => services),
      ),
    );
  }

  protected hours({ estimated_hours: hours }: WorkshopService): string {
    return Number(hours).toLocaleString('pt-BR');
  }

  protected nameOf({ product_id: id }: ProductLine): string {
    return this.products().find((product) => product.id === id)?.name ?? id;
  }

  /** Repetir a peça troca a quantidade. */
  protected without(service: WorkshopService, line: ProductLine): readonly ProductLine[] {
    return service.product_lines.filter(({ product_id }) => product_id !== line.product_id);
  }

  protected create(body: ServiceInput): void {
    this.records.save(this.api.create(body), 'Serviço cadastrado.');
  }

  protected update(id: string, body: ServiceInput): void {
    this.records.save(this.api.update(id, body), 'Serviço atualizado.');
  }

  protected setLines(id: string, lines: readonly ProductLine[]): void {
    this.records.save(this.api.update(id, { product_lines: lines }), 'Peças atualizadas.');
  }
}
