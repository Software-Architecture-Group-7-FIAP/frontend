import { Component, computed, input, output, signal } from '@angular/core';
import * as z from 'zod';

import { Field } from '../../shared/field';
import { requiredText, wholeNumber } from '../../shared/inputs';
import { RecordForm } from '../../shared/record-form';
import { Product } from '../products/products';

export const productLineSchema = z.object({ product_id: z.string(), quantity: z.number() });
export type ProductLine = z.infer<typeof productLineSchema>;

const MAX_QUANTITY = 10_000;
const EMPTY = { quantity: 1 };

/** Escolhe uma peça e a quantidade: no orçamento e na composição do serviço. */
@Component({
  selector: 'app-part-picker',
  imports: [RecordForm],
  template: `
    <app-record-form
      submitLabel="Adicionar peça"
      [fields]="fields()"
      [schema]="schema"
      [value]="value()"
      [isSecondary]="true"
      [isBusy]="isBusy()"
      (saved)="pick($event)"
    />
  `,
  styles: `
    :host {
      --field-min: 140px;
    }
  `,
})
export class PartPicker {
  readonly products = input.required<readonly Product[]>();
  readonly isBusy = input(false);
  readonly picked = output<ProductLine>();

  protected readonly value = signal(EMPTY);
  protected readonly schema = z.object({
    product_id: requiredText('Selecione a peça.'),
    quantity: wholeNumber('Quantidade inválida.', 1, MAX_QUANTITY),
  });
  protected readonly fields = computed<readonly Field[]>(() => [
    {
      name: 'product_id',
      label: 'Peça',
      options: this.products().map(({ id, name, available_quantity: free }) => ({
        value: id,
        label: `${name} (${free} em estoque)`,
      })),
    },
    { name: 'quantity', label: 'Quantidade', type: 'number' },
  ]);

  protected pick(line: ProductLine): void {
    this.picked.emit(line);
    this.value.set({ ...EMPTY });
  }
}
