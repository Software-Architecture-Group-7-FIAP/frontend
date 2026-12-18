import { Product } from '../products/products';
import { WorkshopService } from './catalog';
import { ProductLine } from './part-picker';

/** Serviços e peças avulsas escolhidos para uma OS. */
export interface ItemRequest {
  readonly service_ids: readonly string[];
  readonly products: readonly ProductLine[];
}

export interface Catalog {
  readonly services: readonly WorkshopService[];
  readonly products: readonly Product[];
}

export interface PricedLine {
  readonly key: string;
  readonly label: string;
  readonly price: string;
  readonly quantity: number;
  /** Só a peça avulsa sai sozinha; as do serviço saem com ele. */
  readonly looseId?: string;
}

export const NO_ITEMS: ItemRequest = { service_ids: [], products: [] };

export function toggleService(items: ItemRequest, id: string): ItemRequest {
  const ids = items.service_ids;
  return {
    ...items,
    service_ids: ids.includes(id) ? ids.filter((current) => current !== id) : [...ids, id],
  };
}

export function removePart(items: ItemRequest, id: string): ItemRequest {
  return { ...items, products: items.products.filter(({ product_id }) => product_id !== id) };
}

/** Repetir a peça troca a quantidade. */
export function addPart(items: ItemRequest, line: ProductLine): ItemRequest {
  return { ...items, products: [...removePart(items, line.product_id).products, line] };
}

/** O que foi pedido na abertura pode ter saído do catálogo depois. */
export function stillSold(items: ItemRequest, { services, products }: Catalog): ItemRequest {
  return {
    service_ids: items.service_ids.filter((id) => services.some((service) => service.id === id)),
    products: items.products.filter((line) => products.some(({ id }) => id === line.product_id)),
  };
}

function partLine(line: ProductLine, products: readonly Product[]): Omit<PricedLine, 'key'> {
  const { product_id: id, quantity } = line;
  const product = products.find((item) => item.id === id);
  const label = `${quantity} ${product?.name ?? id}`;
  return { label, price: product?.unit_price ?? '0', quantity };
}

export function pricedLines(
  items: ItemRequest,
  { services, products }: Catalog,
): readonly PricedLine[] {
  return [
    ...services
      .filter(({ id }) => items.service_ids.includes(id))
      .flatMap((service) => [
        { key: service.id, label: service.name, price: service.base_price, quantity: 1 },
        ...service.product_lines.map((line) => ({
          key: `${service.id}/${line.product_id}`,
          ...partLine(line, products),
        })),
      ]),
    ...items.products.map((line) => ({
      key: line.product_id,
      looseId: line.product_id,
      ...partLine(line, products),
    })),
  ];
}
