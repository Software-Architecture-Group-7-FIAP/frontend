import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { catchError, throwError } from 'rxjs';

import { Session } from './session';

const UNAUTHORIZED = 401;
const ADMIN_APIS = /^\/(os|billing|execution)-service\//;
const LOGIN_URL = '/os-service/auth/login';

export const requireSession: CanActivateFn = () =>
  inject(Session).current() ? true : inject(Router).createUrlTree(['/login']);

/** Só as APIs da oficina recebem o token. O login e a área do cliente cuidam do próprio acesso. */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const isAdminCall =
    ADMIN_APIS.test(request.url) &&
    request.url !== LOGIN_URL &&
    !request.headers.has('Authorization');
  if (!isAdminCall) return next(request);

  const session = inject(Session);
  const router = inject(Router);
  const token = session.current()?.token;
  const authorized = token
    ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
    : request;

  return next(authorized).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === UNAUTHORIZED) {
        session.end();
        void router.navigate(['/login']);
      }
      return throwError(() => error);
    }),
  );
};
