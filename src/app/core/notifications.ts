import { Injectable, signal } from '@angular/core';

export type NotificationLevel = 'error' | 'success';

export interface AppNotification {
  readonly id: number;
  readonly level: NotificationLevel;
  readonly message: string;
}

const DISMISS_AFTER_MS: Readonly<Record<NotificationLevel, number>> = {
  error: 10_000,
  success: 4_000,
};

@Injectable({ providedIn: 'root' })
export class Notifications {
  private readonly state = signal<readonly AppNotification[]>([]);
  private nextId = 1;

  readonly items = this.state.asReadonly();

  error(message: string): void {
    this.push('error', message);
  }

  success(message: string): void {
    this.push('success', message);
  }

  dismiss(id: number): void {
    this.state.update((items) => items.filter((item) => item.id !== id));
  }

  /** Chamadas em paralelo costumam falhar com a mesma mensagem: mostra uma vez. */
  private push(level: NotificationLevel, message: string): void {
    if (this.state().some((item) => item.level === level && item.message === message)) return;
    const id = this.nextId;
    this.nextId += 1;
    this.state.update((items) => [...items, { id, level, message }]);
    setTimeout(() => this.dismiss(id), DISMISS_AFTER_MS[level]);
  }
}
