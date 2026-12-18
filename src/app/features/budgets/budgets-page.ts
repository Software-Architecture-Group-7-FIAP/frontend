import { DatePipe } from '@angular/common';
import { Component, computed, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Action } from '../../core/action';
import { PageLoad } from '../../core/page-load';
import { BrlPipe } from '../../shared/format';
import { PageState } from '../../shared/page-state';
import { Records } from '../../shared/records';
import { BudgetLines } from './budget-lines';
import { BUDGET_STATUSES, Budget, BudgetsApi } from './budgets';

const UNDONE: readonly Budget['status'][] = [
  'Recusado',
  'Pagamento recusado',
  'Cancelado',
  'Reembolsado',
];

/** Só consulta: o orçamento nasce e muda pela OS. */
@Component({
  selector: 'app-budgets-page',
  imports: [BrlPipe, BudgetLines, DatePipe, PageState, RouterLink],
  providers: [Action, PageLoad, Records],
  template: `
    @if (records.page.data()) {
      <div class="top">
        <h1>Orçamentos</h1>
        <select
          class="control control--search"
          aria-label="Situação"
          (change)="status.set(box.value)"
          #box
        >
          <option value="">Todas as situações</option>
          @for (option of statuses; track option) {
            <option>{{ option }}</option>
          }
        </select>
      </div>
      <div class="columns">
        <div class="panel col-main table-scroll">
          <table>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Situação</th>
                <th>Criado</th>
                <th class="num">Total</th>
              </tr>
            </thead>
            <tbody>
              @for (budget of shown(); track budget.id) {
                <tr [class.selected]="budget === records.selected()">
                  <td>
                    <button
                      class="row-btn"
                      type="button"
                      [attr.aria-pressed]="budget === records.selected()"
                      (click)="records.open(budget.id)"
                    >
                      {{ budget.customer_name }}
                    </button>
                    <div class="muted small">OS {{ budget.service_order_id }}</div>
                  </td>
                  <td [class.danger]="isUndone(budget)">{{ budget.status }}</td>
                  <td class="muted">{{ budget.created_at | date: 'dd/MM HH:mm' }}</td>
                  <td class="num">{{ budget.total | brl }}</td>
                </tr>
              } @empty {
                <tr>
                  <td class="muted" colspan="4">Nenhum orçamento nesta situação.</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
        <aside class="col-side">
          @if (records.selected(); as budget) {
            <h2>{{ budget.customer_name }}</h2>
            <p class="muted">{{ budget.status }}, OS {{ budget.service_order_id }}</p>
            <app-budget-lines [budget]="budget" />
            @if (budget.payment_id; as payment) {
              <p class="muted small">Pagamento {{ payment }} no Mercado Pago</p>
            }
            <a class="btn btn--outline" [routerLink]="['/ordens', budget.service_order_id]"
              >Abrir a OS</a
            >
          } @else {
            <p class="muted">Escolha um orçamento para ver os itens.</p>
          }
        </aside>
      </div>
    } @else {
      <app-page-state [load]="records.page" />
    }
  `,
  styles: `
    table {
      min-width: 520px;
    }
    aside {
      padding-top: 24px;
    }
    aside .muted {
      margin: 2px 0 16px;
    }
  `,
})
export class BudgetsPage {
  protected readonly records = inject<Records<Budget>>(Records);
  protected readonly status = signal('');
  protected readonly statuses = BUDGET_STATUSES;
  protected readonly shown = computed(() =>
    this.records.items().filter(({ status }) => !this.status() || status === this.status()),
  );

  constructor() {
    this.records.page.start(inject(BudgetsApi).list());
  }

  protected isUndone({ status }: Budget): boolean {
    return UNDONE.includes(status);
  }
}
