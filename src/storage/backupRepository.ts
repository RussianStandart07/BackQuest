import type { BackupRow, BackupTables } from '@/types';
import { BACKUP_COLUMNS, BACKUP_TABLE_NAMES } from '@/utils/backup';

import { getDb } from './database';

/** Every row of every table. */
export async function readAllTables(): Promise<BackupTables> {
  const tables = {} as BackupTables;
  for (const name of BACKUP_TABLE_NAMES) {
    const columns = Object.keys(BACKUP_COLUMNS[name]).join(', ');
    tables[name] = await getDb().getAllAsync<BackupRow>(
      `SELECT ${columns} FROM ${name} ORDER BY rowid`,
    );
  }
  return tables;
}

/** Replaces the content of the database, keeping the ids of the rows, or changes nothing. */
export async function replaceAllTables(tables: BackupTables): Promise<void> {
  const db = getDb();
  await db.withTransactionAsync(async () => {
    // Referencing tables first.
    for (const name of [...BACKUP_TABLE_NAMES].reverse()) {
      await db.runAsync(`DELETE FROM ${name}`);
    }
    for (const name of BACKUP_TABLE_NAMES) {
      const columns = Object.keys(BACKUP_COLUMNS[name]);
      const insert = `INSERT INTO ${name} (${columns.join(', ')})
        VALUES (${columns.map(() => '?').join(', ')})`;
      for (const row of tables[name]) {
        await db.runAsync(insert, ...columns.map((column) => row[column]));
      }
    }
    const broken = await db.getAllAsync('PRAGMA foreign_key_check');
    if (broken.length > 0) {
      throw new Error('The backup has broken references.');
    }
  });
}
