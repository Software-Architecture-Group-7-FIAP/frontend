import { Component, input, model } from '@angular/core';
import { RouterLink } from '@angular/router';

import { BrlPipe } from '../../shared/format';
import { partsSummary } from './catalog';
import { Catalog, ItemRequest, addPart, toggleService } from './items';
import { PartPicker, ProductLine } from './part-picker';

/** Escolhe serviços e peças avulsas: na abertura da OS e no orçamento. */
@Component({
  selector: 'app-item-picker',
  imports: [BrlPipe, PartPicker, RouterLink],
  template: `
    <fieldset>
      <legend>Serviços</legend>
      @for (service of catalog().services; track service.id) {
        <label class="service" [class.picked]="isChosen(service.id)">
          <input type="checkbox" [checked]="isChosen(service.id)" (change)="toggle(service.id)" />
          <span class="name">
            <span class="strong">{{ service.name }}</span>
            <span class="muted small">{{ partsSummary(service, catalog().products) }}</span>
          </span>
          <span>{{ service.base_price | brl }}</span>
        </label>
      } @empty {
        <p class="muted">
          Nenhum serviço no catálogo. <a routerLink="/servicos">Cadastrar serviço</a>
        </p>
      }
    </fieldset>
    <section>
      <h2>Peça avulsa</h2>
      <app-part-picker [products]="catalog().products" (picked)="add($event)" />
    </section>
  `,
  styleUrl: './item-picker.css',
  host: { class: 'stack' },
})
export class ItemPicker {
  readonly catalog = input.required<Catalog>();
  readonly items = model.required<ItemRequest>();

  protected readonly partsSummary = partsSummary;

  protected isChosen(id: string): boolean {
    return this.items().service_ids.includes(id);
  }

  protected toggle(id: string): void {
    this.items.update((items) => toggleService(items, id));
  }

  protected add(line: ProductLine): void {
    this.items.update((items) => addPart(items, line));
  }
}
