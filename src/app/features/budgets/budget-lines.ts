import { Component, input } from '@angular/core';

import { BrlPipe } from '../../shared/format';
import { Budget } from './budgets';

@Component({
  selector: 'app-budget-lines',
  imports: [BrlPipe],
  template: `
    <ul class="rows">
      @for (line of budget().lines; track line.kind + line.item_id) {
        <li class="split">
          <span>{{ line.quantity }} {{ line.name }}</span>
          <span>{{ line.total | brl }}</span>
        </li>
      }
    </ul>
    <p class="split total">
      <span>Total</span>
      <strong>{{ budget().total | brl }}</strong>
    </p>
  `,
})
export class BudgetLines {
  readonly budget = input.required<Budget>();
}
