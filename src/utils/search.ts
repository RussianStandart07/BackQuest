import type { GearCategory, GearItem, Pack, WeightClass } from '@/types';

/** Lower case without diacritics, so that "krivan" finds "Kriváň". */
export function normalizeText(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

/** Whether every word of the query appears in one of the fields. A blank query matches. */
export function matchesQuery(query: string, ...fields: (string | null | undefined)[]): boolean {
  // The line break keeps a word from matching across two fields.
  const haystack = normalizeText(fields.filter(Boolean).join('\n'));
  return normalizeText(query)
    .split(/\s+/)
    .every((word) => haystack.includes(word));
}

export interface GearFilters {
  query: string;
  category: GearCategory | 'All';
  weightClass: WeightClass | 'All';
}

export function filterGear(items: GearItem[], filters: GearFilters): GearItem[] {
  const { query, category, weightClass } = filters;
  return items.filter(
    (item) =>
      (category === 'All' || item.category === category) &&
      (weightClass === 'All' || item.weightClass === weightClass) &&
      matchesQuery(query, item.name, item.brand, item.notes),
  );
}

/** Searches name and description. Takes anything that carries a pack, such as a pack summary. */
export function filterPacks<T extends { pack: Pick<Pack, 'name' | 'description'> }>(
  entries: T[],
  query: string,
): T[] {
  return entries.filter(({ pack }) => matchesQuery(query, pack.name, pack.description));
}
