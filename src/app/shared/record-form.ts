import { Component, computed, input, linkedSignal, output, untracked } from '@angular/core';
import { ReactiveFormsModule } from '@angular/forms';
import * as z from 'zod';

import { Field, textForm } from './field';

let nextFormId = 1;

/** Formulário montado pela lista de campos e validado pelo schema. */
@Component({
  selector: 'app-record-form',
  imports: [ReactiveFormsModule],
  template: `
    <form [formGroup]="form()" (ngSubmit)="submit()" novalidate>
      <div class="fields">
        @for (field of fields(); track field.name) {
          <div>
            <label class="field-label" [attr.for]="idOf(field)">{{ field.label }}</label>
            @if (field.options; as options) {
              <select class="control" [id]="idOf(field)" [formControlName]="field.name">
                <option value="">Selecione</option>
                @for (option of options; track option.value) {
                  <option [value]="option.value">{{ option.label }}</option>
                }
              </select>
            } @else {
              <input
                class="control"
                [id]="idOf(field)"
                [type]="field.type ?? 'text'"
                [formControlName]="field.name"
                [placeholder]="field.placeholder ?? ''"
                [attr.autocomplete]="field.autocomplete ?? 'off'"
                [attr.inputmode]="field.inputmode"
                step="any"
              />
            }
          </div>
        }
      </div>
      @if (error()) {
        <p class="form-error" role="alert">{{ error() }}</p>
      }
      <div class="actions form-end">
        <button
          class="btn"
          type="submit"
          [class.btn--outline]="isSecondary()"
          [disabled]="isBusy()"
        >
          {{ submitLabel() }}
        </button>
        <ng-content />
      </div>
    </form>
  `,
})
export class RecordForm<T> {
  readonly fields = input.required<readonly Field[]>();
  readonly schema = input.required<z.ZodType<T>>();
  readonly value = input<object>({});
  readonly submitLabel = input('Salvar');
  readonly isSecondary = input(false);
  readonly isBusy = input(false);
  readonly saved = output<T>();

  private readonly formId = `form-${nextFormId++}`;
  // Texto, e não a lista: trocar as opções de um campo não pode apagar o que já foi digitado.
  private readonly names = computed(() =>
    this.fields()
      .map((field) => field.name)
      .join(' '),
  );

  protected readonly form = computed(() => {
    this.names();
    return textForm(untracked(this.fields), this.value());
  });
  protected readonly error = linkedSignal({ source: this.form, computation: () => '' });

  protected idOf(field: Field): string {
    return `${this.formId}-${field.name}`;
  }

  protected submit(): void {
    const result = this.schema().safeParse(this.form().getRawValue());
    if (!result.success) {
      this.error.set(result.error.issues.map((issue) => issue.message).join(' '));
      return;
    }
    this.error.set('');
    this.saved.emit(result.data);
  }
}
