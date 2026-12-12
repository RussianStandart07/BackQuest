import { initDatabase } from '@/storage/database';

import { useGearStore } from './gearStore';

/** Loads every store from the database. */
async function hydrateAll(): Promise<void> {
  await useGearStore.getState().hydrate();
}

/** Everything that must finish before the first screen is shown. */
export async function bootstrap(): Promise<void> {
  await initDatabase();
  await hydrateAll();
}
