import type { Currency, PackOrder, Settings, WeightFormat } from '@/types';

import { GEAR_CATEGORIES } from './gear';

export const MIN_DAILY_CALORIES = 500;
export const MAX_DAILY_CALORIES = 10_000;

export const DEFAULT_SETTINGS: Settings = {
  darkMode: false,
  groupByCategory: false,
  pinSummary: false,
  weightFormat: 'metric',
  packOrder: 'newest',
  gearView: 'standard',
  packingMode: 'checklist',
  currency: 'EUR',
  defaultCategories: [...GEAR_CATEGORIES],
  dailyCalories: 2500,
};

// The labels of every allowed value. Records, so that the compiler rejects a missing one.
export const WEIGHT_FORMAT_LABELS: Record<WeightFormat, string> = {
  metric: 'Metric (g / kg)',
  grams: 'Grams only',
  imperial: 'Imperial (lb / oz)',
};
export const PACK_ORDER_LABELS: Record<PackOrder, string> = {
  alphabetical: 'Alphabetical',
  heaviest: 'Heaviest first',
  lightest: 'Lightest first',
  newest: 'Newest first',
};
export const GEAR_VIEW_LABELS: Record<Settings['gearView'], string> = {
  standard: 'Standard',
  compact: 'Compact',
};
export const PACKING_MODE_LABELS: Record<Settings['packingMode'], string> = {
  checklist: 'Checklist',
  edit: 'Edit',
};
export const CURRENCY_SYMBOLS: Record<Currency, string> = {
  EUR: '€',
  USD: '$',
  GBP: '£',
  CZK: 'Kč',
};
