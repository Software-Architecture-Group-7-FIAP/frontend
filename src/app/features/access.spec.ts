import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { screen } from '@testing-library/angular';

import { Session } from '../core/session';
import { open } from '../testing';
import { LoginPage } from './login/login-page';
import { Shell } from './shell/shell';
import { TrackingPage } from './tracking/tracking-page';

const TOKEN_URL = '/auth/customer/token';
const ORDERS_URL = '/os-service/customer/service-orders';
const order = {
  id: 5,
  status: 'Em execução',
  created_at: '2026-12-07T10:00:00Z',
  started_at: '2026-12-07T10:00:00Z',
  finished_at: null,
};

beforeEach(() => sessionStorage.clear());

describe('LoginPage', () => {
  async function login(password: string) {
    const page = await open(LoginPage);
    await page.user.type(screen.getByLabelText('Usuário'), 'admin');
    await page.user.type(screen.getByLabelText('Senha'), password);
    await page.user.click(screen.getByRole('button', { name: 'Entrar' }));
    return page;
  }

  it('should go to the yard after login', async () => {
    const { reply } = await login('test-value');
    const sent = await reply('POST', '/os-service/auth/login', { access_token: 'abc' });
    expect(sent).toEqual({ username: 'admin', password: 'test-value' });
    expect(TestBed.inject(Router).url).toBe('/patio');
  });

  it('should show the refusal and stay', async () => {
    const { reply } = await login('wrong');
    await reply('POST', '/os-service/auth/login', { detail: 'Credenciais inválidas' }, 401);
    expect(screen.getByRole('alert').textContent).toContain('Credenciais inválidas');
    expect(TestBed.inject(Session).current()).toBeUndefined();
  });
});

describe('Shell', () => {
  it('should open the menu and end the session on logout', async () => {
    sessionStorage.setItem('auto-shop.session', '{"token":"abc","username":"admin"}');
    const { user } = await open(Shell);
    const toggle = screen.getByText('Menu');
    await user.click(toggle);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    await user.click(screen.getByText('Estoque'));
    expect(toggle.getAttribute('aria-expanded')).toBe('false');

    expect(screen.getByText('admin')).toBeTruthy();
    await user.click(screen.getByText('Sair'));
    expect(TestBed.inject(Session).current()).toBeUndefined();
    expect(TestBed.inject(Router).url).toBe('/login');
  });
});

describe('TrackingPage', () => {
  async function search() {
    const page = await open(TrackingPage);
    await page.user.type(screen.getByLabelText('CPF'), '529.982.247-25');
    await page.user.click(screen.getByRole('button', { name: 'Ver andamento' }));
    return page;
  }

  it('should show the stage with the customer token and store nothing', async () => {
    const { user, reply, http } = await search();
    expect(await reply('POST', TOKEN_URL, { access_token: 'customer' })).toEqual({
      cpf: '52998224725',
    });
    const call = http.expectOne(({ url }) => url === ORDERS_URL);
    expect(call.request.headers.get('Authorization')).toBe('Bearer customer');
    const ready = { ...order, id: 6, status: 'Finalizada', finished_at: order.started_at };
    call.flush({ items: [order, ready, { ...order, id: 4, status: 'Entregue' }] });
    expect(await screen.findByRole('heading', { name: 'Seu carro está em reparo' })).toBeTruthy();
    expect(screen.getAllByRole('listitem', { current: 'step' })[0]?.textContent).toContain(
      'Reparo',
    );
    expect(screen.getByText(/O reparo terminou/)).toBeTruthy();
    expect(screen.getByText('OS 4')).toBeTruthy();
    expect(sessionStorage.length).toBe(0);

    await user.click(screen.getByRole('button', { name: 'Outro CPF' }));
    expect(screen.getByLabelText('CPF')).toBeTruthy();
  });

  it('should say there is no car in the shop', async () => {
    const { reply } = await search();
    await reply('POST', TOKEN_URL, { access_token: 'customer' });
    await reply('GET', ORDERS_URL, { items: [] });
    expect(screen.getByRole('heading', { name: 'Nenhum carro seu está na oficina' })).toBeTruthy();
  });

  it.each([401, 422])('should not tell why the CPF was refused when it gets %i', async (status) => {
    const { reply } = await search();
    await reply('POST', TOKEN_URL, { error: 'refused' }, status);
    expect(screen.getByRole('alert').textContent).toContain(
      'CPF inválido ou sem cadastro ativo na oficina.',
    );
  });

  it('should not blame the CPF when the login route does not exist', async () => {
    const { reply } = await search();
    await reply('POST', TOKEN_URL, { message: 'Not Found' }, 404);
    expect(screen.getByRole('alert').textContent).not.toContain('CPF');
  });

  it('should say the system is off', async () => {
    const { reply } = await search();
    await reply('POST', TOKEN_URL, { error: 'service_unavailable' }, 503);
    expect(screen.getByRole('alert').textContent).toContain('Sistema desligado');
  });
});
