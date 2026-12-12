import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { colors } from '@/theme/colors';
import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import type { RootStackParamList } from '@/types';

interface QuickAddMenuProps {
  visible: boolean;
  /** Distance of the menu from the bottom of the window, so that it sits above the tab bar. */
  bottomOffset: number;
  onClose: () => void;
}

export function QuickAddMenu({ visible, bottomOffset, onClose }: QuickAddMenuProps) {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  // An entry without an action is shown disabled: the pack form does not exist yet (Step 4).
  const entries = [
    { label: 'New pack', icon: 'bag-personal', onPress: undefined },
    {
      label: 'New gear item',
      icon: 'clipboard-text',
      onPress: () => navigation.navigate('GearForm', { mode: 'create' }),
    },
  ] as const;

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
          {entries.map(({ label, icon, onPress }) => (
            <Pressable
              key={label}
              accessibilityRole="button"
              accessibilityState={{ disabled: !onPress }}
              disabled={!onPress}
              onPress={() => {
                onClose();
                onPress?.();
              }}
              style={[styles.entry, !onPress && styles.disabled]}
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
