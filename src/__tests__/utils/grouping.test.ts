import type { GearCategory } from '@/types';
import { toListRows } from '@/utils/grouping';

const items: { name: string; category: GearCategory }[] = [
  { name: 'Pot', category: 'Cooking' },
  { name: 'Bag', category: 'Backpack' },
  { name: 'Stove', category: 'Cooking' },
  { name: 'Tent', category: 'Shelter' },
];

const labels = (grouped: boolean) =>
  toListRows(items, grouped, (item) => item.category).map((row) =>
    row.type === 'header' ? `# ${row.category}` : row.item.name,
  );

describe('toListRows', () => {
  it('keeps the list as it is when not grouped', () => {
    expect(labels(false)).toEqual(['Pot', 'Bag', 'Stove', 'Tent']);
  });

  it('groups in category order, without empty sections, keeping the item order', () => {
    expect(labels(true)).toEqual([
      '# Shelter', 'Tent', '# Cooking', 'Pot', 'Stove', '# Backpack', 'Bag',
    ]);
  });

  it('gives no rows for no items', () => {
    expect(toListRows([], true, () => 'Other')).toEqual([]);
  });
});
