import { Component, DestroyRef, inject, input, signal } from '@angular/core';

import { PageLoad } from '../core/page-load';

const SLOW_AFTER_MS = 3_000;

/** O que aparece enquanto a tela não tem dados: carregando, banco acordando, desligado ou falha. */
@Component({
  selector: 'app-page-state',
  template: `
    @if (load().failure(); as failure) {
      <section class="stopped" role="alert">
        @if (failure.isOff) {
          <h1>A oficina está com o sistema desligado</h1>
          <p class="muted">
            O site continua no ar, mas as consultas e os cadastros só voltam quando a plataforma for
            ligada. Nenhum dado se perde.
          </p>
        } @else {
          <h1>Não deu para abrir esta tela</h1>
          <p class="muted">{{ failure.message }}</p>
        }
        <button class="btn" type="button" (click)="load().reload()">Tentar de novo</button>
      </section>
    } @else {
      <section class="panel" aria-busy="true">
        <p role="status">
          {{
            isSlow()
              ? 'O banco de dados estava em pausa. A primeira consulta leva até 30 segundos; as próximas são imediatas.'
              : 'Carregando'
          }}
        </p>
        @for (width of skeleton; track $index) {
          <div class="ghost" aria-hidden="true">
            <span class="ghost-plate"></span>
            <span class="ghost-text" [style.width.px]="width"></span>
          </div>
        }
      </section>
    }
  `,
  styles: `
    .stopped {
      padding: 12vh 0;
    }
    .stopped h1 {
      max-width: 14em;
      font-size: clamp(30px, 5vw, 44px);
    }
    .stopped p {
      max-width: 34em;
      margin: 14px 0 28px;
      font-size: 18px;
    }
    .panel {
      max-width: 560px;
    }
    .panel p {
      margin-bottom: 20px;
      font-size: 18px;
    }
    .ghost {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 14px 0;
      border-top: 1px solid var(--line);
    }
    .ghost-plate {
      width: 104px;
      height: 36px;
      border: 1.5px solid var(--line-floor);
      border-radius: 4px;
    }
    .ghost-text {
      height: 14px;
      background: var(--floor);
    }
  `,
})
export class PageState {
  readonly load = input.required<Pick<PageLoad<unknown>, 'failure' | 'reload'>>();

  protected readonly isSlow = signal(false);
  protected readonly skeleton = [180, 140, 200, 160];

  constructor() {
    const timer = setTimeout(() => this.isSlow.set(true), SLOW_AFTER_MS);
    inject(DestroyRef).onDestroy(() => clearTimeout(timer));
  }
}
