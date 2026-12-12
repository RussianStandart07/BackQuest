import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { SearchBar } from '@/components/common/SearchBar';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');

function Harness() {
  const [value, setValue] = useState('');
  return <SearchBar value={value} onChangeText={setValue} placeholder="Search gear" />;
}

describe('SearchBar', () => {
  it('shows the typed text and clears it again', async () => {
    await render(<Harness />);
    const input = screen.getByLabelText('Search gear');
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();

    await fireEvent.changeText(input, 'tent');
    expect(input).toHaveDisplayValue('tent');

    await fireEvent.press(screen.getByRole('button', { name: 'Clear search' }));
    expect(input).toHaveDisplayValue('');
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
  });
});
