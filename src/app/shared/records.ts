import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable } from 'rxjs';

import { Action } from '../core/action';
import { Notifications } from '../core/notifications';

interface Identified {
  readonly id: string | number;
}

/** Estado das telas de cadastro: lista, registro aberto e modo de criação. Um por tela. */
@Injectable()
export class Records<T extends Identified> {
  private readonly notifications = inject(Notifications);
  private readonly selection = signal<string | number | undefined>(undefined);
  private readonly creating = signal(false);

  readonly action = inject(Action);
  readonly items = signal<readonly T[]>([]);
  readonly isCreating = this.creating.asReadonly();
  readonly selected = computed(() => this.items().find(({ id }) => id === this.selection()));

  load(source: Observable<readonly T[]>): void {
    this.action.run(source, (items) => this.items.set(items));
  }

  open(id: string | number): void {
    this.creating.set(false);
    this.selection.set(id);
  }

  startCreating(): void {
    this.selection.set(undefined);
    this.creating.set(true);
  }

  /** Grava e deixa o registro aberto, já com o que a API devolveu. */
  save(source: Observable<T>, message: string): void {
    this.action.run(source, (saved) => {
      const isKnown = this.items().some(({ id }) => id === saved.id);
      this.items.update((items) =>
        isKnown ? items.map((item) => (item.id === saved.id ? saved : item)) : [...items, saved],
      );
      this.open(saved.id);
      this.notifications.success(message);
    });
  }
}
