import { HttpErrorResponse } from '@angular/common/http';
import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { EMPTY, Observable, Subscription, filter, fromEvent } from 'rxjs';

import { errorMessage } from './error-message';
import { Notifications } from './notifications';

const OFF_STATUSES = [502, 503, 504];

export interface LoadFailure {
  readonly isOff: boolean;
  readonly message: string;
}

/** Dados que a tela precisa para abrir. Um por tela. */
@Injectable()
export class PageLoad<T> {
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(Notifications);
  private source: Observable<T> = EMPTY;
  private request = Subscription.EMPTY;

  readonly data = signal<T | undefined>(undefined);
  readonly failure = signal<LoadFailure | undefined>(undefined);

  start(source: Observable<T>): void {
    this.source = source;
    this.reload();
  }

  /** Para telas que ficam abertas o dia todo: atualiza quando a aba volta a aparecer. */
  refreshOnReturn(): void {
    fromEvent(document, 'visibilitychange')
      .pipe(
        filter(() => !document.hidden),
        takeUntilDestroyed(this.destroyRef),
      )
      .subscribe(() => this.reload());
  }

  /** Com dados na tela, a falha vira aviso e os dados continuam. */
  reload(): void {
    this.request.unsubscribe();
    this.failure.set(undefined);
    this.request = this.source.pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (data) => this.data.set(data),
      error: (error: unknown) => this.fail(error),
    });
  }

  private fail(error: unknown): void {
    const message = errorMessage(error);
    if (this.data() !== undefined) return this.notifications.error(message);
    const isOff = error instanceof HttpErrorResponse && OFF_STATUSES.includes(error.status);
    this.failure.set({ isOff, message });
  }
}
