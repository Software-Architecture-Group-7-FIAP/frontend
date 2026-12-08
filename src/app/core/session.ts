import { Injectable, inject, signal } from '@angular/core';
import { Observable, map, tap } from 'rxjs';
import * as z from 'zod';

import { Api } from './api';

const STORAGE_KEY = 'auto-shop.session';

const sessionSchema = z.object({ token: z.string().min(1), username: z.string().min(1) });
const tokenSchema = z.object({ access_token: z.string().min(1) });

export const credentialsSchema = z.object({
  username: z.string().trim().min(1, 'Informe o usuário.'),
  password: z.string().min(1, 'Informe a senha.'),
});

export type Credentials = z.infer<typeof credentialsSchema>;
type SessionData = z.infer<typeof sessionSchema>;

function restore(): SessionData | undefined {
  try {
    const stored: unknown = JSON.parse(sessionStorage.getItem(STORAGE_KEY) ?? 'null');
    return sessionSchema.safeParse(stored).data;
  } catch {
    return undefined;
  }
}

/** Sessão do funcionário. Fica só nesta aba e some quando ela fecha. */
@Injectable({ providedIn: 'root' })
export class Session {
  private readonly api = inject(Api);
  private readonly state = signal(restore());

  readonly current = this.state.asReadonly();

  login({ username, password }: Credentials): Observable<void> {
    return this.api
      .send('POST', '/os-service/auth/login', tokenSchema, { username, password })
      .pipe(
        tap(({ access_token: token }) => this.start({ token, username })),
        map(() => undefined),
      );
  }

  end(): void {
    sessionStorage.removeItem(STORAGE_KEY);
    this.state.set(undefined);
  }

  private start(session: SessionData): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(session));
    this.state.set(session);
  }
}
