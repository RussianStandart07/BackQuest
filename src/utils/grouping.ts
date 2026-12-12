import { GEAR_CATEGORIES } from '@/constants/gear';
import type { GearCategory } from '@/types';

/** A row of a list that may have category section headers. */
export type ListRow<T> =
  | { type: 'header'; category: GearCategory }
  | { type: 'item'; item: T };

/**
 * The rows of a list. When grouped, the items follow a header per category, in the order of
 * GEAR_CATEGORIES; empty categories are left out and each section keeps the order of the items.
 */
export function toListRows<T>(
  items: T[],
  grouped: boolean,
  categoryOf: (item: T) => GearCategory,
): ListRow<T>[] {
  const toRow = (item: T): ListRow<T> => ({ type: 'item', item });
  if (!grouped) return items.map(toRow);

  return GEAR_CATEGORIES.flatMap((category) => {
    const section = items.filter((item) => categoryOf(item) === category);
    return section.length === 0
      ? []
      : [{ type: 'header' as const, category }, ...section.map(toRow)];
  });
}
