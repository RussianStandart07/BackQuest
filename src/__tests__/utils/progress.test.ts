import { questById } from '@/data/sidequests';
import type { JournalEntry } from '@/types';
import { summarizeProgress } from '@/utils/progress';

import { customQuest } from '../helpers/customQuestFixtures';

const entries = (...ids: (string | null)[]) =>
  ids.map((sidequestId, id) => ({ id, sidequestId }) as JournalEntry);

const custom = [
  customQuest({ id: 'c-1', distanceKm: 0.1, elevationM: 3000 }),
  customQuest({
    id: 'c-2',
    distanceKm: 0.2,
    elevationM: 100,
    deletedAt: '2026-01-01T00:00:00.000Z',
  }),
];
const summarize = (...ids: (string | null)[]) =>
  summarizeProgress(entries(...ids), (id) => questById(id, custom));

describe('summarizeProgress', () => {
  it('counts repeats', () => {
    // q-001: 22 km, 767 m.
    expect(summarize('q-001', 'q-001')).toEqual({ hikes: 2, distanceKm: 44, highestM: 767 });
  });

  it('leaves standalone entries out', () => {
    expect(summarize(null, 'q-001', null)).toEqual({ hikes: 1, distanceKm: 22, highestM: 767 });
  });

  it('includes deleted custom quests and keeps one decimal at most', () => {
    expect(summarize('c-1', 'c-2')).toEqual({ hikes: 2, distanceKm: 0.3, highestM: 3000 });
  });

  it('counts a hike whose quest is unknown, without distance or height', () => {
    expect(summarize('q-999')).toEqual({ hikes: 1, distanceKm: 0, highestM: null });
  });

  it('is empty without completed sidequests', () => {
    expect(summarize()).toBeNull();
    expect(summarize(null)).toBeNull();
  });
});
