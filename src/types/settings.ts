import type { GearCategory } from './gear';

export interface Settings {
  darkMode: boolean;            // false
  groupByCategory: boolean;     // false
  pinSummary: boolean;          // false
  weightFormat: 'metric' | 'grams' | 'imperial';                  // 'metric'
  packOrder: 'alphabetical' | 'heaviest' | 'lightest' | 'newest'; // 'newest'
  gearView: 'standard' | 'compact';                               // 'standard'
  packingMode: 'checklist' | 'edit';                              // 'checklist'
  currency: 'EUR' | 'USD' | 'GBP' | 'CZK';                        // 'EUR'
  defaultCategories: GearCategory[];                              // all 7; never empty
  dailyCalories: number;                                          // 2500; integer 500..10000
}

export type WeightFormat = Settings['weightFormat'];
export type PackOrder = Settings['packOrder'];
export type Currency = Settings['currency'];
