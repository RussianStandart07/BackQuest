import { isSidequest, parseSidequests, SIDEQUEST_POOL } from '@/data/sidequests';
import type { Sidequest } from '@/types';

const countBy = (key: (quest: Sidequest) => string) =>
  SIDEQUEST_POOL.reduce<Record<string, number>>((counts, quest) => {
    counts[key(quest)] = (counts[key(quest)] ?? 0) + 1;
    return counts;
  }, {});

describe('sidequest pool', () => {
  it('has 35 entries with unique ids q-001 to q-035', () => {
    const ids = SIDEQUEST_POOL.map((quest) => quest.id);
    expect(ids).toHaveLength(35);
    expect(new Set(ids).size).toBe(35);
    expect(ids).toEqual(ids.map((_, i) => `q-${String(i + 1).padStart(3, '0')}`));
  });

  it.each(SIDEQUEST_POOL)('$id has valid fields', (quest) => {
    for (const text of [quest.title, quest.description, quest.place!, quest.mountainRange]) {
      expect(text.trim()).not.toBe('');
    }
    expect(['Nature', 'Photography', 'Mindfulness', 'Fitness', 'Exploration', 'Camp Life'])
      .toContain(quest.theme);
    expect(['Easy', 'Medium', 'Hard']).toContain(quest.difficulty);
    expect(['Western & Central', 'Eastern & Southern', 'Higher Ranges']).toContain(quest.region);
    expect(Number.isInteger(quest.elevationM)).toBe(true);
    expect(quest.elevationM).toBeGreaterThan(0);
    expect(quest.distanceKm).toBeGreaterThan(0);
    expect([1, 2, 3]).toContain(quest.days);
    expect(quest.note === null || (quest.note.trim() !== '' && quest.note !== '—')).toBe(true);
  });

  it('has 15 / 9 / 11 quests per region', () => {
    expect(countBy((quest) => quest.region)).toEqual({
      'Western & Central': 15,
      'Eastern & Southern': 9,
      'Higher Ranges': 11,
    });
  });

  it('includes every difficulty', () => {
    expect(Object.keys(countBy((quest) => quest.difficulty)).sort()).toEqual([
      'Easy',
      'Hard',
      'Medium',
    ]);
  });
});

describe('runtime guard', () => {
  const valid = SIDEQUEST_POOL[0];

  it('accepts a valid entry', () => {
    expect(isSidequest(valid)).toBe(true);
  });

  it.each<[string, unknown]>([
    ['not an object', 'q-001'],
    ['null', null],
    ['a blank title', { ...valid, title: ' ' }],
    ['an unknown theme', { ...valid, theme: 'Cooking' }],
    ['an inherited property as difficulty', { ...valid, difficulty: 'toString' }],
    ['an unknown region', { ...valid, region: 'North' }],
    ['a fractional elevation', { ...valid, elevationM: 1.5 }],
    ['a zero distance', { ...valid, distanceKm: 0 }],
    ['four days', { ...valid, days: 4 }],
    ['a missing note', { ...valid, note: undefined }],
  ])('rejects %s', (_, entry) => {
    expect(isSidequest(entry)).toBe(false);
    expect(() => parseSidequests([valid, entry])).toThrow('entry 1');
  });

  it('rejects a pool that is not a list', () => {
    expect(() => parseSidequests({})).toThrow();
  });
});
