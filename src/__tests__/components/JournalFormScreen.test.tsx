import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { JournalFormScreen } from '@/screens/journal/JournalFormScreen';
import { useJournalStore } from '@/store/journalStore';
import { usePackStore } from '@/store/packStore';
import type { JournalEntry } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-image-picker', () => ({ getPendingResultAsync: jest.fn(async () => null) }));
jest.mock('@/storage/photoStorage', () => ({
  resolvePhotoUri: (path: string) => `file:///documents/${path}`,
}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const entry: JournalEntry = {
  id: 4,
  sidequestId: null,
  title: 'Evening walk',
  questDescription: null,
  mountainRange: 'Tribeč',
  packId: 7,
  photoPath: 'journal/a.jpg',
  completedAt: new Date(2026, 6, 14, 9, 5, 42).toISOString(),
  latitude: 48.4,
  longitude: 17.3,
  note: 'Windy',
};

const update = jest.fn(async () => true);
const navigation = { goBack: jest.fn(), isFocused: () => true };

beforeEach(() => {
  jest.clearAllMocks();
  useJournalStore.setState({ entries: [entry], lastError: null, update });
  usePackStore.setState({
    packs: [{ id: 7, name: 'Weekend', description: null, notes: null, createdAt: '', updatedAt: '' }],
  });
});

const renderEdit = () => {
  const props = { navigation, route: { params: { mode: 'edit', entryId: 4 } } };
  return render(
    <JournalFormScreen {...(props as unknown as ComponentProps<typeof JournalFormScreen>)} />,
  );
};

describe('JournalFormScreen in edit mode', () => {
  it('is pre-filled with the entry', async () => {
    await renderEdit();

    expect(screen.getByLabelText('Title*')).toHaveDisplayValue('Evening walk');
    expect(screen.getByLabelText('Date* (YYYY-MM-DD)')).toHaveDisplayValue('2026-07-14');
    expect(screen.getByLabelText('Time* (HH:mm)')).toHaveDisplayValue('09:05');
    expect(screen.getByLabelText('Notes (Optional)')).toHaveDisplayValue('Windy');
    expect(screen.getByLabelText('Linked sidequest: None')).toBeOnTheScreen();
    expect(screen.getByLabelText('Mountain range: Tribeč')).toBeOnTheScreen();
    expect(screen.getByLabelText('Pack: Weekend')).toBeOnTheScreen();
    expect(screen.getByLabelText('Journal photo')).toHaveProp('source', {
      uri: 'file:///documents/journal/a.jpg',
    });
  });

  it('saves an untouched entry without changing any value', async () => {
    await renderEdit();

    await fireEvent.press(screen.getByRole('button', { name: 'Save Entry' }));

    const { id, ...input } = entry;
    expect(update).toHaveBeenCalledWith(id, input, null);
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it('keeps a typed title and drops the mountain range when a sidequest is linked', async () => {
    await renderEdit();

    await fireEvent.press(screen.getByLabelText('Linked sidequest: None'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Ridge Supper (Záruby)' }));
    expect(screen.queryByLabelText(/^Mountain range/)).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: 'Save Entry' }));

    expect(update).toHaveBeenCalledWith(
      4,
      expect.objectContaining({
        sidequestId: 'q-001',
        title: 'Evening walk',
        questDescription: expect.stringContaining('Little Carpathians'),
        mountainRange: null,
        latitude: 48.4,
        longitude: 17.3,
      }),
      null,
    );
  });
});
