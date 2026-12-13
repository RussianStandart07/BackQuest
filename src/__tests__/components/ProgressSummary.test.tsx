import { fireEvent, render, screen } from '@testing-library/react-native';

import { JournalScreen } from '@/screens/journal/JournalScreen';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { useJournalStore } from '@/store/journalStore';
import type { JournalEntry } from '@/types';

import { customQuest } from '../helpers/customQuestFixtures';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));

const entry = (id: number, sidequestId: string | null): JournalEntry => ({
  id,
  sidequestId,
  title: `Entry ${id}`,
  questDescription: null,
  mountainRange: null,
  packId: null,
  photoPath: null,
  completedAt: '2026-07-14T09:05:00.000Z',
  latitude: null,
  longitude: null,
  note: null,
});

beforeEach(() => {
  useCustomQuestStore.setState({
    quests: [customQuest({ distanceKm: 12.5, elevationM: 1500, deletedAt: '2026-01-01' })],
  });
});

describe('the progress summary', () => {
  it('shows the totals, whatever the search and filters leave', async () => {
    useJournalStore.setState({ entries: [entry(1, 'q-001'), entry(2, 'c-1'), entry(3, null)] });
    await render(<JournalScreen />);

    const expectTotals = () => {
      expect(screen.getByText('2')).toBeOnTheScreen();
      expect(screen.getByText('≈ 34.5 km')).toBeOnTheScreen();
      expect(screen.getByText('1,500 m')).toBeOnTheScreen();
    };
    expectTotals();

    await fireEvent.press(screen.getByRole('button', { name: 'Standalone' }));
    expectTotals();
    await fireEvent.changeText(screen.getByPlaceholderText('Search journal'), 'nothing');
    expect(screen.getByText('No matches')).toBeOnTheScreen();
    expectTotals();
  });

  it('is hidden without completed sidequests', async () => {
    useJournalStore.setState({ entries: [entry(3, null)] });
    await render(<JournalScreen />);

    expect(screen.queryByTestId('progress-summary')).toBeNull();
  });
});
