import { Component, computed, input, output } from '@angular/core';
import * as z from 'zod';

import { Field } from '../../shared/field';
import { requiredText, wholeNumber } from '../../shared/inputs';
import { RecordForm } from '../../shared/record-form';
import { Product } from '../products/products';

export const productLineSchema = z.object({ product_id: z.string(), quantity: z.number() });
export type ProductLine = z.infer<typeof productLineSchema>;

const MAX_QUANTITY = 10_000;

/** Lista de peças com quantidade: composição do serviço e peças avulsas do orçamento. */
@Component({
  selector: 'app-product-lines',
  imports: [RecordForm],
  template: `
    <ul class="line-list">
      @for (line of lines(); track line.product_id) {
        <li>
          <span>{{ line.quantity }} x {{ nameOf(line.product_id) }}</span>
          <button class="btn btn-danger compact-button" type="button" (click)="remove(line)">
            Remover
          </button>
        </li>
      } @empty {
        <li class="note">Nenhuma peça.</li>
      }
    </ul>
    <app-record-form
      submitLabel="Adicionar peça"
      [fields]="fields()"
      [schema]="schema"
      [value]="lines()"
      (saved)="add($event)"
    />
  `,
})
export class ProductLines {
  readonly products = input.required<readonly Product[]>();
  readonly lines = input.required<readonly ProductLine[]>();
  readonly linesChange = output<readonly ProductLine[]>();

  protected readonly schema = z.object({
    product_id: requiredText('Selecione a peça.'),
    quantity: wholeNumber('Quantidade inválida.', 1, MAX_QUANTITY),
  });
  protected readonly fields = computed<readonly Field[]>(() => [
    {
      name: 'product_id',
      label: 'Peça',
      options: this.products().map(({ id, name }) => ({ value: id, label: name })),
    },
    { name: 'quantity', label: 'Quantidade', type: 'number', size: 'small' },
  ]);

  protected nameOf(id: string): string {
    return this.products().find((product) => product.id === id)?.name ?? id;
  }

  /** Repetir a peça troca a quantidade. */
  protected add(line: ProductLine): void {
    this.linesChange.emit([...this.without(line), line]);
  }

  protected remove(line: ProductLine): void {
    this.linesChange.emit(this.without(line));
  }

  private without(line: ProductLine): readonly ProductLine[] {
    return this.lines().filter(({ product_id }) => product_id !== line.product_id);
  }
}
