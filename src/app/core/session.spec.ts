import { HttpClient } from '@angular/common/http';
import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, UrlTree } from '@angular/router';

import { testProviders } from '../testing';
import { requireSession } from './auth';
import { Session } from './session';

const KEY = 'auto-shop.session';
const STORED = JSON.stringify({ token: 'abc', username: 'admin' });

function setup(stored?: string) {
  sessionStorage.clear();
  if (stored) sessionStorage.setItem(KEY, stored);
  TestBed.configureTestingModule({ providers: testProviders });
  return {
    session: TestBed.inject(Session),
    http: TestBed.inject(HttpClient),
    backend: TestBed.inject(HttpTestingController),
    router: TestBed.inject(Router),
  };
}

describe('Session', () => {
  it('should keep the session in the tab after login', () => {
    const { session, backend } = setup();
    session.login({ username: 'admin', password: 'x' }).subscribe();
    const call = backend.expectOne('/os-service/auth/login');
    expect(call.request.headers.has('Authorization')).toBe(false);
    call.flush({ access_token: 'abc', token_type: 'bearer' });

    expect(session.current()).toEqual({ token: 'abc', username: 'admin' });
    expect(sessionStorage.getItem(KEY)).toBe(STORED);
    expect(sessionStorage.getItem(KEY)).not.toContain('password');
  });

  it('should restore the stored session', () => {
    expect(setup(STORED).session.current()?.username).toBe('admin');
  });

  it.each(['{broken', '{"token":""}', '"text"'])(
    'should ignore invalid stored data %s',
    (stored) => {
      expect(setup(stored).session.current()).toBeUndefined();
    },
  );

  it('should clear everything when it ends', () => {
    const { session } = setup(STORED);
    session.end();
    expect(session.current()).toBeUndefined();
    expect(sessionStorage.getItem(KEY)).toBeNull();
  });
});

describe('requireSession', () => {
  const run = () => TestBed.runInInjectionContext(() => requireSession({} as never, {} as never));

  it('should allow a logged user', () => {
    setup(STORED);
    expect(run()).toBe(true);
  });

  it('should send a visitor to the login', () => {
    const { router } = setup();
    expect(router.serializeUrl(run() as UrlTree)).toBe('/login');
  });
});

describe('authInterceptor', () => {
  it.each(['os', 'billing', 'execution'])('should send the token to %s-service', (service) => {
    const { http, backend } = setup(STORED);
    http.get(`/${service}-service/x`).subscribe();
    const { request } = backend.expectOne(`/${service}-service/x`);
    expect(request.headers.get('Authorization')).toBe('Bearer abc');
  });

  it.each([
    '/auth/customer/token',
    'https://example.com/os-service/x',
    '//example.com/os-service/x',
  ])('should not send the token to %s', (url) => {
    const { http, backend } = setup(STORED);
    http.get(url).subscribe();
    expect(backend.expectOne(url).request.headers.has('Authorization')).toBe(false);
  });

  it('should not replace the customer token nor end the session on its 401', () => {
    const { http, backend, session } = setup(STORED);
    const headers = { Authorization: 'Bearer customer' };
    http.get('/os-service/customer/service-orders', { headers }).subscribe({ error: () => null });
    const call = backend.expectOne('/os-service/customer/service-orders');
    expect(call.request.headers.get('Authorization')).toBe('Bearer customer');
    call.flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(session.current()).toBeDefined();
  });

  it('should send no token without a session', () => {
    const { http, backend } = setup();
    http.get('/os-service/x').subscribe();
    expect(backend.expectOne('/os-service/x').request.headers.has('Authorization')).toBe(false);
  });

  it('should end the session and go to the login on 401', () => {
    const { http, backend, session, router } = setup(STORED);
    const navigate = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    http.get('/os-service/x').subscribe({ error: () => null });
    backend.expectOne('/os-service/x').flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(session.current()).toBeUndefined();
    expect(navigate).toHaveBeenCalledWith(['/login']);
  });

  it('should keep the session on other errors', () => {
    const { http, backend, session } = setup(STORED);
    http.get('/os-service/x').subscribe({ error: () => null });
    backend.expectOne('/os-service/x').flush({}, { status: 503, statusText: 'Unavailable' });
    expect(session.current()).toBeDefined();
  });
});
