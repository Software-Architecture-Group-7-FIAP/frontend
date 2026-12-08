import { DestroyRef, Injectable, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Observable, finalize } from 'rxjs';

import { errorMessage } from './error-message';
import { Notifications } from './notifications';

/** Executa uma chamada da tela: controla o "ocupado" e avisa a falha. Um por componente. */
@Injectable()
export class Action {
  private readonly destroyRef = inject(DestroyRef);
  private readonly notifications = inject(Notifications);
  private readonly pending = signal(false);

  readonly isBusy = this.pending.asReadonly();

  run<T>(source: Observable<T>, onSuccess: (value: T) => void): void {
    this.pending.set(true);
    source
      .pipe(
        takeUntilDestroyed(this.destroyRef),
        finalize(() => this.pending.set(false)),
      )
      .subscribe({
        next: onSuccess,
        error: (error: unknown) => this.notifications.error(errorMessage(error)),
      });
  }
}
