import { DatePipe } from '@angular/common';
import { Component, inject, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { switchMap } from 'rxjs';

import { Action } from '../../core/action';
import { Execution, NEXT_STEP, NextStep, WorkshopApi } from './workshop';

@Component({
  selector: 'app-workshop-page',
  imports: [DatePipe, RouterLink],
  providers: [Action],
  template: `
    <header class="navigation-block head-nav">
      <div class="head-nav-left">
        <a class="head-nav-icon" routerLink="/menu" aria-label="Voltar ao menu">&larr;</a>
        <h1 class="head-nav-title">Fila da oficina</h1>
      </div>
      <button class="btn btn-secondary" type="button" [disabled]="action.isBusy()" (click)="load()">
        Atualizar
      </button>
    </header>
    <main class="queue">
      <p class="note">Por prioridade e ordem de chegada.</p>
      <ul class="line-list">
        @for (execution of queue(); track execution.service_order_id) {
          <li>
            <span>
              OS #{{ execution.service_order_id }}
              <span class="badge">{{ execution.status }}</span>
              <span class="badge">{{ execution.priority }}</span>
              <span class="note">desde {{ execution.queued_at | date: 'dd/MM HH:mm' }}</span>
            </span>
            @if (nextStep[execution.status]; as step) {
              <button
                class="btn btn-primary"
                type="button"
                [disabled]="action.isBusy()"
                [attr.aria-label]="step.label + ' da OS ' + execution.service_order_id"
                (click)="advance(execution, step)"
              >
                {{ step.label }}
              </button>
            }
          </li>
        } @empty {
          <li class="note">{{ action.isBusy() ? 'Carregando...' : 'Nenhuma OS na fila.' }}</li>
        }
      </ul>
    </main>
  `,
})
export class WorkshopPage {
  private readonly api = inject(WorkshopApi);

  protected readonly action = inject(Action);
  protected readonly queue = signal<readonly Execution[]>([]);
  protected readonly nextStep = NEXT_STEP;

  constructor() {
    this.load();
  }

  protected load(): void {
    this.action.run(this.api.queue(), (queue) => this.queue.set(queue));
  }

  protected advance({ service_order_id: id }: Execution, step: NextStep): void {
    const updated = this.api.advance(id, step).pipe(switchMap(() => this.api.queue()));
    this.action.run(updated, (queue) => this.queue.set(queue));
  }
}
