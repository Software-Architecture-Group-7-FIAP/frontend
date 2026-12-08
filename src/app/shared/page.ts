import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';

/** Cabeçalho, lista à esquerda e detalhe à direita. */
@Component({
  selector: 'app-page',
  imports: [RouterLink],
  template: `
    <div class="wrapper">
      <header class="navigation-block head-nav">
        <div class="head-nav-left">
          <a class="head-nav-icon" routerLink="/menu" aria-label="Voltar ao menu">&larr;</a>
          <h1 class="head-nav-title">{{ heading() }}</h1>
        </div>
        @if (addLabel()) {
          <button class="btn btn-secondary" type="button" (click)="add.emit()">
            {{ addLabel() }}
          </button>
        }
      </header>
      <section class="model-list-block scrollbar"><ng-content select="[appList]" /></section>
      <section class="model-detail-block scrollbar"><ng-content /></section>
    </div>
  `,
})
export class Page {
  readonly heading = input.required<string>();
  readonly addLabel = input('');
  readonly add = output();
}
