import { Component, input, output } from '@angular/core';

export interface Row {
  readonly id: string | number;
  readonly cells: readonly (string | number)[];
}

@Component({
  selector: 'app-record-list',
  template: `
    <div class="list-header">
      @for (header of headers(); track header) {
        <span class="cell">{{ header }}</span>
      }
    </div>
    @for (row of rows(); track row.id) {
      <button
        class="list-item"
        type="button"
        [class.selected]="row.id === selected()"
        [attr.aria-pressed]="row.id === selected()"
        (click)="picked.emit(row.id)"
      >
        @for (cell of row.cells; track $index) {
          <span class="cell">{{ cell }}</span>
        }
      </button>
    } @empty {
      <p class="empty-list-message">{{ isLoading() ? 'Carregando...' : 'Nenhum registro.' }}</p>
    }
  `,
})
export class RecordList {
  readonly headers = input.required<readonly string[]>();
  readonly rows = input.required<readonly Row[]>();
  readonly selected = input<string | number>();
  readonly isLoading = input(false);
  readonly picked = output<string | number>();
}
