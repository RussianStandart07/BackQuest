import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useState } from 'react';
import { Image, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';

interface PhotoPickerHeaderProps {
  /** Photo to show, or null for the placeholder. */
  uri: string | null;
  /** Accessibility label of the shown photo. */
  imageLabel?: string;
  onCamera: () => void;
  onGallery: () => void;
  onRemove: () => void;
}

/** Photo area of a form, with the choices for changing the photo. */
export function PhotoPickerHeader({
  uri,
  imageLabel = 'Item photo',
  onCamera,
  onGallery,
  onRemove,
}: PhotoPickerHeaderProps) {
  const { styles, colors } = useStyles();
  const [open, setOpen] = useState(false);
  const insets = useSafeAreaInsets();
  const buttonLabel = uri ? 'Change photo' : 'Add photo';

  const entries = [
    { label: 'Take photo', icon: 'camera', onPress: onCamera },
    { label: 'Choose from gallery', icon: 'image', onPress: onGallery },
    ...(uri ? [{ label: 'Remove photo', icon: 'delete', onPress: onRemove } as const] : []),
  ] as const;

  return (
    <View style={styles.area}>
      {uri ? (
        <Image
          accessibilityLabel={imageLabel}
          source={{ uri }}
          resizeMode="contain"
          style={styles.image}
        />
      ) : (
        <MaterialCommunityIcons name="image-outline" size={64} color={colors.textMuted} />
      )}
      <Pressable accessibilityRole="button" onPress={() => setOpen(true)} style={styles.change}>
        <MaterialCommunityIcons name="camera-outline" size={20} color={colors.onOverlay} />
        <Text style={styles.changeLabel}>{buttonLabel}</Text>
      </Pressable>

      <Modal
        visible={open}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={() => setOpen(false)}
      >
        <Pressable
          accessibilityLabel="Close menu"
          style={styles.backdrop}
          onPress={() => setOpen(false)}
        />
        <View style={[styles.sheet, { paddingBottom: insets.bottom + spacing.md }]}>
          {entries.map(({ label, icon, onPress }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              onPress={() => {
                setOpen(false);
                onPress();
              }}
              style={styles.entry}
            >
              <MaterialCommunityIcons name={icon} size={24} color={colors.text} />
              <Text style={styles.entryLabel}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </Modal>
    </View>
  );
}

const useStyles = createThemedStyles((colors) => ({
  area: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: radius.lg,
    backgroundColor: colors.field,
  },
  image: {
    ...StyleSheet.absoluteFill,
  },
  change: {
    position: 'absolute',
    right: spacing.md,
    bottom: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
    borderRadius: radius.md,
    backgroundColor: 'rgba(21, 39, 43, 0.6)',
  },
  changeLabel: {
    ...typography.button,
    color: colors.onOverlay,
  },
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(21, 39, 43, 0.3)',
  },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: spacing.md,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    backgroundColor: colors.background,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.lg,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
  entryLabel: {
    ...typography.body,
    color: colors.text,
  },
}));
