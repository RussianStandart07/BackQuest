import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { GEAR_CATEGORIES } from '@/constants/gear';
import { DEFAULT_SETTINGS } from '@/constants/settings';
import { GearLockerScreen } from '@/screens/gear/GearLockerScreen';
import { JournalScreen } from '@/screens/journal/JournalScreen';
import { PacksListScreen } from '@/screens/packs/PacksListScreen';
import { SidequestsScreen } from '@/screens/quests/SidequestsScreen';
import { SettingsScreen } from '@/screens/settings/SettingsScreen';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import { loadSettings } from '@/storage/settingsRepository';
import { useSettingsStore } from '@/store/settingsStore';
import { darkColors, lightColors } from '@/theme/colors';

import { createTestDb } from '../helpers/testDb';

const mockNavigate = jest.fn();
let db: ReturnType<typeof createTestDb>;

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-image-picker', () => ({}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: mockNavigate }),
}));
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

beforeEach(async () => {
  jest.clearAllMocks();
  db = createTestDb();
  __setDbForTests(db);
  await migrate(db);
  useSettingsStore.setState({ settings: DEFAULT_SETTINGS, lastError: null });
});

const renderSettings = () => {
  const props = { navigation: { goBack: jest.fn() }, route: {} };
  return render(
    <SettingsScreen {...(props as unknown as ComponentProps<typeof SettingsScreen>)} />,
  );
};

const settings = () => useSettingsStore.getState().settings;
const press = (name: string | RegExp, role: 'button' | 'radio' | 'checkbox' = 'button') =>
  fireEvent.press(screen.getByRole(role, { name }));

describe('the Settings pill', () => {
  it.each([
    ['My Packs', PacksListScreen],
    ['Gear Locker', GearLockerScreen],
    ['Sidequests', SidequestsScreen],
    ['Journal', JournalScreen],
  ])('opens Settings from %s', async (_, TabScreen) => {
    await render(<TabScreen />);

    await press('Settings');

    expect(mockNavigate).toHaveBeenCalledWith('Settings');
  });
});

describe('SettingsScreen', () => {
  it('has a back header, the three cards and no data card yet', async () => {
    await renderSettings();

    expect(screen.getByRole('header', { name: 'Settings' })).toBeOnTheScreen();
    expect(screen.getByRole('button', { name: 'Go back' })).toBeOnTheScreen();
    expect(screen.queryByRole('button', { name: 'Settings' })).toBeNull();
    expect(screen.getByText('Units & display')).toBeOnTheScreen();
    expect(screen.getByText('Defaults')).toBeOnTheScreen();
    expect(screen.queryByText(/backup/i)).toBeNull();
    for (const label of [
      'Weight format: Metric (g / kg)',
      'Pack order: Newest first',
      'Gear view: Standard',
      'Packing mode: Checklist',
      'Currency: EUR (€)',
      'Default categories: All categories',
      'Daily calories: 2500 kcal',
    ]) {
      expect(screen.getByLabelText(label)).toBeOnTheScreen();
    }
  });

  it.each([
    ['Dark mode', 'darkMode'],
    ['Group gear by category', 'groupByCategory'],
    ['Pin summary cards', 'pinSummary'],
  ] as const)('writes the %s toggle', async (label, key) => {
    await renderSettings();

    await fireEvent(screen.getByRole('switch', { name: label }), 'valueChange', true);

    await waitFor(() => expect(settings()[key]).toBe(true));
    expect((await loadSettings())[key]).toBe(true);
    expect(screen.getByRole('switch', { name: label })).toHaveProp('value', true);
  });

  it('follows dark mode itself', async () => {
    await renderSettings();
    expect(screen.getByText('Dark mode')).toHaveStyle({ color: lightColors.text });

    await fireEvent(screen.getByRole('switch', { name: 'Dark mode' }), 'valueChange', true);

    await waitFor(() =>
      expect(screen.getByText('Dark mode')).toHaveStyle({ color: darkColors.text }),
    );
  });

  it.each([
    ['Weight format: Metric (g / kg)', 'Imperial (lb / oz)', 'weightFormat', 'imperial'],
    ['Pack order: Newest first', 'Heaviest first', 'packOrder', 'heaviest'],
    ['Gear view: Standard', 'Compact', 'gearView', 'compact'],
    ['Packing mode: Checklist', 'Edit', 'packingMode', 'edit'],
    ['Currency: EUR (€)', 'CZK (Kč)', 'currency', 'CZK'],
  ] as const)('writes the choice made in "%s"', async (row, option, key, value) => {
    await renderSettings();

    await fireEvent.press(screen.getByLabelText(row));
    await press(option, 'radio');

    await waitFor(() => expect(settings()[key]).toBe(value));
    expect((await loadSettings())[key]).toBe(value);
  });

  it('writes the default categories and keeps at least one', async () => {
    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, defaultCategories: ['Shelter', 'Cooking'] },
    });
    await renderSettings();

    await fireEvent.press(screen.getByLabelText('Default categories: Shelter, Cooking'));
    await press('Cooking', 'checkbox');

    await waitFor(() => expect(settings().defaultCategories).toEqual(['Shelter']));
    expect((await loadSettings()).defaultCategories).toEqual(['Shelter']);
    expect(screen.getByRole('checkbox', { name: 'Shelter' })).toBeDisabled();
  });

  /** Keeps every write unsaved until the returned function is called. */
  const holdWrites = () => {
    const run = db.runAsync.bind(db);
    let release = () => {};
    const released = new Promise<void>((resolve) => {
      release = resolve;
    });
    jest.spyOn(db, 'runAsync').mockImplementation(async (sql, ...params) => {
      await released;
      return run(sql, ...params);
    });
    return release;
  };

  it('keeps both category changes made before the first one is saved', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByLabelText('Default categories: All categories'));
    const release = holdWrites();

    await press('Shelter', 'checkbox');
    await press('Cooking', 'checkbox');

    expect(screen.getByRole('checkbox', { name: 'Shelter' })).not.toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Cooking' })).not.toBeChecked();
    release();

    const expected = GEAR_CATEGORIES.filter((item) => item !== 'Shelter' && item !== 'Cooking');
    await waitFor(() => expect(settings().defaultCategories).toEqual(expected));
    expect((await loadSettings()).defaultCategories).toEqual(expected);
  });

  it('keeps the last category selected while an earlier change is being saved', async () => {
    useSettingsStore.setState({
      settings: { ...DEFAULT_SETTINGS, defaultCategories: ['Shelter', 'Cooking'] },
    });
    await renderSettings();
    await fireEvent.press(screen.getByLabelText('Default categories: Shelter, Cooking'));
    const release = holdWrites();

    await press('Shelter', 'checkbox');

    expect(screen.getByRole('checkbox', { name: 'Cooking' })).toBeDisabled();
    release();
    await waitFor(() => expect(settings().defaultCategories).toEqual(['Cooking']));
    expect(useSettingsStore.getState().lastError).toBeNull();
  });

  it('shows the saved categories again when a change cannot be saved', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => {});
    jest.spyOn(db, 'runAsync').mockRejectedValue(new Error('disk full'));
    await renderSettings();
    await fireEvent.press(screen.getByLabelText('Default categories: All categories'));

    await press('Shelter', 'checkbox');

    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Shelter' })).toBeChecked());
    expect(screen.getByText('Could not save the setting.')).toBeOnTheScreen();
  });

  it('writes a valid number of daily calories and rejects others', async () => {
    await renderSettings();
    await fireEvent.press(screen.getByLabelText('Daily calories: 2500 kcal'));
    const field = screen.getByLabelText('Calories per day (kcal)');

    await fireEvent.changeText(field, '400');
    await press('Save');

    expect(screen.getByText('Enter a whole number from 500 to 10000.')).toBeOnTheScreen();
    expect(settings().dailyCalories).toBe(2500);

    await fireEvent.changeText(field, '3200');
    await press('Save');

    await waitFor(() => expect(settings().dailyCalories).toBe(3200));
    expect((await loadSettings()).dailyCalories).toBe(3200);
  });
});
