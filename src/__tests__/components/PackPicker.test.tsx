import { fireEvent, render, screen } from '@testing-library/react-native';

import { PackPicker } from '@/components/journal/PackPicker';
import { usePackStore } from '@/store/packStore';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
// The icon font cannot be loaded in Jest.
jest.mock('@expo/vector-icons/MaterialCommunityIcons', () => 'Icon');

const pack = (id: number, name: string) => ({
  id,
  name,
  description: null,
  notes: null,
  createdAt: '',
  updatedAt: '',
});

beforeEach(() => {
  usePackStore.setState({ packs: [pack(7, 'Weekend'), pack(9, 'Long trip')] });
});

describe('PackPicker', () => {
  it('lists None first, then the packs', async () => {
    await render(<PackPicker value={null} onChange={jest.fn()} />);

    await fireEvent.press(screen.getByLabelText('Pack: None'));

    const options = screen.getAllByRole('radio');
    expect(options).toHaveLength(3);
    expect(options[0]).toHaveTextContent('None');
    expect(options[0]).toBeChecked();
    expect(options[1]).toHaveTextContent('Weekend');
    expect(options[2]).toHaveTextContent('Long trip');
  });

  it('reports the chosen pack id, or null for None', async () => {
    const onChange = jest.fn();
    await render(<PackPicker value={7} onChange={onChange} />);

    await fireEvent.press(screen.getByLabelText('Pack: Weekend'));
    await fireEvent.press(screen.getByRole('radio', { name: 'Long trip' }));
    expect(onChange).toHaveBeenLastCalledWith(9);

    await fireEvent.press(screen.getByLabelText('Pack: Weekend'));
    await fireEvent.press(screen.getByRole('radio', { name: 'None' }));
    expect(onChange).toHaveBeenLastCalledWith(null);
  });
});
