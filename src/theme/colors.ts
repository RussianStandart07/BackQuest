import type { GearCategory } from '@/types';

// Light theme only (DESIGN.md section 5.1).
export const colors = {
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
  /** Neutral greys and teals; category bars use categoryColors instead. */
  segments: ['#1F5F68', '#2A8693', '#3FB3C0', '#90D3DD', '#CBD3D5'],
} as const;

/** One color per gear category, always shown with `colors.text` on top. */
export const categoryColors: Record<GearCategory, string> = {
  Shelter: '#8FBF9F',
  'Sleep System': '#A9B4E0',
  Cooking: '#E8B58F',
  Clothing: '#D9A5B8',
  Electronics: '#E3D08A',
  Backpack: '#C2A68C',
  Other: '#B8C2C4',
};
