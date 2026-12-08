import { Component, input, output } from '@angular/core';

import { Field } from '../../shared/field';
import { RecordForm } from '../../shared/record-form';
import {
  SAGA_LABELS,
  STOCK_LABELS,
  Saga,
  cancelSchema,
  isActive,
  isCancellable,
} from './service-orders';

@Component({
  selector: 'app-saga-panel',
  imports: [RecordForm],
  template: `
    <dl class="summary" aria-live="polite">
      <dt>Andamento</dt>
      <dd>{{ labels[saga().status] }}</dd>
      <dt>Total</dt>
      <dd>R$ {{ saga().total }}</dd>
      <dt>Pagamento</dt>
      <dd>{{ saga().paid ? 'Confirmado' : 'Não confirmado' }}</dd>
      <dt>Peças</dt>
      <dd>{{ stockLabels[saga().stock] }}</dd>
      @if (saga().failure_reason; as reason) {
        <dt>Motivo</dt>
        <dd>{{ reason }}</dd>
      }
    </dl>
    @if (isActive(saga()) && saga().approval_url; as url) {
      <div class="button-list">
        <a class="btn btn-primary" [href]="url" target="_blank" rel="noopener noreferrer"
          >Link do cliente: aprovar e pagar</a
        >
      </div>
    }
    @if (isCancellable(saga())) {
      <app-record-form
        submitLabel="Cancelar orçamento"
        [fields]="cancelFields"
        [schema]="cancelSchema"
        [isBusy]="isBusy()"
        (saved)="cancelled.emit($event)"
      />
    }
  `,
})
export class SagaPanel {
  readonly saga = input.required<Saga>();
  readonly isBusy = input(false);
  readonly cancelled = output<{ readonly reason: string }>();

  protected readonly labels = SAGA_LABELS;
  protected readonly stockLabels = STOCK_LABELS;
  protected readonly isActive = isActive;
  protected readonly isCancellable = isCancellable;
  protected readonly cancelSchema = cancelSchema;
  protected readonly cancelFields: readonly Field[] = [
    { name: 'reason', label: 'Motivo do cancelamento' },
  ];
}
