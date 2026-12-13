import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { CompleteQuestScreen } from '@/screens/quests/CompleteQuestScreen';
import { completeQuest } from '@/services/completeQuestService';
import { usePackStore } from '@/store/packStore';
import { useQuestStore } from '@/store/questStore';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
jest.mock('@/services/imageService', () => ({
  pickFromCamera: jest.fn(),
  pickFromGallery: jest.fn(async () => ({ uri: 'file:///cache/a.jpg' })),
  recoverPendingPhoto: jest.fn(async () => null),
}));
jest.mock('@/services/locationService', () => ({ getCoordsOrNull: jest.fn(async () => null) }));
jest.mock('@/services/completeQuestService', () => ({
  completeQuest: jest.fn(async () => ({ id: 1, completedAt: '2026-07-14T09:05:00.000Z' })),
}));

// Not focused, so that saving does not try to navigate.
const navigation = { goBack: jest.fn(), isFocused: () => false };

beforeEach(() => {
  jest.clearAllMocks();
  useQuestStore.setState({
    active: { sidequestId: 'q-001', acceptedAt: '2026-07-13T08:00:00.000Z' },
  });
  usePackStore.setState({
    packs: [{ id: 7, name: 'Weekend', description: null, notes: null, createdAt: '', updatedAt: '' }],
  });
});

const renderWithPhoto = async () => {
  const props = { navigation, route: { params: { sidequestId: 'q-001' } } };
  await render(
    <CompleteQuestScreen {...(props as unknown as ComponentProps<typeof CompleteQuestScreen>)} />,
  );
  await fireEvent.press(screen.getByRole('button', { name: 'Add photo' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Choose from gallery' }));
};

const save = () => fireEvent.press(screen.getByRole('button', { name: 'Save' }));

describe('CompleteQuestScreen', () => {
  it('passes no pack by default', async () => {
    await renderWithPhoto();
    expect(screen.getByLabelText('Pack: None')).toBeOnTheScreen();

    await save();

    expect(completeQuest).toHaveBeenCalledWith(expect.objectContaining({ packId: null }));
  });

  it('passes the selected pack', async () => {
    await renderWithPhoto();

    await fireEvent.press(screen.getByLabelText('Pack: None'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Weekend' }));
    await save();

    expect(completeQuest).toHaveBeenCalledWith(expect.objectContaining({ packId: 7 }));
  });
});
