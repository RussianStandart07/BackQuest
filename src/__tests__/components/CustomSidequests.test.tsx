import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { CustomQuestList } from '@/components/quests/CustomQuestList';
import { QuestCard } from '@/components/quests/QuestCard';
import { CustomQuestFormScreen } from '@/screens/quests/CustomQuestFormScreen';
import { SidequestsScreen } from '@/screens/quests/SidequestsScreen';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { useCustomQuestStore } from '@/store/customQuestStore';
import { useQuestStore } from '@/store/questStore';

import { customQuest, questInput } from '../helpers/customQuestFixtures';
import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);
const mockNavigate = jest.fn();
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));

const store = () => useCustomQuestStore.getState();
const navigation = { goBack: jest.fn(), isFocused: () => true };

beforeEach(async () => {
  jest.clearAllMocks();
  const db = createTestDb();
  await migrate(db);
  __setDbForTests(db);
  useCustomQuestStore.setState({ quests: [], lastError: null });
  useQuestStore.setState({ candidate: null, active: null, lastError: null });
});

const renderForm = (params: object) => {
  const props = { navigation, route: { params } };
  return render(
    <CustomQuestFormScreen
      {...(props as unknown as ComponentProps<typeof CustomQuestFormScreen>)}
    />,
  );
};

const press = (name: string) => fireEvent.press(screen.getByRole('button', { name }));
const type = (label: string, text: string) =>
  fireEvent.changeText(screen.getByLabelText(label), text);

async function fillNumbers() {
  await type('Elevation* (m)', '900');
  await type('Distance* (km)', '14,5');
  await type('Duration* (days)', '2');
  await fireEvent.press(screen.getByLabelText('Difficulty*: Choose a difficulty'));
  await fireEvent.press(screen.getByRole('radio', { name: 'Hard' }));
  await type('Description*', 'Go there.');
}

describe('CustomQuestFormScreen', () => {
  it('shows what is missing and saves nothing', async () => {
    await renderForm({ mode: 'create' });

    await press('Save Sidequest');

    expect(screen.getByText('Title is required.')).toBeOnTheScreen();
    expect(screen.getByText('Choose a region.')).toBeOnTheScreen();
    expect(screen.getByText('Choose a difficulty.')).toBeOnTheScreen();
    expect(store().quests).toEqual([]);
  });

  it('suggests catalog ranges and fixes their region', async () => {
    await renderForm({ mode: 'create' });

    await type('Mountain range*', 'mala fat');
    await press('Malá Fatra');

    expect(screen.getByText('Higher Ranges')).toBeOnTheScreen();
    expect(screen.queryByLabelText(/^Region\*/)).toBeNull();

    await type('Title*', 'Fatra walk');
    await fillNumbers();
    await press('Save Sidequest');

    expect(store().quests).toMatchObject([
      {
        title: 'Fatra walk',
        mountainRange: 'Malá Fatra',
        region: 'Higher Ranges',
        distanceKm: 14.5,
        difficulty: 'Hard',
      },
    ]);
    expect(navigation.goBack).toHaveBeenCalled();
  });

  it('asks for the region of any other range', async () => {
    await renderForm({ mode: 'create' });
    await type('Title*', 'Abroad');
    await type('Mountain range*', 'Dolomites');
    await fireEvent.press(screen.getByLabelText('Region*: Choose a region'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Eastern & Southern' }));
    await fillNumbers();

    await press('Save Sidequest');

    expect(store().quests).toMatchObject([
      { mountainRange: 'Dolomites', region: 'Eastern & Southern' },
    ]);
  });

  it('is pre-filled in edit mode and saves the change', async () => {
    await store().create(questInput());
    await renderForm({ mode: 'edit', questId: 'c-1' });

    expect(screen.getByLabelText('Distance* (km)').props.value).toBe('12.5');
    await type('Title*', 'Renamed');
    await press('Save Sidequest');

    expect(store().quests).toMatchObject([{ id: 'c-1', title: 'Renamed' }]);
  });
});

describe('CustomQuestList', () => {
  it('lists only quests that are not deleted', async () => {
    useCustomQuestStore.setState({
      quests: [
        customQuest(),
        customQuest({ id: 'c-2', title: 'Gone', deletedAt: '2026-01-01T00:00:00.000Z' }),
      ],
    });
    const onEdit = jest.fn();
    await render(<CustomQuestList onEdit={onEdit} />);

    expect(screen.getByText('My ridge')).toBeOnTheScreen();
    expect(screen.queryByText('Gone')).toBeNull();
    await press('Edit My ridge');
    expect(onEdit).toHaveBeenCalledWith('c-1');
  });

  it('deletes only after asking', async () => {
    await store().create(questInput());
    await render(<CustomQuestList onEdit={jest.fn()} />);

    await press('Delete My ridge');
    expect(screen.getByText('Delete sidequest?')).toBeOnTheScreen();
    expect(store().quests[0].deletedAt).toBeNull();
    await press('Delete');

    expect(store().quests[0].deletedAt).not.toBeNull();
    expect(screen.queryByText('My ridge')).toBeNull();
  });

  it('does not delete the active quest', async () => {
    useCustomQuestStore.setState({ quests: [customQuest()] });
    useQuestStore.setState({ active: { sidequestId: 'c-1', acceptedAt: '' } });
    await render(<CustomQuestList onEdit={jest.fn()} />);

    await press('Delete My ridge');

    expect(screen.getByText('This quest is active. Abandon it first.')).toBeOnTheScreen();
    expect(screen.queryByText('Delete sidequest?')).toBeNull();
  });
});

describe('Sidequests', () => {
  it('opens the form for a new and for an existing quest', async () => {
    useCustomQuestStore.setState({ quests: [customQuest()] });
    await render(<SidequestsScreen />);

    await press('+ Custom Sidequest');
    await press('Edit My ridge');

    expect(mockNavigate.mock.calls).toEqual([
      ['CustomQuestForm', { mode: 'create' }],
      ['CustomQuestForm', { mode: 'edit', questId: 'c-1' }],
    ]);
  });

  it('shows a custom quest without a place', async () => {
    await render(<QuestCard quest={customQuest()} />);

    expect(screen.getByText('1,500 m')).toBeOnTheScreen();
    expect(screen.getByText('5 days')).toBeOnTheScreen();
    expect(screen.queryByText(/null/)).toBeNull();
  });
});
