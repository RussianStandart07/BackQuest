import type { TextStyle } from 'react-native';

export const typography = {
  title: { fontSize: 22, fontWeight: '700' },
  body: { fontSize: 16, fontWeight: '400' },
  button: { fontSize: 16, fontWeight: '600' },
  label: { fontSize: 11, fontWeight: '500' },
} as const satisfies Record<string, TextStyle>;
