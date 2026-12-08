import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { NgComponentOutlet } from '@angular/common';
import { Component, Type, input } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { render } from '@testing-library/angular';
import userEvent, { UserEvent } from '@testing-library/user-event';

import { authInterceptor } from './core/auth';
import { NotificationList } from './shared/notification-list';

@Component({ selector: 'app-blank', template: '' })
export class Blank {}

export const testProviders = [
  provideRouter([
    { path: '', pathMatch: 'full', component: Blank },
    { path: '**', component: Blank },
  ]),
  provideHttpClient(withInterceptors([authInterceptor])),
  provideHttpClientTesting(),
];

export interface Screen {
  readonly http: HttpTestingController;
  readonly user: UserEvent;
  /** Responde a chamada pendente e espera a tela atualizar. Devolve o corpo enviado. */
  readonly reply: (
    method: string,
    path: string,
    body: unknown,
    status?: number,
  ) => Promise<unknown>;
}

@Component({
  selector: 'app-test-host',
  imports: [NgComponentOutlet, NotificationList],
  template: `
    <ng-container *ngComponentOutlet="page(); inputs: pageInputs()" />
    <app-notification-list />
  `,
})
class TestHost {
  readonly page = input.required<Type<unknown>>();
  readonly pageInputs = input<Record<string, unknown>>({});
}

/** Abre uma tela com a API falsa e a área de avisos. */
export async function open(
  page: Type<unknown>,
  pageInputs: Record<string, unknown> = {},
): Promise<Screen> {
  const { fixture } = await render(TestHost, {
    providers: testProviders,
    inputs: { page, pageInputs },
  });
  const http = TestBed.inject(HttpTestingController);
  return {
    http,
    user: userEvent.setup(),
    reply: async (method, path, body, status = 200) => {
      const call = http.expectOne(({ method: m, url }) => m === method && url === path);
      call.flush(body as object, { status, statusText: String(status) });
      await fixture.whenStable();
      return call.request.body;
    },
  };
}
