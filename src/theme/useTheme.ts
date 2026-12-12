import { StyleSheet, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';

import { useSettingsStore } from '@/store/settingsStore';

import { darkColors, lightColors, type Palette } from './colors';

/** The palette chosen in the settings. */
export function useTheme(): { dark: boolean; colors: Palette } {
  const dark = useSettingsStore((state) => state.settings.darkMode);
  return { dark, colors: dark ? darkColors : lightColors };
}

type NamedStyles<T> = { [K in keyof T]: ViewStyle | TextStyle | ImageStyle };

/**
 * The themed counterpart of StyleSheet.create: returns a hook that gives the style sheet of the
 * current palette together with the palette. Each sheet is built once per palette.
 */
export function createThemedStyles<T extends NamedStyles<T>>(
  create: (colors: Palette) => T & NamedStyles<T>,
) {
  const sheets = new Map<Palette, Readonly<T>>();

  return function useThemedStyles() {
    const { colors } = useTheme();
    let styles = sheets.get(colors);
    if (!styles) {
      styles = StyleSheet.create<T>(create(colors));
      sheets.set(colors, styles);
    }
    return { styles, colors };
  };
}
