import { render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { JournalDetailScreen } from '@/screens/journal/JournalDetailScreen';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { useGearStore } from '@/store/gearStore';
import { useJournalStore } from '@/store/journalStore';
import { usePackStore } from '@/store/packStore';
import type { JournalEntry } from '@/types';

import { customQuest } from '../helpers/customQuestFixtures';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
jest.mock('@/services/imageService', () => ({ photoUri: (path: string) => `file:///${path}` }));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const entry = (changes: Partial<JournalEntry>): JournalEntry => ({
  id: 1,
  sidequestId: null,
  title: 'My hike',
  questDescription: null,
  mountainRange: null,
  packId: null,
  photoPath: null,
  completedAt: '2026-07-14T09:05:00.000Z',
  latitude: null,
  longitude: null,
  note: null,
  ...changes,
});

const renderEntry = (value: JournalEntry) => {
  useJournalStore.setState({ entries: [value] });
  const props = { navigation: {}, route: { params: { entryId: 1 } } };
  return render(
    <JournalDetailScreen {...(props as unknown as ComponentProps<typeof JournalDetailScreen>)} />,
  );
};

beforeEach(() => {
  useCustomQuestStore.setState({
    quests: [
      customQuest({
        title: 'Old trip',
        mountainRange: 'Malá Fatra',
        region: 'Western & Central',
        elevationM: 1709,
        distanceKm: 12.5,
        days: 2,
        difficulty: 'Hard',
        deletedAt: '2026-01-01',
      }),
    ],
  });
  useGearStore.setState({
    items: [
      {
        id: 1,
        name: 'Tent',
        brand: null,
        category: 'Shelter',
        weightGrams: 1200,
        weightClass: 'Base Weight',
        notes: null,
        photoPath: null,
        price: null,
        createdAt: '',
        updatedAt: '',
      },
    ],
  });
  usePackStore.setState({
    packs: [{ id: 7, name: 'Weekend', description: null, notes: null, createdAt: '', updatedAt: '' }],
    rows: [{ id: 1, packId: 7, gearItemId: 1, isPacked: false, addedAt: '' }],
  });
});

describe('JournalDetailScreen', () => {
  it('shows every saved detail, the quest metrics and the pack with its weight', async () => {
    await renderEntry(
      entry({
        sidequestId: 'c-1',
        questDescription: 'Up and over.',
        packId: 7,
        photoPath: 'journal/a.jpg',
        latitude: 49.1,
        longitude: 19.06,
        note: 'Windy at the top.',
      }),
    );

    for (const label of [
      'Sidequest: Old trip',
      'Difficulty: Hard',
      'Mountain range: Malá Fatra',
      'Region: Western & Central',
      'Elevation: 1,709 m',
      'Distance: ≈ 12.5 km',
      'Duration: 2 days',
      'Coordinates: 49.10000, 19.06000',
      'Pack: Weekend · 1,200 g (1.20 kg)',
    ]) {
      expect(screen.getByLabelText(label)).toBeOnTheScreen();
    }
    expect(screen.getByLabelText(/^Date: /)).toBeOnTheScreen();
    expect(screen.getByText('Up and over.')).toBeOnTheScreen();
    expect(screen.getByText('Windy at the top.')).toBeOnTheScreen();
    expect(screen.getByLabelText('Journal photo')).toBeOnTheScreen();
  });

  it('leaves out what is empty', async () => {
    await renderEntry(entry({}));

    expect(screen.getByLabelText(/^Date: /)).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^(Sidequest|Pack|Distance|Elevation|Duration|Region)/)).toBeNull();
    expect(screen.queryByLabelText('Journal photo')).toBeNull();
  });
});
