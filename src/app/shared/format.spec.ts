import { brl, firstName, matches, sumPrices, timeSince } from './format';

const NOW = Date.parse('2026-12-08T12:00:00Z');

describe('format', () => {
  it('should format reais when the API sends a decimal text', () => {
    expect(brl('1280.50').replace(/\s/g, ' ')).toBe('R$ 1.280,50');
  });

  it('should add prices without floating point error', () => {
    const lines = [
      { price: '0.10', quantity: 3 },
      { price: '19.99', quantity: 1 },
    ];
    expect(sumPrices(lines)).toBe(20.29);
  });

  it.each([
    [null, 'agora'],
    ['2026-12-08T11:59:40Z', 'agora'],
    ['2026-12-08T11:20:00Z', 'há 40 min'],
    ['2026-12-08T09:30:00Z', 'há 2 h'],
    ['2026-12-07T10:00:00Z', 'há 1 dia'],
    ['2026-12-05T10:00:00Z', 'há 3 dias'],
  ])('should tell the time since %s', (iso, expected) => {
    expect(timeSince(iso, NOW).replace(/\s/g, ' ')).toBe(expected);
  });

  it('should keep the first name only', () => {
    expect(firstName(' Joana Prado')).toBe('Joana');
  });

  it.each([
    ['joao', true],
    ['abc-1d', true],
    ['', true],
    ['maria', false],
  ])('should search "%s" ignoring accents and punctuation', (term, expected) => {
    expect(matches(term, 'João Lima', 'ABC1D23')).toBe(expected);
  });
});
