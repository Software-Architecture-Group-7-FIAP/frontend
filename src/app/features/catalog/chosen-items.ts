import { Component, computed, input, model } from '@angular/core';

import { BrlPipe, sumPrices } from '../../shared/format';
import { Catalog, ItemRequest, pricedLines, removePart } from './items';

/** O que foi escolhido, com o total. */
@Component({
  selector: 'app-chosen-items',
  imports: [BrlPipe],
  template: `
    <ul class="rows">
      @for (line of lines(); track line.key) {
        <li class="split">
          <span>
            {{ line.label }}
            @if (line.looseId; as id) {
              <button
                class="link-btn"
                type="button"
                [attr.aria-label]="'Tirar ' + line.label"
                (click)="remove(id)"
              >
                Tirar
              </button>
            }
          </span>
          <span>{{ sumPrices([line]) | brl }}</span>
        </li>
      } @empty {
        <li class="muted">Marque um serviço para começar.</li>
      }
    </ul>
    <p class="split total" aria-live="polite">
      <span>Total</span>
      <strong>{{ sumPrices(lines()) | brl }}</strong>
    </p>
  `,
})
export class ChosenItems {
  readonly catalog = input.required<Catalog>();
  readonly items = model.required<ItemRequest>();

  protected readonly sumPrices = sumPrices;
  protected readonly lines = computed(() => pricedLines(this.items(), this.catalog()));

  protected remove(id: string): void {
    this.items.update((items) => removePart(items, id));
  }
}
