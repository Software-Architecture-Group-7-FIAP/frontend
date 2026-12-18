import { Component, input } from '@angular/core';

import { Plate } from './plate';
import { STAGES } from './stages';

/** Faixa da OS: a placa fica sobre a etapa atual. */
@Component({
  selector: 'app-lane',
  imports: [Plate],
  template: `
    <div class="table-scroll">
      <ol aria-label="Andamento da OS">
        @for (name of stages; track name) {
          <li
            [class.done]="$index < stage()"
            [class.current]="$index === stage()"
            [attr.aria-current]="$index === stage() ? 'step' : null"
          >
            @if ($index === stage()) {
              <app-plate [code]="plate()" [size]="124" />
            }
            <span class="bar"></span>
            <span class="name">{{ name }}</span>
          </li>
        }
      </ol>
    </div>
  `,
  styles: `
    ol {
      display: grid;
      grid-template-columns: repeat(7, minmax(0, 1fr));
      gap: 4px;
      min-width: 900px;
      padding-top: 4px;
    }
    li {
      display: flex;
      flex-direction: column;
      justify-content: flex-end;
      min-height: 100px;
    }
    .bar {
      height: 10px;
      margin: 8px 0;
      background: var(--future);
    }
    .name {
      color: var(--muted);
      font-size: 15px;
    }
    .done .bar {
      background: var(--green);
    }
    .current .bar {
      background: var(--yellow);
    }
    .done .name,
    .current .name {
      color: var(--ink);
    }
    .current .name {
      font-weight: 700;
    }
    /* No celular as 7 etapas cabem na largura; só a atual mostra placa e nome, à esquerda. */
    @media (max-width: 799px) {
      ol {
        position: relative;
        min-width: 0;
        padding: 52px 0 28px;
      }
      li {
        min-height: 0;
      }
      .bar {
        margin: 0;
      }
      app-plate,
      .name {
        position: absolute;
        left: 0;
      }
      app-plate {
        top: 0;
      }
      .name {
        bottom: 0;
        opacity: 0;
      }
      .current .name {
        opacity: 1;
      }
    }
  `,
})
export class Lane {
  readonly plate = input.required<string>();
  readonly stage = input.required<number>();

  protected readonly stages = STAGES;
}
