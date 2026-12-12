import { SIDEQUEST_POOL } from '@/data/sidequests';
import { pickRandomQuest } from '@/utils/questPicker';

const pool = SIDEQUEST_POOL.slice(0, 5);
/** Evenly spread over 0…1, both ends included. */
const outputs = Array.from({ length: 101 }, (_, i) => i / 100);

describe('pickRandomQuest', () => {
  it('returns an element of the pool, reaching every one', () => {
    const picked = outputs.map((value) => pickRandomQuest(pool, [], () => value));
    for (const quest of picked) expect(pool).toContain(quest);
    expect(new Set(picked).size).toBe(pool.length);
  });

  it('never returns an excluded id', () => {
    const excluded = [pool[0].id, pool[4].id];
    for (const value of outputs) {
      const quest = pickRandomQuest(pool, excluded, () => value);
      expect(pool).toContain(quest);
      expect(excluded).not.toContain(quest?.id);
    }
  });

  it('returns the only quest of a single-quest pool, even when excluded', () => {
    expect(pickRandomQuest([pool[0]], [pool[0].id])).toBe(pool[0]);
  });

  it('returns null for an empty pool', () => {
    expect(pickRandomQuest([], [])).toBeNull();
  });
});
