import { HttpErrorResponse } from '@angular/common/http';
import * as z from 'zod';

const FALLBACK = 'Não foi possível concluir a operação.';
const PLATFORM_OFF = 'Sistema desligado ou iniciando. Tente de novo em alguns minutos.';

const MESSAGE_BY_STATUS: Readonly<Record<number, string>> = {
  0: 'Sem conexão com o servidor. Verifique a internet e tente de novo.',
  401: 'Sessão expirada. Entre novamente.',
  429: 'Muitas requisições em pouco tempo. Aguarde alguns segundos.',
  502: PLATFORM_OFF,
  503: PLATFORM_OFF,
  504: PLATFORM_OFF,
};

const domainError = z.object({ detail: z.string().min(1) });
const validationError = z.object({
  detail: z
    .array(z.object({ msg: z.string(), loc: z.array(z.union([z.string(), z.number()])) }))
    .min(1),
});

function apiDetail(body: unknown): string | undefined {
  const domain = domainError.safeParse(body);
  if (domain.success) return domain.data.detail;
  const validation = validationError.safeParse(body);
  if (!validation.success) return undefined;
  return validation.data.detail
    .map(({ loc, msg }) => `${loc.at(-1) ?? 'dados'}: ${msg}`)
    .join('; ');
}

export function errorMessage(error: unknown): string {
  if (error instanceof z.ZodError) return 'O servidor respondeu em um formato inesperado.';
  if (!(error instanceof HttpErrorResponse)) return FALLBACK;
  return apiDetail(error.error) ?? MESSAGE_BY_STATUS[error.status] ?? FALLBACK;
}
