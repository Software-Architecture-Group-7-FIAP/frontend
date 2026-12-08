import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import * as z from 'zod';

// A CSP proíbe gerar código em tempo de execução, que o Zod usa como otimização. Fica aqui porque
// precisa rodar antes do primeiro schema.
z.config({ jitless: true });

export type QueryParams = Record<string, string | number | boolean>;

interface RequestOptions {
  readonly params?: QueryParams;
  readonly headers?: HttpHeaders;
}

/** Chamadas HTTP com a resposta validada: o resto do app só vê dados no formato esperado. */
@Injectable({ providedIn: 'root' })
export class Api {
  private readonly http = inject(HttpClient);

  get<T>(url: string, schema: z.ZodType<T>, options: RequestOptions = {}): Observable<T> {
    return this.http.get<unknown>(url, options).pipe(map((body) => schema.parse(body)));
  }

  send<T>(
    method: 'POST' | 'PUT' | 'PATCH',
    url: string,
    schema: z.ZodType<T>,
    body: unknown = {},
  ): Observable<T> {
    return this.http
      .request<unknown>(method, url, { body })
      .pipe(map((response) => schema.parse(response)));
  }
}
