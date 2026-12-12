import { fireEvent, render, screen } from '@testing-library/react-native';
import { useState } from 'react';

import { FilterChips } from '@/components/common/FilterChips';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));

const chips = [{ value: 'All' }, { value: 'Cooking', color: '#E8B58F' }];

function Harness() {
  const [value, setValue] = useState('All');
  return <FilterChips chips={chips} value={value} onChange={setValue} />;
}

describe('FilterChips', () => {
  it('selects exactly one chip', async () => {
    await render(<Harness />);
    const all = screen.getByRole('button', { name: 'All' });
    const cooking = screen.getByRole('button', { name: 'Cooking' });
    expect(all).toBeSelected();
    expect(cooking).not.toBeSelected();

    await fireEvent.press(cooking);

    expect(cooking).toBeSelected();
    expect(all).not.toBeSelected();
  });

  it('shows a color dot only for chips that have a color', async () => {
    await render(<Harness />);

    expect(screen.getByTestId('chip-dot-Cooking')).toHaveStyle({ backgroundColor: '#E8B58F' });
    expect(screen.queryByTestId('chip-dot-All')).toBeNull();
  });
});
