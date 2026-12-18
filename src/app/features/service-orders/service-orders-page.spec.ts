import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { screen } from '@testing-library/angular';

import { open } from '../../testing';
import { ORDERS_URL, orderIn, replyCars, replyCatalog, saga } from '../../testing-data';
import { NewBudgetPage } from './new-budget-page';
import { NewOrderPage } from './new-order-page';
import { ServiceOrdersPage } from './service-orders-page';

const button = (name: string) => screen.getByRole('button', { name }) as HTMLButtonElement;

describe('ServiceOrdersPage', () => {
  it('should filter and change pages', async () => {
    const page = await open(ServiceOrdersPage);
    const { user, http } = page;
    const params = (total: number, items: readonly object[] = [orderIn('Recebida')]) => {
      const call = http.expectOne(({ url }) => url === ORDERS_URL);
      call.flush({ items, total });
      return call.request.params.toString();
    };
    await replyCars(page);
    expect(params(21)).toContain('page=1');
    expect(await screen.findByText('1 a 1 de 21')).toBeTruthy();
    await user.click(button('Próxima'));
    expect(params(21)).toContain('page=2');
    expect(await screen.findByText('21 a 21 de 21')).toBeTruthy();
    await user.selectOptions(screen.getByLabelText('Status'), 'Entregue');
    expect(params(21)).toMatch(/page=1&.*status=Entregue/);
    await user.click(screen.getByLabelText('Incluir prontas e entregues'));
    expect(params(0, [])).toContain('include_closed=true');
    expect(await screen.findByText('Nenhuma OS com este filtro.')).toBeTruthy();
  });
});

describe('NewOrderPage', () => {
  it('should open the order for the owner of the plate', async () => {
    const page = await open(NewOrderPage);
    await replyCars(page);
    await replyCatalog(page);
    expect(button('Abrir OS').disabled).toBe(true);
    await page.user.type(screen.getByLabelText('Placa do carro'), 'abc-1d23');
    expect(screen.getByText('Fiat Uno 2010, azul')).toBeTruthy();
    await page.user.click(screen.getByLabelText('Urgente'));
    await page.user.click(button('Abrir OS'));
    expect(await page.reply('POST', ORDERS_URL, orderIn('Recebida'), 201)).toEqual({
      vehicle_id: 7,
      customer_id: 1,
      priority: 'Urgente',
      service_ids: [],
      products: [],
    });
    expect(TestBed.inject(Router).url).toBe('/ordens/5');
  });

  it('should say when the plate is not registered', async () => {
    const page = await open(NewOrderPage);
    await replyCars(page);
    await replyCatalog(page);
    await page.user.type(screen.getByLabelText('Placa do carro'), 'ZZZ9Z99{Enter}');
    expect(screen.getByText('Esta placa ainda não tem cadastro.')).toBeTruthy();
    page.http.expectNone(ORDERS_URL);
  });

  it('should start with the car that came from the customer page', async () => {
    const page = await open(NewOrderPage, { veiculo: '7' });
    await replyCars(page);
    await replyCatalog(page);
    expect((screen.getByLabelText('Placa do carro') as HTMLInputElement).value).toBe('ABC1D23');
    expect(button('Abrir OS').disabled).toBe(false);
  });

  it('should send what the customer already asked for', async () => {
    const page = await open(NewOrderPage, { veiculo: '7' });
    await replyCars(page);
    await replyCatalog(page);
    await page.user.click(screen.getByText('O cliente já pediu algum serviço ou peça?'));
    await page.user.click(screen.getByLabelText(/Troca de óleo/));
    await page.user.selectOptions(screen.getByLabelText('Peça'), 'Filtro (2 em estoque)');
    await page.user.click(button('Adicionar peça'));
    expect(screen.getByText('R$ 140,00')).toBeTruthy();
    await page.user.click(button('Abrir OS'));
    expect(await page.reply('POST', ORDERS_URL, orderIn('Recebida'), 201)).toMatchObject({
      service_ids: ['s1'],
      products: [{ product_id: 'p1', quantity: 1 }],
    });
  });

  it('should still open the order when the catalog is down', async () => {
    const page = await open(NewOrderPage, { veiculo: '7' });
    await replyCars(page);
    await page.reply('GET', '/execution-service/services', {}, 503);
    expect(screen.queryByText('O cliente já pediu algum serviço ou peça?')).toBeNull();
    expect(button('Abrir OS').disabled).toBe(false);
  });
});

describe('NewBudgetPage', () => {
  it('should add up what goes to the customer and request the budget', async () => {
    const page = await open(NewBudgetPage, { id: '5' });
    const { user, reply } = page;
    await reply('GET', `${ORDERS_URL}/5`, orderIn('Em diagnóstico'));
    await replyCars(page);
    await replyCatalog(page);

    const service = screen.getByLabelText(/Troca de óleo/);
    await user.click(service);
    await user.click(service);
    expect(button('Gerar orçamento').disabled).toBe(true);
    await user.click(service);
    expect(screen.getByText('R$ 110,00')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Peça'), 'Filtro (2 em estoque)');
    await user.click(button('Adicionar peça'));
    expect(screen.getByText('R$ 140,00')).toBeTruthy();
    await user.click(button('Tirar 1 Filtro'));
    expect(screen.getByText('R$ 110,00')).toBeTruthy();

    await user.click(button('Gerar orçamento'));
    expect(await reply('POST', `${ORDERS_URL}/5/budget`, saga, 202)).toEqual({
      service_ids: ['s1'],
      products: [],
    });
    expect(TestBed.inject(Router).url).toBe('/ordens/5');
  });

  it('should start from what was asked when the order was opened', async () => {
    const page = await open(NewBudgetPage, { id: '5' });
    await page.reply('GET', `${ORDERS_URL}/5`, {
      ...orderIn('Em diagnóstico'),
      service_ids: ['s1', 'fora-do-catalogo'],
      products: [{ product_id: 'p1', quantity: 2 }],
    });
    await replyCars(page);
    await replyCatalog(page);
    expect(screen.getByText('R$ 170,00')).toBeTruthy();
    await page.user.click(button('Gerar orçamento'));
    expect(await page.reply('POST', `${ORDERS_URL}/5/budget`, saga, 202)).toEqual({
      service_ids: ['s1'],
      products: [{ product_id: 'p1', quantity: 2 }],
    });
  });
});
