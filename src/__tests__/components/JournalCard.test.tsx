import { fireEvent, render, screen } from '@testing-library/react-native';

import { JournalCard } from '@/components/journal/JournalCard';
import type { JournalEntry } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

// imageService imports these native modules.
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-image-picker', () => ({}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');

const entry: JournalEntry = {
  id: 4,
  sidequestId: null,
  title: 'Evening walk',
  questDescription: null,
  mountainRange: null,
  packId: null,
  photoPath: null,
  completedAt: new Date(2026, 6, 14, 9, 5).toISOString(),
  latitude: null,
  longitude: null,
  note: null,
};

describe('JournalCard', () => {
  it('shows a placeholder instead of a missing photo, and offers open and edit', async () => {
    const onPress = jest.fn();
    const onEdit = jest.fn();
    await render(<JournalCard entry={entry} onPress={onPress} onEdit={onEdit} />);

    expect(screen.getByTestId('journal-no-photo')).toBeOnTheScreen();
    expect(screen.queryByTestId('journal-thumbnail')).toBeNull();
    expect(screen.getByText('14 Jul 2026, 09:05')).toBeOnTheScreen();

    await fireEvent.press(screen.getByText('Evening walk'));
    expect(onPress).toHaveBeenCalledWith(4);
    expect(onEdit).not.toHaveBeenCalled();

    await fireEvent.press(screen.getByRole('button', { name: 'Edit Evening walk' }));
    expect(onEdit).toHaveBeenCalledWith(4);
  });
});
