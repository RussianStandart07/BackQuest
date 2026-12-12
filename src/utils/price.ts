import { MAX_PRICE } from '@/constants/limits';
import { CURRENCY_SYMBOLS } from '@/constants/settings';
import type { Currency, PriceTotal } from '@/types';

/**
 * Parses a price in EUR with up to 2 decimals after "." or ",". Returns null for a blank field
 * (no price) and undefined for anything invalid, including signs and values above MAX_PRICE.
 */
export function parsePriceInput(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  if (!/^\d+(?:[.,]\d{1,2})?$/.test(trimmed)) return undefined;
  const value = Number(trimmed.replace(',', '.'));
  return value <= MAX_PRICE ? value : undefined;
}

/** For example "€1,249.90" or "1,249.90 Kč". The number is not converted. */
export function formatPrice(value: number, currency: Currency = 'EUR'): string {
  const [whole, cents] = value.toFixed(2).split('.');
  const amount = `${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',')}.${cents}`;
  const symbol = CURRENCY_SYMBOLS[currency];
  return currency === 'CZK' ? `${amount} ${symbol}` : `${symbol}${amount}`;
}

/** Adds up the priced items. Summing whole cents avoids floating-point drift. */
export function sumPrices(items: { price: number | null }[]): PriceTotal {
  let cents = 0;
  let pricedCount = 0;
  for (const { price } of items) {
    if (price === null) continue;
    cents += Math.round(price * 100);
    pricedCount += 1;
  }
  return { total: cents / 100, pricedCount };
}

/**
 * The line under a list of items, e.g. "Gear value €149.90 · 1 of 3 priced". Null when no item has
 * a price; the count is left out when every item has one.
 */
export function formatValueLine(
  label: string,
  { total, pricedCount }: PriceTotal,
  itemCount: number,
  currency: Currency = 'EUR',
): string | null {
  if (pricedCount === 0) return null;
  const line = `${label} ${formatPrice(total, currency)}`;
  return pricedCount < itemCount ? `${line} · ${pricedCount} of ${itemCount} priced` : line;
}
