import { GEAR_CATEGORIES } from '@/constants/gear';
import {
  CURRENCY_SYMBOLS,
  DEFAULT_SETTINGS,
  GEAR_VIEW_LABELS,
  PACK_ORDER_LABELS,
  PACKING_MODE_LABELS,
  WEIGHT_FORMAT_LABELS,
} from '@/constants/settings';
import type { GearCategory, Settings } from '@/types';

/** The value if it is allowed, otherwise undefined. */
type Reader<T> = (value: unknown) => T | undefined;

const flag: Reader<boolean> = (value) => (typeof value === 'boolean' ? value : undefined);

const oneOf =
  <T extends string>(allowed: Record<T, string>): Reader<T> =>
  (value) =>
    typeof value === 'string' && Object.hasOwn(allowed, value) ? (value as T) : undefined;

/** A non-empty list of categories, returned in the order of GEAR_CATEGORIES. */
const categories: Reader<GearCategory[]> = (value) => {
  if (!Array.isArray(value) || value.length === 0) return undefined;
  if (!value.every((item) => (GEAR_CATEGORIES as readonly unknown[]).includes(item))) {
    return undefined;
  }
  return GEAR_CATEGORIES.filter((category) => value.includes(category));
};

const READERS: { [K in keyof Settings]: Reader<Settings[K]> } = {
  darkMode: flag,
  groupByCategory: flag,
  pinSummary: flag,
  weightFormat: oneOf(WEIGHT_FORMAT_LABELS),
  packOrder: oneOf(PACK_ORDER_LABELS),
  gearView: oneOf(GEAR_VIEW_LABELS),
  packingMode: oneOf(PACKING_MODE_LABELS),
  currency: oneOf(CURRENCY_SYMBOLS),
  defaultCategories: categories,
};

export function isSettingKey(key: string): key is keyof Settings {
  return Object.hasOwn(DEFAULT_SETTINGS, key);
}

export function readSetting<K extends keyof Settings>(
  key: K,
  value: unknown,
): Settings[K] | undefined {
  return READERS[key](value);
}
