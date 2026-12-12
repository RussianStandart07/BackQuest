import type { GearCategory } from '@/types';

export interface Palette {
  background: string;
  headerPill: string;
  tabBar: string;
  tabActive: string;
  primary: string;
  accent: string;
  text: string;
  textMuted: string;
  cardBorder: string;
  itemCard: string;
  panel: string;
  field: string;
  /** Neutral greys and teals; the last one draws dividers and empty tracks. */
  segments: readonly [string, string, string, string, string];
  /** Error messages and destructive actions. */
  error: string;
  /** Text and icons on the translucent dark overlay of a photo. */
  onOverlay: string;
  /** The round quick add button in the tab bar, and its plus. */
  addButton: string;
  addIcon: string;
  /** The knob of a switch that is off. */
  switchThumb: string;
}

// Components read a palette through useTheme(), never directly (DESIGN.md step 10).
export const lightColors: Palette = {
  background: '#FFFFFF',
  headerPill: '#85BBC6',
  tabBar: '#68ACBA',
  tabActive: '#A0C9D2',
  primary: '#3C8A99',
  accent: '#1F6F7A',
  text: '#15272B',
  textMuted: '#6B7F85',
  cardBorder: '#DDE7E9',
  itemCard: '#E0FBFD',
  panel: '#E4EAEC',
  field: '#F7FBFC',
  segments: ['#1F5F68', '#2A8693', '#3FB3C0', '#90D3DD', '#CBD3D5'],
  error: '#B3261E',
  onOverlay: '#FFFFFF',
  addButton: '#FFFFFF',
  addIcon: '#68ACBA',
  switchThumb: '#FFFFFF',
};

export const darkColors: Palette = {
  background: '#101B1F',
  headerPill: '#2F5F69',
  tabBar: '#24505A',
  tabActive: '#3C7380',
  primary: '#5BB3C2',
  accent: '#8FD6E0',
  text: '#E6F2F4',
  textMuted: '#93ABB1',
  cardBorder: '#27383E',
  itemCard: '#17303A',
  panel: '#1C2A30',
  field: '#16252B',
  segments: ['#1F5F68', '#2A8693', '#3FB3C0', '#90D3DD', '#27383E'],
  error: '#F2B8B5',
  onOverlay: '#FFFFFF',
  addButton: '#E6F2F4',
  addIcon: '#24505A',
  switchThumb: '#93ABB1',
};

/** One color per gear category, the same in both themes, always with `onCategory` on top. */
export const categoryColors: Record<GearCategory, string> = {
  Shelter: '#8FBF9F',
  'Sleep System': '#A9B4E0',
  Cooking: '#E8B58F',
  Clothing: '#D9A5B8',
  Electronics: '#E3D08A',
  Backpack: '#C2A68C',
  Other: '#B8C2C4',
};

/** Text on a category color. */
export const onCategory = '#15272B';

/** The track behind a category bar in the gear summary, white in both themes. */
export const categoryTrack = '#FFFFFF';
