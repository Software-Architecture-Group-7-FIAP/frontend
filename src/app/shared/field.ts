import { FormControl, FormGroup } from '@angular/forms';

export interface Option {
  readonly value: string | number;
  readonly label: string;
}

export interface Field {
  readonly name: string;
  readonly label: string;
  readonly type?: 'text' | 'email' | 'number' | 'password';
  readonly inputmode?: 'numeric' | 'decimal' | 'tel';
  readonly placeholder?: string;
  readonly autocomplete?: string;
  /** Com opções, o campo vira uma lista de escolha. */
  readonly options?: readonly Option[];
}

/** Os campos guardam texto; o schema Zod do formulário converte e valida. */
export type TextForm = FormGroup<Record<string, FormControl<string>>>;

/** A API manda decimal com ponto; a tela mostra e aceita vírgula. */
function toText(value: unknown, isDecimal: boolean): string {
  const text = String(value ?? '');
  return isDecimal ? text.replace('.', ',') : text;
}

export function textForm(fields: readonly Field[], values: object): TextForm {
  const initial = new Map<string, unknown>(Object.entries(values));
  return new FormGroup(
    Object.fromEntries(
      fields.map(({ name, inputmode }) => {
        const text = toText(initial.get(name), inputmode === 'decimal');
        return [name, new FormControl(text, { nonNullable: true })];
      }),
    ),
  );
}

export function toOptions(values: readonly string[]): readonly Option[] {
  return values.map((value) => ({ value, label: value }));
}
