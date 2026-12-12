import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';

interface QuickAddMenuProps {
  visible: boolean;
  /** Distance of the menu from the bottom of the window, so that it sits above the tab bar. */
  bottomOffset: number;
  onClose: () => void;
}

// Both entries stay disabled until their forms exist (gear in Step 3, packs in Step 4).
const ENTRIES = [
  { label: 'New pack', icon: 'bag-personal' },
  { label: 'New gear item', icon: 'clipboard-text' },
] as const;

export function QuickAddMenu({ visible, bottomOffset, onClose }: QuickAddMenuProps) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <Pressable accessibilityLabel="Close menu" style={styles.backdrop} onPress={onClose} />
      <View pointerEvents="box-none" style={[styles.anchor, { bottom: bottomOffset }]}>
        <View style={styles.menu}>
          {ENTRIES.map(({ label, icon }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityState={{ disabled: true }}
              disabled
              style={[styles.entry, styles.disabled]}
            >
              <MaterialCommunityIcons name={icon} size={22} color={colors.text} />
              <Text style={styles.label}>{label}</Text>
            </Pressable>
          ))}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: 'rgba(21, 39, 43, 0.3)',
  },
  anchor: {
    position: 'absolute',
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  menu: {
    minWidth: 220,
    paddingVertical: spacing.sm,
    borderRadius: radius.md,
    backgroundColor: colors.background,
    elevation: 6,
  },
  entry: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  disabled: {
    opacity: 0.4,
  },
  label: {
    ...typography.body,
    color: colors.text,
  },
});
