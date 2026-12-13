// Data and photos for the backup tests. Needs the fake file system to be in place.
import { unzipSync, zipSync } from 'fflate';

import type { Db } from '@/storage/types';

import { CACHE, DOCUMENT, files } from './fakeFileSystem';

export const PICKED = `${CACHE}/DocumentPicker/picked.zip`;

/** Binary content that differs per seed, including bytes that look like zip signatures. */
export const photoBytes = (seed: number) =>
  new Uint8Array([0xff, 0xd8, 0x50, 0x4b, 0x07, 0x08, seed, 0, 255, seed]);

export const addPhoto = (path: string, seed: number) =>
  files.set(`${DOCUMENT}/${path}`, photoBytes(seed));

/** Rows in all seven tables, with gaps in the ids, and the photos they reference. */
export async function seedData(db: Db): Promise<void> {
  await db.execAsync(`
    INSERT INTO gear_items VALUES
      (3, 'Tent', 'Hilleberg', 'Shelter', 1200, 'Base Weight', 'Two doors', 'gear/100-aaaa.jpg',
       '2026-01-01T10:00:00.000Z', '2026-01-02T10:00:00.000Z', 499.9),
      (7, 'Stove', NULL, 'Cooking', 90, 'Base Weight', NULL, NULL,
       '2026-01-01T10:00:00.000Z', '2026-01-01T10:00:00.000Z', NULL);
    INSERT INTO packs VALUES
      (4, 'Weekend', 'Short trip', '2026-02-01T10:00:00.000Z', '2026-02-01T10:00:00.000Z',
       'Charge the powerbank');
    INSERT INTO pack_items VALUES
      (11, 4, 3, 1, '2026-02-02T10:00:00.000Z'),
      (12, 4, 7, 0, '2026-02-02T10:00:00.000Z');
    INSERT INTO active_quest VALUES (1, 'q-002', '2026-03-01T10:00:00.000Z');
    INSERT INTO journal_entries VALUES
      (5, 'q-001', 'Ridge Supper', 'Walk the ridge.', NULL, 4, 'journal/200-bbbb.jpg',
       '2026-04-01T18:00:00.000Z', 48.5, 17.3, 'Windy'),
      (6, NULL, 'Kriváň – výstup', NULL, 'Vysoké Tatry', NULL, NULL,
       '2026-05-01T18:00:00.000Z', NULL, NULL, NULL);
    INSERT INTO custom_sidequests VALUES
      (2, 'My ridge', 'Walk it.', 'Home Hills', 'Higher Ranges', 1500, 12.5, 4, 'Hard',
       '2026-01-01T10:00:00.000Z', '2026-01-01T10:00:00.000Z', NULL),
      (8, 'Old walk', 'Gone.', 'Home Hills', 'Higher Ranges', 900, 8, 1, 'Easy',
       '2026-01-01T10:00:00.000Z', '2026-01-01T10:00:00.000Z', '2026-03-01T10:00:00.000Z');
    INSERT INTO settings VALUES ('darkMode', 'true'), ('currency', '"CZK"');
  `);
  addPhoto('gear/100-aaaa.jpg', 1);
  addPhoto('journal/200-bbbb.jpg', 2);
}

type Json = Record<string, any>;

/** The exported archive, changed by `change`, as the bytes of a compressed zip. */
export function rezip(
  archive: Uint8Array,
  change: (entries: Record<string, Uint8Array>, data: Json) => void,
): Uint8Array {
  const entries = unzipSync(archive);
  const data = JSON.parse(new TextDecoder().decode(entries['data.json'])) as Json;
  const original = entries['data.json'];
  change(entries, data);
  // Unless `change` replaced the entry itself, it is written from the changed object.
  if (entries['data.json'] === original) {
    entries['data.json'] = new TextEncoder().encode(JSON.stringify(data));
  }
  return zipSync(entries);
}
