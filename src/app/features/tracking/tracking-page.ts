import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';

import { Action } from '../../core/action';
import { Field } from '../../shared/field';
import { RecordForm } from '../../shared/record-form';
import { CustomerOrder, TrackingApi, cpfSchema } from './tracking';

@Component({
  selector: 'app-tracking-page',
  imports: [DatePipe, RecordForm, RouterLink],
  providers: [Action],
  template: `
    <main class="card-page">
      <div class="card">
        <h1>Acompanhar ordem de serviço</h1>
        <p>Informe seu CPF para ver o andamento.</p>
        <app-record-form
          [fields]="fields"
          [schema]="schema"
          [submitLabel]="action.isBusy() ? 'Consultando...' : 'Consultar'"
          [isBusy]="action.isBusy()"
          (saved)="search($event.cpf)"
        />
        @if (orders(); as orders) {
          <ul class="line-list" aria-live="polite">
            @for (order of orders; track order.id) {
              <li>
                <span>
                  OS #{{ order.id }} <span class="badge">{{ order.status }}</span>
                </span>
                <span class="note">aberta em {{ order.created_at | date: 'dd/MM/yyyy' }}</span>
              </li>
            } @empty {
              <li class="note">Nenhuma ordem de serviço encontrada.</li>
            }
          </ul>
        }
        <a class="card-link" routerLink="/login">Acesso da oficina</a>
      </div>
    </main>
  `,
})
export class TrackingPage {
  private readonly api = inject(TrackingApi);

  protected readonly action = inject(Action);
  protected readonly orders = signal<readonly CustomerOrder[] | undefined>(undefined);
  protected readonly schema = cpfSchema;
  protected readonly fields: readonly Field[] = [{ name: 'cpf', label: 'CPF', size: 'medium' }];

  protected search(cpf: string): void {
    this.orders.set(undefined);
    this.action.run(this.api.orders(cpf), (orders) => this.orders.set(orders));
  }
}
