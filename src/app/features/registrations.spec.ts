import { screen, within } from '@testing-library/angular';

import { open } from '../testing';
import { BudgetsPage } from './budgets/budgets-page';
import { CatalogPage } from './catalog/catalog-page';
import { CustomersPage } from './customers/customers-page';
import { ProductsPage } from './products/products-page';
import { VehiclesPage } from './vehicles/vehicles-page';

const ana = {
  id: 1,
  name: 'Ana',
  email: 'ana@example.com',
  address: 'Rua A',
  phone: null,
  status: 'Ativo',
  documents: ['52998224725'],
};
const uno = {
  id: 7,
  customer_id: 1,
  plate: 'ABC1D23',
  state: 'SP',
  city: 'Campinas',
  color: 'Azul',
  brand: 'Fiat',
  model: 'Uno',
  year: 2010,
};
const filter = {
  id: 'p1',
  name: 'Filtro',
  sku: 'F-1',
  unit_price: '30.00',
  available_quantity: 2,
  reserved_quantity: 1,
  description: null,
};
const oilChange = {
  id: 's1',
  name: 'Troca de óleo',
  base_price: '80.00',
  estimated_hours: '1.00',
  description: null,
  product_lines: [],
};

const button = (name: string | RegExp) => screen.getByRole('button', { name });

describe('CustomersPage', () => {
  it('should create a customer and leave it open', async () => {
    const { user, reply } = await open(CustomersPage);
    await reply('GET', '/os-service/customers', []);
    await user.click(button('Novo cliente'));
    await user.type(screen.getByLabelText('Nome'), 'Ana');
    await user.type(screen.getByLabelText('CPF ou CNPJ'), '529.982.247-25');
    await user.type(screen.getByLabelText('E-mail'), 'ana@example.com');
    await user.type(screen.getByLabelText('Endereço'), 'Rua A');
    await user.click(button('Salvar'));

    expect(await reply('POST', '/os-service/customers', ana, 201)).toEqual({
      name: 'Ana',
      document: '52998224725',
      email: 'ana@example.com',
      phone: null,
      address: 'Rua A',
    });
    expect(screen.getByRole('heading', { name: 'Cliente #1 (Ativo)' })).toBeTruthy();
    expect(screen.getByRole('status').textContent).toContain('Cliente cadastrado.');
  });

  it('should show what is wrong without calling the API', async () => {
    const { user, reply, http } = await open(CustomersPage);
    await reply('GET', '/os-service/customers', []);
    await user.click(button('Novo cliente'));
    await user.click(button('Salvar'));
    expect(screen.getByRole('alert').textContent).toContain('Informe o nome.');
    http.verify();
  });

  it('should update the customer, add a document and report a refusal', async () => {
    const { user, reply } = await open(CustomersPage);
    await reply('GET', '/os-service/customers', [ana, { ...ana, id: 2, name: 'Bia' }]);
    await user.click(button(/Ana/));
    await user.clear(screen.getByLabelText('Nome'));
    await user.type(screen.getByLabelText('Nome'), 'Ana Maria');
    await user.click(button('Salvar'));
    await reply('PUT', '/os-service/customers/1', { ...ana, name: 'Ana Maria' });
    expect(button(/Ana Maria/)).toBeTruthy();

    await user.type(screen.getByLabelText('CPF ou CNPJ'), '11222333000181');
    await user.click(button('Adicionar documento'));
    await reply('POST', '/os-service/customers/1/documents', { detail: 'Documento em uso' }, 409);
    expect(screen.getByRole('alert').textContent).toContain('Documento em uso');
    await user.click(within(screen.getByRole('alert')).getByRole('button'));
    expect(screen.queryByRole('alert')).toBeNull();
  });
});

describe('VehiclesPage', () => {
  it('should create for the chosen customer and then update', async () => {
    const { user, reply } = await open(VehiclesPage);
    await reply('GET', '/os-service/customers', [ana]);
    await reply('GET', '/os-service/vehicles', [
      { ...uno, id: 8, customer_id: 99, plate: 'XYZ1234' },
    ]);
    expect(button(/XYZ1234.*#99/)).toBeTruthy();

    await user.click(button('Novo veículo'));
    await user.selectOptions(screen.getByLabelText('Cliente'), 'Ana');
    await user.type(screen.getByLabelText('Placa'), 'abc1d23');
    await user.type(screen.getByLabelText('Marca'), 'Fiat');
    await user.type(screen.getByLabelText('Modelo'), 'Uno');
    await user.type(screen.getByLabelText('Cor'), 'Azul');
    await user.type(screen.getByLabelText('Ano'), '2010');
    await user.type(screen.getByLabelText('Cidade'), 'Campinas');
    await user.type(screen.getByLabelText('UF'), 'sp');
    await user.click(button('Salvar'));
    expect(await reply('POST', '/os-service/vehicles', uno, 201)).toEqual({
      ...uno,
      id: undefined,
    });

    await user.clear(screen.getByLabelText('Cor'));
    await user.type(screen.getByLabelText('Cor'), 'Preto');
    await user.click(button('Salvar'));
    const sent = await reply('PUT', '/os-service/vehicles/7', { ...uno, color: 'Preto' });
    expect(sent).toMatchObject({ color: 'Preto' });
  });
});

describe('ProductsPage', () => {
  it('should create, update and restock', async () => {
    const { user, reply } = await open(ProductsPage);
    await reply('GET', '/execution-service/products', []);
    await user.click(button('Novo produto'));
    await user.type(screen.getByLabelText('SKU'), 'F-1');
    await user.type(screen.getByLabelText('Nome'), 'Filtro');
    await user.type(screen.getByLabelText('Preço unitário (R$)'), '30,00');
    await user.type(screen.getByLabelText('Estoque inicial'), '2');
    await user.click(button('Salvar'));
    expect(await reply('POST', '/execution-service/products', filter, 201)).toMatchObject({
      unit_price: '30.00',
      initial_quantity: 2,
    });

    await user.click(button('Salvar'));
    await reply('PUT', '/execution-service/products/p1', filter);

    await user.type(screen.getByLabelText('Quantidade que chegou'), '10');
    await user.click(button('Repor'));
    const restocked = { ...filter, available_quantity: 12 };
    const sent = await reply('POST', '/execution-service/products/p1/restock', restocked);
    expect(sent).toEqual({ quantity: 10 });
    expect(screen.getByText(/Disponível: 12/)).toBeTruthy();
  });
});

describe('CatalogPage', () => {
  it('should create a service and change its parts', async () => {
    const { user, reply } = await open(CatalogPage);
    await reply('GET', '/execution-service/products', [filter]);
    await reply('GET', '/execution-service/services', []);
    await user.click(button('Novo serviço'));
    await user.type(screen.getByLabelText('Nome'), 'Troca de óleo');
    await user.type(screen.getByLabelText('Preço base (R$)'), '80');
    await user.type(screen.getByLabelText('Horas estimadas'), '1');
    await user.click(button('Salvar'));
    await reply('POST', '/execution-service/services', oilChange, 201);

    await user.selectOptions(screen.getByLabelText('Peça'), 'Filtro');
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
    expect(screen.getByText('2 x Filtro')).toBeTruthy();
    expect(screen.getByText('1 x gone')).toBeTruthy();

    const [removeFilter] = screen.getAllByRole('button', { name: 'Remover' });
    await user.click(removeFilter as HTMLElement);
    expect(await reply('PUT', url, oilChange)).toEqual({
      product_lines: [{ product_id: 'gone', quantity: 1 }],
    });

    await user.click(button('Salvar'));
    expect(await reply('PUT', url, oilChange)).toMatchObject({ base_price: '80.00' });
  });
});

describe('BudgetsPage', () => {
  it('should show the items of the chosen budget', async () => {
    const { user, reply } = await open(BudgetsPage);
    await reply('GET', '/billing-service/budgets', [
      {
        id: 'b1',
        service_order_id: 5,
        customer_name: 'Ana',
        status: 'Pago',
        lines: [{ item_id: 's1', name: 'Troca de óleo', quantity: 1, total: '80.00' }],
        total: '80.00',
        payment_id: null,
        created_at: '2026-12-07T10:00:00Z',
      },
    ]);
    await user.click(button(/Ana/));
    expect(screen.getByText('1 x Troca de óleo')).toBeTruthy();
    expect(screen.getByText('Nenhum')).toBeTruthy();
  });
});
