import { screen, within } from '@testing-library/angular';

import { open } from '../testing';
import {
  ana,
  budget,
  oilChange,
  oilFilter,
  orderIn,
  replyCars,
  replyInShop,
  uno,
} from '../testing-data';
import { BudgetsPage } from './budgets/budgets-page';
import { CatalogPage } from './catalog/catalog-page';
import { CustomersPage } from './customers/customers-page';
import { ProductsPage } from './products/products-page';

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const PRODUCTS = '/execution-service/products';

async function fill(user: { type: (e: Element, t: string) => Promise<void> }, values: object) {
  for (const [label, value] of Object.entries(values)) {
    await user.type(screen.getByLabelText(label), value);
  }
}

describe('CustomersPage', () => {
  async function openCustomers(customers: readonly object[], inputs = {}) {
    const page = await open(CustomersPage, inputs);
    await page.reply('GET', '/os-service/customers', customers);
    await page.reply('GET', '/os-service/vehicles', customers.length ? [uno] : []);
    return page;
  }

  it('should register the customer and then the car', async () => {
    const { user, reply } = await openCustomers([], { novo: true });
    await fill(user, {
      Nome: 'Ana Lima',
      'CPF ou CNPJ': '529.982.247-25',
      'E-mail': 'ana@example.com',
      Endereço: 'Rua A',
    });
    await user.click(button('Salvar cliente'));
    expect(await reply('POST', '/os-service/customers', ana, 201)).toEqual({
      name: 'Ana Lima',
      document: '52998224725',
      email: 'ana@example.com',
      phone: null,
      address: 'Rua A',
    });
    expect(screen.getByText(/CPF terminado em 725/)).toBeTruthy();

    await fill(user, { Placa: 'abc1d23', Marca: 'Fiat', Modelo: 'Uno', Cor: 'Azul' });
    await fill(user, { Ano: '2010', Cidade: 'Campinas', UF: 'sp' });
    await user.click(button('Cadastrar carro'));
    expect(await reply('POST', '/os-service/vehicles', uno, 201)).toEqual({
      ...uno,
      id: undefined,
    });
    expect(screen.getByRole('link', { name: 'Abrir OS' }).getAttribute('href')).toBe(
      '/ordens/nova?veiculo=7',
    );
    expect(screen.queryByLabelText('Placa')).toBeNull();
  });

  it('should show what is wrong without calling the API', async () => {
    const { user, http } = await openCustomers([]);
    await user.click(button('Cadastrar cliente'));
    await user.click(button('Salvar cliente'));
    expect(screen.getByRole('alert').textContent).toContain('Informe o nome.');
    http.verify();
  });

  it('should update the contact and the car', async () => {
    const { user, reply } = await openCustomers([ana, { ...ana, id: 2, name: 'Bia' }]);
    await user.type(screen.getByRole('searchbox'), 'abc1');
    expect(screen.queryByRole('button', { name: /Bia/ })).toBeNull();
    await user.click(button(/Ana/));
    await user.type(screen.getByLabelText('Nome'), ' Reis');
    await user.click(button('Salvar contato'));
    const sent = await reply('PUT', '/os-service/customers/1', { ...ana, name: 'Ana Lima Reis' });
    expect(sent).toMatchObject({ name: 'Ana Lima Reis' });
    expect(button(/Ana Lima Reis/)).toBeTruthy();

    await user.click(button('Editar carro'));
    await user.clear(screen.getByLabelText('Cor'));
    await user.type(screen.getByLabelText('Cor'), 'Preto');
    await user.click(button('Salvar carro'));
    await reply('PUT', '/os-service/vehicles/7', { ...uno, color: 'Preto' });
    expect(screen.getByText(/2010, preto/)).toBeTruthy();
  });

  it('should add a document and report a refusal', async () => {
    const { user, reply } = await openCustomers([ana]);
    await user.click(button(/Ana/));
    await user.click(button('Adicionar documento'));
    await user.type(screen.getByLabelText('CPF ou CNPJ'), '11222333000181');
    await user.click(button('Salvar documento'));
    const url = '/os-service/customers/1/documents';
    await reply('POST', url, { detail: 'Documento em uso' }, 409);
    expect(screen.getByRole('alert').textContent).toContain('Documento em uso');
    await user.click(within(screen.getByRole('alert')).getByRole('button'));
    expect(screen.queryByRole('alert')).toBeNull();

    await user.click(button('Salvar documento'));
    await reply('POST', url, { ...ana, documents: [...ana.documents, '11222333000181'] });
    expect(screen.getByText(/CNPJ terminado em 181/)).toBeTruthy();
    expect(screen.queryByLabelText('CPF ou CNPJ')).toBeNull();
  });
});

describe('ProductsPage', () => {
  it('should create, update and restock, even without the billing', async () => {
    const { user, reply } = await open(ProductsPage);
    await reply('GET', PRODUCTS, []);
    await reply('GET', '/billing-service/budgets', {}, 503);
    await user.click(button('Cadastrar peça'));
    await fill(user, { Código: 'F-1', Nome: 'Filtro', 'Preço (R$)': '30,00' });
    await fill(user, { 'Estoque inicial': '2' });
    await user.click(button('Salvar peça'));
    expect(await reply('POST', PRODUCTS, oilFilter, 201)).toMatchObject({
      unit_price: '30.00',
      initial_quantity: 2,
    });

    expect((screen.getByLabelText('Preço (R$)') as HTMLInputElement).value).toBe('30,00');
    await user.click(button('Salvar peça'));
    await reply('PUT', `${PRODUCTS}/p1`, oilFilter);

    await user.type(screen.getByLabelText('Quantidade que chegou'), '10');
    await user.click(button('Dar entrada'));
    const restocked = { ...oilFilter, available_quantity: 12 };
    expect(await reply('POST', `${PRODUCTS}/p1/restock`, restocked)).toEqual({ quantity: 10 });
    expect(screen.getByText('12 disponíveis')).toBeTruthy();
  });

  it('should point the part that keeps a car waiting until it arrives', async () => {
    const page = await open(ProductsPage);
    const { user, reply } = page;
    await reply('GET', PRODUCTS, [{ ...oilFilter, available_quantity: 0 }]);
    await replyCars(page);
    await replyInShop(page, [orderIn('Aguardando compra'), { ...orderIn('Recebida'), id: 6 }]);
    await reply('GET', '/billing-service/budgets', [budget]);
    expect(screen.getByRole('heading', { name: 'O Fiat Uno de Ana está parado' })).toBeTruthy();
    await user.click(button('Repor Filtro'));
    await user.type(screen.getByLabelText('Quantidade que chegou'), '1');
    await user.click(button('Dar entrada'));
    await reply('POST', `${PRODUCTS}/p1/restock`, { ...oilFilter, available_quantity: 1 });
    expect(screen.queryByText(/está parado/)).toBeNull();
  });
});

describe('CatalogPage', () => {
  it('should create a service and change its parts', async () => {
    const { user, reply } = await open(CatalogPage);
    const laborOnly = { ...oilChange, product_lines: [] };
    await reply('GET', PRODUCTS, [oilFilter]);
    await reply('GET', '/execution-service/services', []);
    await user.click(button('Cadastrar serviço'));
    await fill(user, { Nome: 'Troca de óleo', 'Mão de obra (R$)': '80', 'Tempo (horas)': '1,5' });
    await user.click(button('Salvar serviço'));
    await reply('POST', '/execution-service/services', laborOnly, 201);
    expect(screen.getByText('1,5 h')).toBeTruthy();
    expect(screen.getByText('Só mão de obra')).toBeTruthy();

    await user.selectOptions(screen.getByLabelText('Peça'), 'Filtro (2 em estoque)');
    await user.clear(screen.getByLabelText('Quantidade'));
    await user.type(screen.getByLabelText('Quantidade'), '2');
    await user.click(button('Adicionar peça'));
    const lines = [
      { product_id: 'p1', quantity: 2 },
      { product_id: 'gone', quantity: 1 },
    ];
    const url = '/execution-service/services/s1';
    expect(await reply('PUT', url, { ...oilChange, product_lines: lines })).toEqual({
      product_lines: [{ product_id: 'p1', quantity: 2 }],
    });
    expect(screen.getByText('Inclui 2 Filtro, 1 peça')).toBeTruthy();

    await user.click(button('Tirar Filtro'));
    expect(await reply('PUT', url, laborOnly)).toEqual({
      product_lines: [{ product_id: 'gone', quantity: 1 }],
    });

    await user.click(button('Salvar serviço'));
    expect(await reply('PUT', url, laborOnly)).toMatchObject({ base_price: '80.00' });
  });
});

describe('BudgetsPage', () => {
  it('should filter and show the items of the chosen budget', async () => {
    const { user, reply } = await open(BudgetsPage);
    const refused = { ...budget, id: 'b2', customer_name: 'Bia', status: 'Pagamento recusado' };
    await reply('GET', '/billing-service/budgets', [{ ...budget, payment_id: '99' }, refused]);
    await user.selectOptions(screen.getByLabelText('Situação'), 'Aguardando aprovação');
    expect(screen.queryByRole('button', { name: 'Bia' })).toBeNull();
    await user.click(button('Ana Lima'));
    expect(screen.getByText('1 Troca de óleo')).toBeTruthy();
    expect(screen.getByText(/Pagamento 99/)).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Abrir a OS' }).getAttribute('href')).toBe('/ordens/5');
  });
});
