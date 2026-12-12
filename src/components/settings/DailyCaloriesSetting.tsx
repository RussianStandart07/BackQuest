import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/common/Button';
import { TextField } from '@/components/common/TextField';
import { MAX_DAILY_CALORIES, MIN_DAILY_CALORIES } from '@/constants/settings';
import { spacing } from '@/theme/spacing';
import { createThemedStyles } from '@/theme/useTheme';
import { parseCaloriesInput } from '@/utils/settings';

import { SettingModal } from './SettingModal';
import { SettingRow } from './SettingRow';

interface DailyCaloriesSettingProps {
  value: number;
  onChange: (value: number) => void;
}

export function DailyCaloriesSetting({ value, onChange }: DailyCaloriesSettingProps) {
  const { styles } = useStyles();
  /** The text being edited; null while the modal is closed. */
  const [text, setText] = useState<string | null>(null);
  const [error, setError] = useState<string | undefined>(undefined);

  const open = () => {
    setText(String(value));
    setError(undefined);
  };
  const close = () => setText(null);

  const save = () => {
    const calories = parseCaloriesInput(text ?? '');
    if (calories === null) {
      setError(`Enter a whole number from ${MIN_DAILY_CALORIES} to ${MAX_DAILY_CALORIES}.`);
      return;
    }
    onChange(calories);
    close();
  };

  return (
    <>
      <SettingRow label="Daily calories" value={`${value} kcal`} onPress={open} />
      <SettingModal visible={text !== null} title="Daily calories" onClose={close}>
        <TextField
          label="Calories per day (kcal)"
          value={text ?? ''}
          onChangeText={(next) => {
            setText(next);
            setError(undefined);
          }}
          keyboardType="number-pad"
          error={error}
        />
        <View style={styles.actions}>
          <Button label="Cancel" variant="plain" onPress={close} />
          <Button label="Save" onPress={save} />
        </View>
      </SettingModal>
    </>
  );
}

const useStyles = createThemedStyles(() => ({
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
  },
}));
