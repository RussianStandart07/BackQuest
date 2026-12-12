import { openDatabaseAsync } from 'expo-sqlite';

import { migrate } from './migrations';
import type { Db } from './types';

const DATABASE_NAME = 'backquest.db';

/** The single module-level connection shared by all repositories. */
let db: Db | null = null;

/** Opens the connection (once), applies the per-connection PRAGMAs and migrates. */
export async function initDatabase(): Promise<void> {
  db ??= await openDatabaseAsync(DATABASE_NAME);
  await db.execAsync('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
  await migrate(db);
}

export function getDb(): Db {
  if (!db) {
    throw new Error('Database is not initialized. Call initDatabase() first.');
  }
  return db;
}

export function __setDbForTests(testDb: Db): void {
  db = testDb;
}
