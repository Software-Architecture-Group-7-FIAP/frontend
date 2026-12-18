import { Pipe, PipeTransform } from '@angular/core';

const MINUTE_MS = 60_000;
const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1_440;
const CENTS = 100;

const CURRENCY = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });

export function brl(value: string | number): string {
  return CURRENCY.format(Number(value));
}

@Pipe({ name: 'brl' })
export class BrlPipe implements PipeTransform {
  readonly transform = brl;
}

/** Soma em centavos: preços em ponto flutuante acumulariam erro. */
export function sumPrices(lines: readonly { price: string; quantity: number }[]): number {
  const cents = lines.reduce(
    (sum, { price, quantity }) => sum + Math.round(Number(price) * CENTS) * quantity,
    0,
  );
  return cents / CENTS;
}

/** Espaço que não quebra: "há 3" e "h" não podem cair em linhas diferentes. */
function ago(count: number, unit: string): string {
  return ['há', count, unit].join(' ');
}

export function timeSince(iso: string | null, now = Date.now()): string {
  if (!iso) return 'agora';
  const minutes = Math.floor((now - Date.parse(iso)) / MINUTE_MS);
  if (minutes < 1) return 'agora';
  if (minutes < MINUTES_PER_HOUR) return ago(minutes, 'min');
  if (minutes < MINUTES_PER_DAY) return ago(Math.floor(minutes / MINUTES_PER_HOUR), 'h');
  const days = Math.floor(minutes / MINUTES_PER_DAY);
  return ago(days, days === 1 ? 'dia' : 'dias');
}

export function firstName(name: string): string {
  return name.trim().split(' ')[0] ?? name;
}

/** Compara sem acento, caixa ou pontuação: "joão" acha "João" e "abc-1d" acha "ABC1D23". */
export function matches(search: string, ...values: readonly string[]): boolean {
  const term = normalize(search);
  return values.some((value) => normalize(value).includes(term));
}

function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[^a-z0-9]/gi, '')
    .toLowerCase();
}
