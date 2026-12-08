import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { screen } from '@testing-library/angular';

import { Session } from '../core/session';
import { open } from '../testing';
import { LoginPage } from './login/login-page';
import { MenuPage } from './menu/menu-page';
import { TrackingPage } from './tracking/tracking-page';

const TOKEN_URL = '/auth/customer/token';
const ORDERS_URL = '/os-service/customer/service-orders';
const order = {
  id: 5,
  status: 'Em execução',
  created_at: null,
  started_at: null,
  finished_at: null,
};

beforeEach(() => sessionStorage.clear());

describe('LoginPage', () => {
  it('should go to the menu after login', async () => {
    const { user, reply } = await open(LoginPage);
    await user.type(screen.getByLabelText('Usuário'), 'admin');
    await user.type(screen.getByLabelText('Senha'), 'test-value');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    const sent = await reply('POST', '/os-service/auth/login', { access_token: 'abc' });
    expect(sent).toEqual({ username: 'admin', password: 'test-value' });
    expect(TestBed.inject(Router).url).toBe('/menu');
  });

  it('should show the refusal and stay', async () => {
    const { user, reply } = await open(LoginPage);
    await user.type(screen.getByLabelText('Usuário'), 'admin');
    await user.type(screen.getByLabelText('Senha'), 'wrong');
    await user.click(screen.getByRole('button', { name: 'Entrar' }));
    await reply('POST', '/os-service/auth/login', { detail: 'Credenciais inválidas' }, 401);
    expect(screen.getByRole('alert').textContent).toContain('Credenciais inválidas');
    expect(TestBed.inject(Session).current()).toBeUndefined();
  });
});

describe('MenuPage', () => {
  it('should end the session on logout', async () => {
    sessionStorage.setItem('auto-shop.session', '{"token":"abc","username":"admin"}');
    const { user } = await open(MenuPage);
    expect(screen.getByText(/Logado como admin/)).toBeTruthy();
    await user.click(screen.getByRole('button', { name: 'Sair' }));
    expect(TestBed.inject(Session).current()).toBeUndefined();
  });
});

describe('TrackingPage', () => {
  async function search() {
    const page = await open(TrackingPage);
    await page.user.type(screen.getByLabelText('CPF'), '529.982.247-25');
    await page.user.click(screen.getByRole('button', { name: 'Consultar' }));
    return page;
  }

  it('should list the orders with the customer token and store nothing', async () => {
    const { reply, http } = await search();
    expect(await reply('POST', TOKEN_URL, { access_token: 'customer' })).toEqual({
      cpf: '52998224725',
    });
    const call = http.expectOne(({ url }) => url === ORDERS_URL);
    expect(call.request.headers.get('Authorization')).toBe('Bearer customer');
    call.flush({ items: [order] });
    expect(await screen.findByText('Em execução')).toBeTruthy();
    expect(sessionStorage.length).toBe(0);
  });

  it('should not tell why the CPF was refused', async () => {
    const { reply } = await search();
    await reply('POST', TOKEN_URL, { error: 'not_found' }, 404);
    expect(screen.getByRole('alert').textContent).toContain(
      'CPF inválido ou sem cadastro ativo na oficina.',
    );
  });

  it('should say the system is off', async () => {
    const { reply } = await search();
    await reply('POST', TOKEN_URL, { error: 'service_unavailable' }, 503);
    expect(screen.getByRole('alert').textContent).toContain('Sistema desligado');
  });
});
