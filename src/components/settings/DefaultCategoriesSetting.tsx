import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useRef, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Button } from '@/components/common/Button';
import { GEAR_CATEGORIES } from '@/constants/gear';
import { categoryColors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { GearCategory } from '@/types';

import { SettingModal } from './SettingModal';
import { SettingRow } from './SettingRow';

interface DefaultCategoriesSettingProps {
  value: GearCategory[];
  /** Settles once the change has been saved or has failed. */
  onChange: (value: GearCategory[]) => Promise<unknown>;
}

/** The categories the hiker usually packs; at least one stays selected. */
export function DefaultCategoriesSetting({ value, onChange }: DefaultCategoriesSettingProps) {
  const { styles, colors } = useStyles();
  const [open, setOpen] = useState(false);

  // `value` only changes after the write, so the next tap has to build on what was last asked for.
  const [pending, setPending] = useState<GearCategory[] | null>(null);
  const latestRequest = useRef(0);
  const selected = pending ?? value;

  const toggle = async (category: GearCategory) => {
    const next = GEAR_CATEGORIES.filter((item) =>
      item === category ? !selected.includes(item) : selected.includes(item),
    );
    const request = ++latestRequest.current;
    setPending(next);
    await onChange(next);
    // After the last write `value` is current, or still the old one if the write failed.
    if (request === latestRequest.current) setPending(null);
  };

  return (
    <>
      <SettingRow
        label="Default categories"
        value={selected.length === GEAR_CATEGORIES.length ? 'All categories' : selected.join(', ')}
        onPress={() => setOpen(true)}
      />
      <SettingModal visible={open} title="Default categories" onClose={() => setOpen(false)}>
        <ScrollView>
          {GEAR_CATEGORIES.map((category) => {
            const checked = selected.includes(category);
            const last = checked && selected.length === 1;
            return (
              <Pressable
                key={category}
                accessibilityRole="checkbox"
                accessibilityLabel={category}
                accessibilityState={{ checked, disabled: last }}
                disabled={last}
                onPress={() => {
                  toggle(category);
                }}
                style={styles.option}
              >
                <View style={[styles.dot, { backgroundColor: categoryColors[category] }]} />
                <Text style={styles.name}>{category}</Text>
                <MaterialCommunityIcons
                  name={checked ? 'checkbox-marked' : 'checkbox-blank-outline'}
                  size={24}
                  color={checked ? colors.primary : colors.textMuted}
                />
              </Pressable>
            );
          })}
        </ScrollView>
        <Button label="Done" variant="plain" onPress={() => setOpen(false)} />
      </SettingModal>
    </>
  );
}

const useStyles = createThemedStyles((colors) => ({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.md,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
  },
  name: {
    ...typography.body,
    flex: 1,
    color: colors.text,
  },
}));
