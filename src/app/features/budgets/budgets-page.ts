import { DatePipe } from '@angular/common';
import { Component, computed, inject } from '@angular/core';

import { Action } from '../../core/action';
import { Page } from '../../shared/page';
import { RecordList } from '../../shared/record-list';
import { Records } from '../../shared/records';
import { Budget, BudgetsApi } from './budgets';

/** Só consulta: o orçamento nasce e muda pela OS. */
@Component({
  selector: 'app-budgets-page',
  imports: [DatePipe, Page, RecordList],
  providers: [Action, Records],
  template: `
    <app-page heading="Orçamentos">
      <app-record-list
        appList
        [headers]="['OS', 'Cliente', 'Situação', 'Total (R$)']"
        [rows]="rows()"
        [selected]="records.selected()?.id"
        [isLoading]="records.action.isBusy()"
        (picked)="records.open($event)"
      />
      @if (records.selected(); as budget) {
        <h2 class="detail-title-text">Orçamento da OS #{{ budget.service_order_id }}</h2>
        <dl class="summary">
          <dt>Situação</dt>
          <dd>{{ budget.status }}</dd>
          <dt>Criado em</dt>
          <dd>{{ budget.created_at | date: 'dd/MM/yyyy HH:mm' }}</dd>
          <dt>Pagamento</dt>
          <dd>{{ budget.payment_id ?? 'Nenhum' }}</dd>
          <dt>Total</dt>
          <dd>R$ {{ budget.total }}</dd>
        </dl>
        <ul class="line-list">
          @for (line of budget.lines; track line.item_id) {
            <li>
              <span>{{ line.quantity }} x {{ line.name }}</span>
              <span>R$ {{ line.total }}</span>
            </li>
          }
        </ul>
      } @else {
        <p class="model-detail-message">Nenhum orçamento selecionado.</p>
      }
    </app-page>
  `,
})
export class BudgetsPage {
  protected readonly records = inject<Records<Budget>>(Records);
  protected readonly rows = computed(() =>
    this.records.items().map((budget) => ({
      id: budget.id,
      cells: [budget.service_order_id, budget.customer_name, budget.status, budget.total],
    })),
  );

  constructor() {
    this.records.load(inject(BudgetsApi).list());
  }
}
