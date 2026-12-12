import { OptionPicker } from '@/components/common/OptionPicker';
import { usePackStore } from '@/store/packStore';

/** The picker value that stands for "none". */
const NONE = '';

interface PackPickerProps {
  value: number | null;
  onChange: (packId: number | null) => void;
}

/** A form row for choosing the pack of a journal entry, or none. */
export function PackPicker({ value, onChange }: PackPickerProps) {
  const packs = usePackStore((state) => state.packs);

  return (
    <OptionPicker
      label="Pack"
      value={value === null ? NONE : String(value)}
      options={[NONE, ...packs.map((pack) => String(pack.id))]}
      format={(option) => packs.find((pack) => String(pack.id) === option)?.name ?? 'None'}
      onChange={(option) => onChange(option ? Number(option) : null)}
    />
  );
}
