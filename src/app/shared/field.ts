import { FormControl, FormGroup } from '@angular/forms';

export interface Option {
  readonly value: string | number;
  readonly label: string;
}

export interface Field {
  readonly name: string;
  readonly label: string;
  readonly type?: 'text' | 'email' | 'number' | 'password';
  readonly size?: 'small' | 'medium' | 'big';
  readonly placeholder?: string;
  readonly autocomplete?: string;
  /** Com opções, o campo vira uma lista de escolha. */
  readonly options?: readonly Option[];
}

/** Os campos guardam texto; o schema Zod do formulário converte e valida. */
export type TextForm = FormGroup<Record<string, FormControl<string>>>;

export function textForm(names: readonly string[], values: object): TextForm {
  const initial = new Map<string, unknown>(Object.entries(values));
  return new FormGroup(
    Object.fromEntries(
      names.map((name) => [
        name,
        new FormControl(String(initial.get(name) ?? ''), { nonNullable: true }),
      ]),
    ),
  );
}

export function toOptions(values: readonly string[]): readonly Option[] {
  return values.map((value) => ({ value, label: value }));
}
