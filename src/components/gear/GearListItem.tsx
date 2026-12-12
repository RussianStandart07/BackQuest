import { memo } from 'react';
import { Image, Pressable, Text, View } from 'react-native';

import { photoUri } from '@/services/imageService';
import { useSettingsStore } from '@/store/settingsStore';
import { categoryColors, onCategory } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { GearItem } from '@/types';
import { formatPrice } from '@/utils/price';
import { formatItemWeight } from '@/utils/weight';

interface GearListItemProps {
  item: GearItem;
  onPress: (id: number) => void;
}

export const GearListItem = memo(function GearListItem({ item, onPress }: GearListItemProps) {
  const { styles } = useStyles();
  const format = useSettingsStore((state) => state.settings.weightFormat);
  const currency = useSettingsStore((state) => state.settings.currency);
  const view = useSettingsStore((state) => state.settings.gearView);
  const weight = formatItemWeight(item.weightGrams, format);
  const price = item.price === null ? null : formatPrice(item.price, currency);
  const accent = { borderLeftColor: categoryColors[item.category] };

  if (view === 'compact') {
    return (
      <Pressable
        accessibilityRole="button"
        // The category is only shown as a color, so it is spoken here.
        accessibilityLabel={[item.name, item.category, weight, price].filter(Boolean).join(', ')}
        onPress={() => onPress(item.id)}
        style={[styles.row, accent]}
      >
        <View
          testID="category-color"
          style={[styles.dot, { backgroundColor: categoryColors[item.category] }]}
        />
        <Text numberOfLines={1} style={styles.compactName}>
          {item.name}
        </Text>
        <Text style={styles.weight}>{weight}</Text>
        {price ? <Text style={styles.price}>{price}</Text> : null}
      </Pressable>
    );
  }

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => onPress(item.id)}
      style={[styles.card, accent]}
    >
      {item.photoPath ? (
        <Image
          testID="gear-thumbnail"
          source={{ uri: photoUri(item.photoPath) }}
          resizeMethod="resize"
          style={styles.thumbnail}
        />
      ) : null}
      <View style={styles.info}>
        <Text numberOfLines={2} style={styles.name}>
          {item.name}
        </Text>
        {item.brand ? (
          <Text numberOfLines={1} style={styles.brand}>
            {item.brand}
          </Text>
        ) : null}
        <View
          testID="category-pill"
          style={[styles.pill, { backgroundColor: categoryColors[item.category] }]}
        >
          <Text style={styles.category}>{item.category}</Text>
        </View>
        {item.notes ? (
          <Text numberOfLines={1} style={styles.price}>
            {item.notes}
          </Text>
        ) : null}
      </View>
      <View style={styles.figures}>
        <Text style={styles.weight}>{weight}</Text>
        {price ? <Text style={styles.price}>{price}</Text> : null}
      </View>
    </Pressable>
  );
});

const useStyles = createThemedStyles((colors) => ({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    minHeight: 72,
    padding: spacing.md,
    borderRadius: radius.md,
    borderLeftWidth: 6,
    backgroundColor: colors.itemCard,
    elevation: 2,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    minHeight: 48,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    borderLeftWidth: 6,
    backgroundColor: colors.itemCard,
  },
  dot: {
    width: 12,
    height: 12,
    borderRadius: radius.full,
  },
  compactName: {
    ...typography.button,
    flex: 1,
    color: colors.text,
  },
  thumbnail: {
    width: 64,
    height: 64,
    borderRadius: radius.md,
    backgroundColor: colors.field,
  },
  pill: {
    alignSelf: 'flex-start',
    paddingHorizontal: spacing.sm,
    paddingVertical: 2,
    borderRadius: radius.full,
  },
  category: {
    fontSize: 12,
    fontWeight: '600',
    color: onCategory,
  },
  info: {
    flex: 1,
    gap: spacing.xs,
  },
  name: {
    fontSize: 18,
    fontWeight: '700',
    color: colors.text,
  },
  brand: {
    ...typography.body,
    color: colors.textMuted,
  },
  figures: {
    alignItems: 'flex-end',
    gap: spacing.xs,
  },
  price: {
    fontSize: 14,
    color: colors.textMuted,
  },
  weight: {
    ...typography.body,
    color: colors.text,
  },
}));
