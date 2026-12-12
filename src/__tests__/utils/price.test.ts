import { MAX_PRICE } from '@/constants/limits';
import { formatPrice, formatValueLine, parsePriceInput, sumPrices } from '@/utils/price';

describe('parsePriceInput', () => {
  it.each([
    ['149.90', 149.9],
    ['149,9', 149.9],
    [' 12 ', 12],
    ['0', 0],
    ['0.05', 0.05],
    [String(MAX_PRICE), MAX_PRICE],
  ])('accepts %p', (text, price) => {
    expect(parsePriceInput(text)).toBe(price);
  });

  it.each(['', '   '])('reads the blank field %p as no price', (text) => {
    expect(parsePriceInput(text)).toBeNull();
  });

  it.each(['-1', 'abc', '1.999', '1,249.90', '1.', '.5', '1e3', '€5', '1000000.01', '1000001'])(
    'rejects %p',
    (text) => {
      expect(parsePriceInput(text)).toBeUndefined();
    },
  );
});

describe('formatPrice', () => {
  it.each([
    [149.9, '€149.90'],
    [1249.9, '€1,249.90'],
    [0, '€0.00'],
    [1_000_000, '€1,000,000.00'],
  ])('formats %p as %p', (value, text) => {
    expect(formatPrice(value)).toBe(text);
  });
});

describe('sumPrices', () => {
  const priced = (...prices: (number | null)[]) => prices.map((price) => ({ price }));

  it('sums without floating-point drift', () => {
    expect(sumPrices(priced(0.1, 0.2))).toEqual({ total: 0.3, pricedCount: 2 });
  });

  it('does not count unpriced items, but counts a price of zero', () => {
    expect(sumPrices(priced(10, null, 0))).toEqual({ total: 10, pricedCount: 2 });
    expect(sumPrices(priced(null))).toEqual({ total: 0, pricedCount: 0 });
    expect(sumPrices([])).toEqual({ total: 0, pricedCount: 0 });
  });
});

describe('formatValueLine', () => {
  it('is hidden when nothing is priced', () => {
    expect(formatValueLine('Gear value', { total: 0, pricedCount: 0 }, 3)).toBeNull();
  });

  it('adds the count only when some items lack a price', () => {
    expect(formatValueLine('Gear value', { total: 5, pricedCount: 2 }, 2)).toBe('Gear value €5.00');
    expect(formatValueLine('Pack value', { total: 0, pricedCount: 1 }, 3)).toBe(
      'Pack value €0.00 · 1 of 3 priced',
    );
  });
});

describe('currencies', () => {
  it.each([
    ['EUR', '€1,249.90'],
    ['USD', '$1,249.90'],
    ['GBP', '£1,249.90'],
    ['CZK', '1,249.90 Kč'],
  ] as const)('formats a price in %s without converting it', (currency, text) => {
    expect(formatPrice(1249.9, currency)).toBe(text);
  });

  it('uses the currency in the value line', () => {
    expect(formatValueLine('Gear value', { total: 100, pricedCount: 1 }, 3, 'CZK')).toBe(
      'Gear value 100.00 Kč · 1 of 3 priced',
    );
  });
});
