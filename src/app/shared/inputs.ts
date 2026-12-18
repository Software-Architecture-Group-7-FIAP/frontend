import * as z from 'zod';

/** Regras dos campos de formulário, com a mensagem mostrada na tela. */
export function requiredText(message: string): z.ZodString {
  return z.string().trim().min(1, message);
}

/** Vai como texto para a API, que calcula com decimal exato. */
export function decimalText(message: string) {
  return z
    .string()
    .trim()
    .transform((value) => value.replace(',', '.'))
    .pipe(z.string().regex(/^(?=.*[1-9])\d+(\.\d{1,2})?$/, message));
}

export function wholeNumber(message: string, min: number, max: number) {
  return z
    .string()
    .trim()
    .regex(/^\d+$/, message)
    .transform(Number)
    .pipe(z.number().min(min, message).max(max, message));
}

export const optionalText = z
  .string()
  .trim()
  .transform((value) => value || undefined);
