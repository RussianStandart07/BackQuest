import { Text } from 'react-native';
import { createThemedStyles } from '@/theme/useTheme';


export function SectionHeader({ title }: { title: string }) {
  const { styles } = useStyles();
  return (
    <Text accessibilityRole="header" style={styles.title}>
      {title}
    </Text>
  );
}

const useStyles = createThemedStyles((colors) => ({
  title: {
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: 1.5,
    textTransform: 'uppercase',
    color: colors.textMuted,
  },
}));
