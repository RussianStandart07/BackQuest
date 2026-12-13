import { initDatabase } from '@/storage/database';

import { useGearStore } from './gearStore';
import { useJournalStore } from './journalStore';
import { usePackStore } from './packStore';
import { useQuestStore } from './questStore';
import { useSettingsStore } from './settingsStore';

/** Loads every store from the database; settings first, as they decide how the rest looks. */
export async function hydrateAll(): Promise<void> {
  await useSettingsStore.getState().hydrate();
  await useGearStore.getState().hydrate();
  await usePackStore.getState().hydrate();
  await useQuestStore.getState().hydrate();
  await useJournalStore.getState().hydrate();
}

/** Everything that must finish before the first screen is shown. */
export async function bootstrap(): Promise<void> {
  await initDatabase();
  await hydrateAll();
}
