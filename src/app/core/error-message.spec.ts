import { HttpErrorResponse } from '@angular/common/http';
import * as z from 'zod';

import { errorMessage } from './error-message';

const http = (status: number, error: unknown = null) => new HttpErrorResponse({ status, error });
const OFF = 'Sistema desligado ou iniciando. Tente de novo em alguns minutos.';

describe('errorMessage', () => {
  it.each([
    ['domain detail', http(409, { detail: 'Placa já cadastrada' }), 'Placa já cadastrada'],
    ['detail before status', http(502, { detail: 'Cotação falhou' }), 'Cotação falhou'],
    [
      'validation detail',
      http(422, {
        detail: [
          { msg: 'curto', loc: ['body', 'name'] },
          { msg: 'ruim', loc: [] },
        ],
      }),
      'name: curto; dados: ruim',
    ],
    ['platform off', http(503, { message: 'Service Unavailable' }), OFF],
    ['gateway timeout', http(504), OFF],
    ['no connection', http(0), 'Sem conexão com o servidor. Verifique a internet e tente de novo.'],
    ['unknown status', http(500), 'Não foi possível concluir a operação.'],
    ['unknown error', 'x', 'Não foi possível concluir a operação.'],
    ['bad response', new z.ZodError([]), 'O servidor respondeu em um formato inesperado.'],
  ])('should explain %s', (_, error, expected) => {
    expect(errorMessage(error)).toBe(expected);
  });
});
