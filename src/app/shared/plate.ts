import { Component, computed, input } from '@angular/core';

/** Placa Mercosul: identifica o carro em todas as telas. "OFICINA" é a marca. */
@Component({
  selector: 'app-plate',
  template: `
    <span class="plate" [style.--w]="width()">
      <span class="band" aria-hidden="true"></span>
      <span class="code">{{ code() }}</span>
    </span>
  `,
  styles: `
    :host {
      display: inline-flex;
      flex-shrink: 0;
      max-width: 100%;
    }
    .plate {
      display: flex;
      flex-direction: column;
      width: var(--w);
      height: calc(var(--w) * 0.35);
      overflow: hidden;
      border: max(1.5px, calc(var(--w) / 80)) solid var(--ink);
      border-radius: calc(var(--w) / 24);
      background: var(--surface);
      color: var(--ink);
    }
    .band {
      flex-shrink: 0;
      height: 20%;
      background: var(--blue);
    }
    .code {
      display: flex;
      flex: 1;
      padding-bottom: calc(var(--w) * 0.018);
      align-items: center;
      justify-content: center;
      font:
        700 calc(var(--w) * 0.225) / 1 'Barlow Condensed',
        sans-serif;
      letter-spacing: 0.04em;
      white-space: nowrap;
    }
  `,
})
export class Plate {
  readonly code = input.required<string>();
  readonly size = input<number | string>(104);

  protected readonly width = computed(() => {
    const size = this.size();
    return typeof size === 'number' ? `${size}px` : size;
  });
}
