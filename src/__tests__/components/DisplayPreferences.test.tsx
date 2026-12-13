import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { DEFAULT_SETTINGS } from '@/constants/settings';
import { GearFormScreen } from '@/screens/gear/GearFormScreen';
import { GearLockerScreen } from '@/screens/gear/GearLockerScreen';
import { PackDetailScreen } from '@/screens/packs/PackDetailScreen';
import { PacksListScreen } from '@/screens/packs/PacksListScreen';
import { SelectGearScreen } from '@/screens/packs/SelectGearScreen';
import { useGearStore } from '@/store/gearStore';
import { usePackStore } from '@/store/packStore';
import { useSettingsStore } from '@/store/settingsStore';
import { darkColors } from '@/theme/colors';
import type { GearCategory, GearItem, PackItem, Settings } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-image-picker', () => ({ getPendingResultAsync: jest.fn(async () => null) }));
jest.mock('@/storage/photoStorage', () => ({
  resolvePhotoUri: (path: string) => `file:///documents/${path}`,
}));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => ({ navigate: jest.fn() }),
}));
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const gear = (
  id: number,
  name: string,
  category: GearCategory,
  extra: Partial<GearItem> = {},
): GearItem => ({
  id,
  name,
  brand: null,
  category,
  weightGrams: 1000,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null,
  price: null,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
  ...extra,
});

const row = (gearItemId: number, isPacked = false): PackItem => ({
  id: gearItemId,
  packId: 7,
  gearItemId,
  isPacked,
  addedAt: '2026-01-01T00:00:00.000Z',
});

const pack = (id: number, name: string, createdAt: string) => ({
  id,
  name,
  description: null,
  notes: null,
  createdAt,
  updatedAt: createdAt,
});

const setItemInPack = jest.fn(async () => true);

const set = (settings: Partial<Settings>) =>
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS, ...settings } });

beforeEach(() => {
  jest.clearAllMocks();
  set({});
  useGearStore.setState({
    items: [
      gear(1, 'Alpine stove', 'Cooking', { price: 100 }),
      gear(2, 'Alpine tent', 'Shelter', {
        brand: 'MSR',
        notes: 'Two person',
        photoPath: 'gear/a.jpg',
      }),
      gear(3, 'Pot', 'Cooking'),
    ],
  });
  usePackStore.setState({
    packs: [pack(7, 'Weekend', '2026-01-01T00:00:00.000Z')],
    rows: [row(1, true), row(2)],
    setItemInPack,
  });
});

const screenProps = <T,>(params: object) =>
  ({ navigation: { goBack: jest.fn() }, route: { params } }) as unknown as T;

const renderDetail = () =>
  render(
    <PackDetailScreen
      {...screenProps<ComponentProps<typeof PackDetailScreen>>({ packId: 7 })}
    />,
  );
const renderSelect = () =>
  render(
    <SelectGearScreen
      {...screenProps<ComponentProps<typeof SelectGearScreen>>({ packId: 7 })}
    />,
  );

const headers = () =>
  screen.queryAllByRole('header', { name: /^(Shelter|Cooking)$/ }).map((node) => node.props.children);

describe('group by category', () => {
  it('has no sections when off', async () => {
    await render(<GearLockerScreen />);

    expect(headers()).toEqual([]);
  });

  it('adds sections to Gear Locker in category order, which search still filters', async () => {
    set({ groupByCategory: true });
    await render(<GearLockerScreen />);

    expect(headers()).toEqual(['Shelter', 'Cooking']);

    await fireEvent.changeText(screen.getByLabelText('Search gear'), 'stove');

    expect(headers()).toEqual(['Cooking']);
    expect(screen.queryByText('Alpine tent')).toBeNull();
  });

  it.each([
    ['Pack Detail', renderDetail],
    ['Select gear', renderSelect],
  ])('adds sections to %s', async (_, renderScreen) => {
    set({ groupByCategory: true });
    await renderScreen();

    expect(headers()).toEqual(['Shelter', 'Cooking']);
    // The tent was added after the stove; its section comes first.
    const names = screen.getAllByText(/^Alpine (stove|tent)$/).map((node) => node.props.children);
    expect(names).toEqual(['Alpine tent', 'Alpine stove']);
  });
});

describe('pinned summary', () => {
  it('keeps the two-page pager in Gear Locker when off', async () => {
    await render(<GearLockerScreen />);

    expect(screen.queryByTestId('pinned-summary')).toBeNull();
    expect(screen.getByText('Weight Summary')).toBeOnTheScreen();
  });

  it('replaces the pager in Gear Locker and counts all gear', async () => {
    set({ pinSummary: true });
    await render(<GearLockerScreen />);

    await fireEvent.changeText(screen.getByLabelText('Search gear'), 'pot');

    expect(screen.getByTestId('pinned-summary')).toBeOnTheScreen();
    expect(screen.getByText('3,000 g (3.00 kg)')).toBeOnTheScreen();
    expect(screen.getByText('Gear value €100.00 · 1 of 3 priced')).toBeOnTheScreen();
    expect(screen.getByTestId('segment-Cooking')).toBeOnTheScreen();
    expect(screen.queryByText('Weight Summary')).toBeNull();
    expect(screen.queryByText('Gear Category Summary')).toBeNull();
  });

  it('shows the total, value and bar once in Pack Detail, above base weight and progress', async () => {
    set({ pinSummary: true });
    await renderDetail();

    expect(screen.getAllByText('Total weight')).toHaveLength(1);
    expect(screen.getAllByText(/Pack value/)).toHaveLength(1);
    expect(screen.getAllByTestId('segment-Shelter')).toHaveLength(1);
    expect(screen.getByTestId('pinned-summary')).toBeOnTheScreen();
    expect(screen.getByText('Base weight')).toBeOnTheScreen();
    expect(screen.getByText('Packed 1/2 · 1,000 g / 2,000 g')).toBeOnTheScreen();
  });
});

describe('gear view', () => {
  it('shows thumbnail, brand, category and notes in the standard view', async () => {
    await render(<GearLockerScreen />);

    expect(screen.getAllByTestId('gear-thumbnail')).toHaveLength(1);
    expect(screen.getByText('MSR')).toBeOnTheScreen();
    expect(screen.getByText('Two person')).toBeOnTheScreen();
    expect(screen.getAllByTestId('category-pill')).toHaveLength(3);
  });

  it('shows one row with color, name, weight and price in the compact view', async () => {
    set({ gearView: 'compact' });
    await render(<GearLockerScreen />);

    expect(screen.queryByTestId('gear-thumbnail')).toBeNull();
    expect(screen.queryByText('MSR')).toBeNull();
    expect(screen.queryByText('Two person')).toBeNull();
    expect(screen.queryByTestId('category-pill')).toBeNull();
    expect(screen.getAllByTestId('category-color')).toHaveLength(3);
    expect(
      screen.getByRole('button', { name: 'Alpine stove, Cooking, 1.00 kg, €100.00' }),
    ).toBeOnTheScreen();
  });
});

describe('packing mode', () => {
  it('removes a row from the pack in edit mode, without checkboxes', async () => {
    set({ packingMode: 'edit' });
    await renderDetail();

    expect(screen.queryByRole('checkbox')).toBeNull();

    await fireEvent.press(screen.getByRole('button', { name: 'Remove Alpine tent from pack' }));

    expect(setItemInPack).toHaveBeenCalledWith(7, 2, false);
    expect(useGearStore.getState().items).toHaveLength(3);
  });

  it('has checkboxes and no remove buttons in checklist mode', async () => {
    await renderDetail();

    expect(screen.getAllByRole('checkbox')).toHaveLength(2);
    expect(screen.queryByRole('button', { name: /^Remove/ })).toBeNull();
  });
});

describe('weight format and currency', () => {
  it('apply to Pack Detail', async () => {
    set({ weightFormat: 'imperial', currency: 'USD' });
    await renderDetail();

    expect(screen.getAllByText('4 lb 6.5 oz')).toHaveLength(2);
    expect(screen.getByText('Packed 1/2 · 2 lb 3.3 oz / 4 lb 6.5 oz')).toBeOnTheScreen();
    expect(screen.getAllByText('2 lb 3.3 oz')).toHaveLength(2);
    expect(screen.getByText('Pack value $100.00 · 1 of 2 priced')).toBeOnTheScreen();
    expect(screen.getByText('$100.00')).toBeOnTheScreen();
  });

  it('apply to pack cards', async () => {
    set({ weightFormat: 'grams' });
    await render(<PacksListScreen />);

    expect(screen.getByText('2 items · base 2,000 g')).toBeOnTheScreen();
  });

  it('label the price field of the form, whose weight input stays in grams', async () => {
    set({ weightFormat: 'imperial', currency: 'CZK' });
    await render(
      <GearFormScreen
        {...screenProps<ComponentProps<typeof GearFormScreen>>({ mode: 'edit', gearId: 1 })}
      />,
    );

    expect(screen.getByLabelText('Price (Kč)')).toHaveDisplayValue('100.00');
    expect(screen.getByLabelText('Weight*')).toHaveDisplayValue('1000');
  });
});

describe('pack order', () => {
  const names = () => screen.getAllByText(/^(Alps|Weekend)$/).map((node) => node.props.children);

  it('is newest first by default and follows the setting', async () => {
    usePackStore.setState({
      packs: [
        pack(7, 'Weekend', '2026-01-01T00:00:00.000Z'),
        pack(8, 'Alps', '2026-02-01T00:00:00.000Z'),
      ],
    });
    await render(<PacksListScreen />);
    expect(names()).toEqual(['Alps', 'Weekend']);

    set({ packOrder: 'heaviest' });
    await screen.rerender(<PacksListScreen />);

    expect(names()).toEqual(['Weekend', 'Alps']);
  });
});

describe('default categories', () => {
  const shown = () =>
    ['Alpine stove', 'Alpine tent', 'Pot'].filter(
      (name) => screen.queryByRole('switch', { name }) !== null,
    );

  it('adds no chip while all seven are selected', async () => {
    await renderSelect();

    expect(screen.queryByRole('button', { name: 'My categories' })).toBeNull();
    expect(screen.getByRole('button', { name: 'All' })).toBeSelected();
  });

  it('opens Select gear on "My categories", keeping the other chips', async () => {
    set({ defaultCategories: ['Shelter'] });
    await renderSelect();

    expect(screen.getByRole('button', { name: 'My categories' })).toBeSelected();
    expect(shown()).toEqual(['Alpine tent']);

    await fireEvent.press(screen.getByRole('button', { name: 'Cooking' }));
    expect(shown()).toEqual(['Alpine stove', 'Pot']);

    await fireEvent.press(screen.getByRole('button', { name: 'All' }));
    expect(shown()).toEqual(['Alpine stove', 'Alpine tent', 'Pot']);
  });
});

describe('dark mode', () => {
  it('colors the screen content with the dark palette', async () => {
    set({ darkMode: true });
    await render(<GearLockerScreen />);

    expect(screen.getByRole('header', { name: 'Gear Locker' })).toHaveStyle({
      color: darkColors.text,
    });
    expect(screen.getByText('MSR')).toHaveStyle({ color: darkColors.textMuted });
  });
});
