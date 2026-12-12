import MaterialCommunityIcons from '@expo/vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { radius, spacing } from '@/theme/spacing';
import { typography } from '@/theme/typography';
import { createThemedStyles } from '@/theme/useTheme';
import type { RootStackParamList } from '@/types';

interface QuickAddMenuProps {
  visible: boolean;
  /** Distance of the menu from the bottom of the window, so that it sits above the tab bar. */
  bottomOffset: number;
  onClose: () => void;
}

export function QuickAddMenu({ visible, bottomOffset, onClose }: QuickAddMenuProps) {
  const { styles, colors } = useStyles();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  const entries = [
    {
      label: 'New pack',
      icon: 'bag-personal',
      onPress: () => navigation.navigate('PackForm', { mode: 'create' }),
    },
    {
      label: 'New gear item',
      icon: 'clipboard-text',
      onPress: () => navigation.navigate('GearForm', { mode: 'create' }),
    },
    {
      label: 'New journal entry',
      icon: 'book-open-variant',
      onPress: () => navigation.navigate('JournalForm', { mode: 'create' }),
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
              onPress={() => {
                onClose();
                onPress();
              }}
              style={styles.entry}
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

const useStyles = createThemedStyles((colors) => ({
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
  label: {
    ...typography.body,
    color: colors.text,
  },
}));
