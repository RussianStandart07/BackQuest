import { fireEvent, render, screen } from '@testing-library/react-native';
import type { ComponentProps } from 'react';

import { GearFormScreen } from '@/screens/gear/GearFormScreen';
import { useGearStore } from '@/store/gearStore';
import type { GearItem } from '@/types';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () => ({}));
jest.mock('expo-image-picker', () => ({ getPendingResultAsync: jest.fn(async () => null) }));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');
jest.mock('react-native-safe-area-context', () =>
  jest.requireActual('react-native-safe-area-context/jest/mock').default,
);

const item: GearItem = {
  id: 4,
  name: 'Tent',
  brand: null,
  category: 'Shelter',
  weightGrams: 1200,
  weightClass: 'Base Weight',
  notes: null,
  photoPath: null,
  price: 149.9,
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
};

const add = jest.fn(async () => true);
const update = jest.fn(async () => true);
const navigation = { goBack: jest.fn(), isFocused: () => true };

beforeEach(() => {
  jest.clearAllMocks();
  useGearStore.setState({ items: [item], lastError: null, add, update });
});

const renderForm = (params: { mode: 'create' } | { mode: 'edit'; gearId: number }) => {
  const props = { navigation, route: { params } };
  return render(
    <GearFormScreen {...(props as unknown as ComponentProps<typeof GearFormScreen>)} />,
  );
};

const price = () => screen.getByLabelText('Price (€)');
const save = () => fireEvent.press(screen.getByRole('button', { name: 'Save Item' }));

async function fillRequired() {
  await fireEvent.changeText(screen.getByLabelText('Item Name*'), 'Stove');
  await fireEvent.changeText(screen.getByLabelText('Weight*'), '450');
}

describe('GearFormScreen price', () => {
  it('saves a decimal price', async () => {
    await renderForm({ mode: 'create' });
    expect(price()).toHaveProp('keyboardType', 'decimal-pad');

    await fillRequired();
    await fireEvent.changeText(price(), '149,90');
    await save();

    expect(add).toHaveBeenCalledWith(expect.objectContaining({ price: 149.9 }), null);
  });

  it('shows an error for a negative price and saves nothing until it is changed', async () => {
    await renderForm({ mode: 'create' });

    await fillRequired();
    await fireEvent.changeText(price(), '-1');
    await save();

    expect(screen.getByText('Enter a price such as 149.90.')).toBeOnTheScreen();
    expect(add).not.toHaveBeenCalled();

    await fireEvent.changeText(price(), '1');
    expect(screen.queryByText('Enter a price such as 149.90.')).toBeNull();
  });

  it('pre-fills two decimals and removes the price when the field is cleared', async () => {
    await renderForm({ mode: 'edit', gearId: 4 });
    expect(price()).toHaveDisplayValue('149.90');

    await fireEvent.changeText(price(), '');
    await save();

    expect(update).toHaveBeenCalledWith(4, expect.objectContaining({ price: null }), null);
  });
});
