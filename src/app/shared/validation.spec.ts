import { customerCreateSchema, documentSchema } from '../features/customers/customers';
import { productUpdateSchema, restockSchema } from '../features/products/products';
import { mechanicSchema, orderCreateSchema } from '../features/service-orders/service-orders';
import { cpfSchema } from '../features/tracking/tracking';
import { vehicleCreateSchema } from '../features/vehicles/vehicles';
import { decimalText, wholeNumber } from './inputs';

const vehicle = {
  customer_id: '7',
  plate: 'abc-1d23',
  state: 'sp',
  city: 'Campinas',
  brand: 'Fiat',
  model: 'Uno',
  color: 'Azul',
  year: '2010',
};

describe('form validation', () => {
  it.each([
    ['10', '10'],
    [' 10,5 ', '10.5'],
    ['0.01', '0.01'],
  ])('should accept the price %s', (value, expected) => {
    expect(decimalText('x').parse(value)).toBe(expected);
  });

  it.each(['', '0', '0,00', '-1', '1.234', '1.000,50', 'abc'])(
    'should refuse the price "%s"',
    (value) => {
      expect(decimalText('x').safeParse(value).success).toBe(false);
    },
  );

  it.each(['', '0', '11', '1.5', '-1'])(
    'should refuse the number "%s" outside 1 to 10',
    (value) => {
      expect(wholeNumber('x', 1, 10).safeParse(value).success).toBe(false);
    },
  );

  it('should normalize the vehicle', () => {
    expect(vehicleCreateSchema.parse(vehicle)).toMatchObject({
      customer_id: 7,
      plate: 'ABC1D23',
      state: 'SP',
      year: 2010,
    });
  });

  it.each([
    { plate: 'AB12' },
    { state: 'S' },
    { year: '1800' },
    { customer_id: '' },
    { city: ' ' },
  ])('should refuse the vehicle with %o', (change) => {
    expect(vehicleCreateSchema.safeParse({ ...vehicle, ...change }).success).toBe(false);
  });

  it('should clean documents and refuse the wrong size', () => {
    expect(documentSchema.parse({ document: '529.982.247-25' }).document).toBe('52998224725');
    expect(documentSchema.safeParse({ document: '123' }).success).toBe(false);
    expect(cpfSchema.parse({ cpf: '529.982.247-25' }).cpf).toBe('52998224725');
    expect(cpfSchema.safeParse({ cpf: '11222333000181' }).success).toBe(false);
  });

  it('should refuse an invalid e-mail and turn an empty phone into null', () => {
    const customer = {
      name: 'Ana',
      document: '52998224725',
      email: 'ana@example.com',
      phone: ' ',
      address: 'Rua A',
    };
    expect(customerCreateSchema.parse(customer).phone).toBeNull();
    expect(customerCreateSchema.safeParse({ ...customer, email: 'ana' }).success).toBe(false);
  });

  it('should validate products, orders and mechanics', () => {
    const product = { name: 'Filtro', unit_price: '10', description: '' };
    expect(productUpdateSchema.parse(product).description).toBeUndefined();
    expect(restockSchema.parse({ quantity: '5' }).quantity).toBe(5);
    expect(orderCreateSchema.safeParse({ vehicle_id: '1', priority: '' }).success).toBe(false);
    expect(mechanicSchema.parse({ mechanic_name: 'João' })).toEqual({ mechanic_name: 'João' });
  });
});
