import { create } from 'zustand';

import { DEFAULT_SETTINGS } from '@/constants/settings';
import { loadSettings, saveSetting } from '@/storage/settingsRepository';
import type { Settings } from '@/types';
import { readSetting } from '@/utils/settings';

interface SettingsState {
  settings: Settings;
  lastError: string | null;
  hydrate: () => Promise<void>;
  /** Resolves to false, and sets lastError, when nothing was saved. */
  setSetting: <K extends keyof Settings>(key: K, value: Settings[K]) => Promise<boolean>;
}

export const useSettingsStore = create<SettingsState>()((set, get) => {
  const fail = (message: string, error: unknown) => {
    console.error(message, error);
    set({ lastError: message });
    return false;
  };

  return {
    settings: DEFAULT_SETTINGS,
    lastError: null,

    async hydrate() {
      try {
        set({ settings: await loadSettings(), lastError: null });
      } catch (error) {
        fail('Could not load your settings.', error);
        throw error;
      }
    },

    async setSetting(key, value) {
      const message = 'Could not save the setting.';
      const allowed = readSetting(key, value);
      if (allowed === undefined) return fail(message, new Error(`Invalid value for ${key}.`));
      try {
        await saveSetting(key, allowed);
      } catch (error) {
        return fail(message, error);
      }
      set({ settings: { ...get().settings, [key]: allowed }, lastError: null });
      return true;
    },
  };
});
