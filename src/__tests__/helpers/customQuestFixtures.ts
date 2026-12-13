import type { CustomQuestInput, CustomSidequest } from '@/types';

export const questInput = (changes: Partial<CustomQuestInput> = {}): CustomQuestInput => ({
  title: 'My ridge',
  description: 'Walk my favourite ridge.',
  mountainRange: 'Home Hills',
  region: 'Higher Ranges',
  elevationM: 1500,
  distanceKm: 12.5,
  days: 5,
  difficulty: 'Medium',
  ...changes,
});

export const customQuest = (changes: Partial<CustomSidequest> = {}): CustomSidequest => ({
  ...questInput(),
  id: 'c-1',
  custom: true,
  theme: null,
  place: null,
  note: null,
  deletedAt: null,
  ...changes,
});
