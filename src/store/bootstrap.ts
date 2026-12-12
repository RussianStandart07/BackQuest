import { initDatabase } from '@/storage/database';

/** Everything that must finish before the first screen is shown. */
export async function bootstrap(): Promise<void> {
  await initDatabase();
}
