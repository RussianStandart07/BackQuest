import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { unzipSync } from 'fflate';

import { applyImport, discardImport, exportBackup, prepareImport } from '@/services/backupService';
import { readAllTables } from '@/storage/backupRepository';
import { __setDbForTests } from '@/storage/database';
import { migrate } from '@/storage/migrations';
import type { BackupTables } from '@/types';
import { listZipEntries } from '@/utils/zip';

import { addPhoto, photoBytes, PICKED, rezip, seedData } from '../helpers/backupFixtures';
import { CACHE, disk, DOCUMENT, files, resetFileSystem } from '../helpers/fakeFileSystem';
import { createTestDb } from '../helpers/testDb';

jest.mock('expo-sqlite', () => ({ openDatabaseAsync: jest.fn() }));
jest.mock('expo-file-system', () =>
  jest.requireActual('../helpers/fakeFileSystem'),
);
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock('expo-document-picker', () => ({ getDocumentAsync: jest.fn() }));

const shareAsync = jest.mocked(Sharing.shareAsync);
const getDocumentAsync = jest.mocked(DocumentPicker.getDocumentAsync);

let db: ReturnType<typeof createTestDb>;

async function useEmptyDatabase(): Promise<void> {
  db = createTestDb();
  __setDbForTests(db);
  await migrate(db);
}

beforeEach(async () => {
  jest.clearAllMocks();
  jest.restoreAllMocks();
  jest.spyOn(console, 'error').mockImplementation(() => {});
  resetFileSystem();
  await useEmptyDatabase();
});

/** Exports and returns the bytes of the shared file. */
async function exported(): Promise<Uint8Array> {
  await exportBackup();
  return files.get(shareAsync.mock.lastCall![0])!;
}

function pick(archive: Uint8Array): void {
  files.set(PICKED, archive);
  getDocumentAsync.mockResolvedValue({
    canceled: false,
    assets: [{ uri: PICKED, name: 'backup.zip', lastModified: 0 }],
  });
}

const storedPhotos = () =>
  [...files.keys()].filter((uri) => uri.startsWith(`${DOCUMENT}/`)).sort();
const staged = () => [...files.keys()].filter((uri) => uri.startsWith(`${CACHE}/restore/`));

/** The rows with every photo path replaced by the bytes behind it. */
function withPhotoContent(tables: BackupTables) {
  const resolve = (rows: BackupTables['packs']) =>
    rows.map((row) => ({
      ...row,
      photo_path:
        row.photo_path === null ? null : [...(files.get(`${DOCUMENT}/${row.photo_path}`) ?? [])],
    }));
  return {
    ...tables,
    gear_items: resolve(tables.gear_items),
    journal_entries: resolve(tables.journal_entries),
  };
}

describe('export', () => {
  it('writes a dated zip with all tables and the photos stored uncompressed', async () => {
    await seedData(db);

    const result = await exportBackup();

    expect(result).toEqual({ missingPhotos: 0 });
    const [uri, options] = shareAsync.mock.lastCall!;
    expect(uri).toMatch(/^file:\/\/\/cache\/BackQuest-backup-\d{4}-\d{2}-\d{2}\.zip$/);
    expect(options).toMatchObject({ mimeType: 'application/zip' });
    const archive = files.get(uri)!;
    const contents = unzipSync(archive);
    expect(Object.keys(contents).sort()).toEqual([
      'data.json',
      'photos/gear/100-aaaa.jpg',
      'photos/journal/200-bbbb.jpg',
    ]);
    expect([...contents['photos/gear/100-aaaa.jpg']]).toEqual([...photoBytes(1)]);
    const entries = listZipEntries(
      (offset, length) => archive.slice(offset, offset + length),
      archive.length,
    );
    expect(entries.filter((entry) => entry.name !== 'data.json').map((e) => e.method)).toEqual([
      0, 0,
    ]);
    const data = JSON.parse(new TextDecoder().decode(contents['data.json']));
    expect(data).toMatchObject({ format: 'backquest-backup', formatVersion: 1, schemaVersion: 6 });
    expect(data.tables).toEqual(await readAllTables());
  });

  it('exports a missing photo as null and counts it', async () => {
    await seedData(db);
    files.delete(`${DOCUMENT}/journal/200-bbbb.jpg`);

    expect(await exportBackup()).toEqual({ missingPhotos: 1 });

    const contents = unzipSync(files.get(shareAsync.mock.lastCall![0])!);
    const data = JSON.parse(new TextDecoder().decode(contents['data.json']));
    expect(data.tables.journal_entries[0].photo_path).toBeNull();
    expect(Object.keys(contents)).not.toContain('photos/journal/200-bbbb.jpg');
  });

  it('replaces an earlier backup file in the cache', async () => {
    files.set(`${CACHE}/BackQuest-backup-2020-01-01.zip`, new Uint8Array([1]));

    await exportBackup();

    expect([...files.keys()]).toEqual([shareAsync.mock.lastCall![0]]);
  });

  it('leaves no partial file when a photo cannot be read', async () => {
    await seedData(db);
    const { File } = jest.requireMock('expo-file-system');
    jest.spyOn(File.prototype, 'bytes').mockRejectedValue(new Error('read error'));

    await expect(exportBackup()).rejects.toThrow('read error');

    expect([...files.keys()].filter((uri) => uri.startsWith(CACHE))).toEqual([]);
    expect(shareAsync).not.toHaveBeenCalled();
  });

  it('refuses when there is not enough space', async () => {
    disk.free = 1000;

    await expect(exportBackup()).rejects.toThrow('not enough free space');
  });
});

describe('import', () => {
  it('restores identical rows and photos into an empty database', async () => {
    await seedData(db);
    const before = withPhotoContent(await readAllTables());
    const archive = await exported();
    resetFileSystem();
    await useEmptyDatabase();
    pick(archive);

    const plan = await prepareImport();
    expect(plan?.counts).toEqual({ gear: 2, packs: 1, journal: 2, quests: 1, photos: 2 });
    expect(storedPhotos()).toEqual([]);
    await applyImport(plan!);

    const after = await readAllTables();
    expect(withPhotoContent(after)).toEqual(before);
    expect(after.gear_items[0].photo_path).not.toBe('gear/100-aaaa.jpg');
    expect(storedPhotos()).toHaveLength(2);
    expect(staged()).toEqual([]);
    expect(files.has(PICKED)).toBe(false);
  });

  it('replaces the data and photos that were there', async () => {
    await seedData(db);
    const before = withPhotoContent(await readAllTables());
    const archive = await exported();
    await db.execAsync(`
      UPDATE gear_items SET name = 'Changed';
      INSERT INTO packs VALUES (9, 'Extra', NULL, '2026-06-01T00:00:00.000Z',
        '2026-06-01T00:00:00.000Z', NULL);
    `);
    addPhoto('gear/999-cccc.jpg', 9);
    pick(archive);

    await applyImport((await prepareImport())!);

    const after = await readAllTables();
    expect(withPhotoContent(after)).toEqual(before);
    expect(storedPhotos()).toEqual(
      [after.gear_items[0].photo_path, after.journal_entries[0].photo_path]
        .map((path) => `${DOCUMENT}/${path}`)
        .sort(),
    );
  });

  it('reads a backup that was zipped again with compression', async () => {
    await seedData(db);
    pick(rezip(await exported(), () => {}));

    expect((await prepareImport())?.counts.photos).toBe(2);
  });

  it('restores custom sidequests and pack notes', async () => {
    await seedData(db);
    const archive = await exported();
    await useEmptyDatabase();
    pick(archive);

    await applyImport((await prepareImport())!);

    const { custom_sidequests: quests, packs } = await readAllTables();
    expect(quests.map((row) => [row.id, row.title, row.distance_km, row.deleted_at])).toEqual([
      [2, 'My ridge', 12.5, null],
      [8, 'Old walk', 8, '2026-03-01T10:00:00.000Z'],
    ]);
    expect(packs[0].notes).toBe('Charge the powerbank');
  });

  it('imports a schema 5 backup, without custom sidequests or notes', async () => {
    await seedData(db);
    const old = rezip(await exported(), (_, data) => {
      data.schemaVersion = 5;
      delete data.tables.custom_sidequests;
      delete data.tables.packs[0].notes;
    });
    pick(old);

    const plan = await prepareImport();
    expect(plan?.counts).toEqual({ gear: 2, packs: 1, journal: 2, quests: 0, photos: 2 });
    await applyImport(plan!);

    const after = await readAllTables();
    expect(after.custom_sidequests).toEqual([]);
    expect(after.packs).toMatchObject([{ id: 4, name: 'Weekend', notes: null }]);
    expect(after.pack_items).toHaveLength(2);
  });

  it('does nothing when the picker is cancelled', async () => {
    getDocumentAsync.mockResolvedValue({ canceled: true, assets: null });

    expect(await prepareImport()).toBeNull();
  });

  it('removes the unpacked files when the import is not confirmed', async () => {
    await seedData(db);
    pick(await exported());
    await prepareImport();
    expect(staged()).not.toEqual([]);

    discardImport();

    expect(staged()).toEqual([]);
  });
});

describe('a failing import', () => {
  let archive: Uint8Array;
  let tables: BackupTables;
  let photos: [string, number[]][];

  const photoState = () =>
    storedPhotos().map((uri): [string, number[]] => [uri, [...files.get(uri)!]]);

  beforeEach(async () => {
    await seedData(db);
    archive = await exported();
    tables = await readAllTables();
    photos = photoState();
  });

  const expectUnchanged = async () => {
    expect(await readAllTables()).toEqual(tables);
    expect(photoState()).toEqual(photos);
    expect(staged()).toEqual([]);
  };

  const corrupted = (bytes: Uint8Array) => {
    const copy = bytes.slice();
    // Inside the first photo, after its local header.
    const name = 'photos/gear/100-aaaa.jpg';
    const at = new TextDecoder('latin1').decode(copy).indexOf(name) + name.length + 7;
    copy[at] ^= 0x55;
    return copy;
  };

  it.each<[string, (zip: Uint8Array) => Uint8Array, string]>([
    ['a file that is not a zip', () => new Uint8Array(100).fill(7), 'damaged'],
    ['a truncated zip', (zip) => zip.slice(0, zip.length - 30), 'damaged'],
    ['a photo with a wrong checksum', corrupted, 'damaged'],
    [
      'a newer schema version',
      (zip) => rezip(zip, (_, data) => (data.schemaVersion = 7)),
      'Update the app',
    ],
    [
      'a newer format version',
      (zip) => rezip(zip, (_, data) => (data.formatVersion = 2)),
      'Update the app',
    ],
    [
      'a missing photo',
      (zip) => rezip(zip, (entries) => delete entries['photos/gear/100-aaaa.jpg']),
      'photo is missing',
    ],
    [
      'an entry that climbs out of the folder',
      (zip) => rezip(zip, (entries) => (entries['photos/gear/../../evil.jpg'] = photoBytes(3))),
      'not a valid',
    ],
    [
      'an unexpected entry',
      (zip) => rezip(zip, (entries) => (entries['notes.txt'] = photoBytes(3))),
      'not a valid',
    ],
    [
      'a photo path outside the photo folders',
      (zip) => rezip(zip, (_, data) => (data.tables.gear_items[0].photo_path = '../x.jpg')),
      'not a valid',
    ],
    [
      'a missing table',
      (zip) => rezip(zip, (_, data) => delete data.tables.settings),
      'not a valid',
    ],
    [
      'custom sidequests missing from a current backup',
      (zip) => rezip(zip, (_, data) => delete data.tables.custom_sidequests),
      'not a valid',
    ],
    [
      'pack notes missing from a current backup',
      (zip) => rezip(zip, (_, data) => delete data.tables.packs[0].notes),
      'not a valid',
    ],
    [
      'a value of the wrong type',
      (zip) => rezip(zip, (_, data) => (data.tables.gear_items[0].weight_grams = 'heavy')),
      'not a valid',
    ],
  ])('rejects %s and changes nothing', async (_, damage, message) => {
    pick(damage(archive));

    await expect(prepareImport()).rejects.toThrow(message);

    await expectUnchanged();
  });

  it('rejects a backup that does not fit on the phone', async () => {
    pick(archive);
    disk.free = 1000;

    await expect(prepareImport()).rejects.toThrow('not enough free space');

    await expectUnchanged();
  });

  it.each<[string, Parameters<typeof rezip>[1]]>([
    ['a row the database refuses', (_, data) => (data.tables.packs[0].name = ' ')],
    ['a broken reference', (_, data) => (data.tables.pack_items[1].gear_item_id = 999)],
  ])('rolls back on %s', async (_, change) => {
    pick(rezip(archive, change));
    const plan = await prepareImport();

    await expect(applyImport(plan!)).rejects.toThrow();

    await expectUnchanged();
  });

  it('rolls back when an insert fails halfway', async () => {
    pick(archive);
    const plan = await prepareImport();
    const run = db.runAsync.bind(db);
    jest.spyOn(db, 'runAsync').mockImplementation(async (sql, ...params) => {
      if (sql.includes('INSERT INTO journal_entries')) throw new Error('disk full');
      return run(sql, ...params);
    });

    await expect(applyImport(plan!)).rejects.toThrow('disk full');

    await expectUnchanged();
  });

  it('removes the copies made before a photo cannot be copied', async () => {
    pick(archive);
    const plan = await prepareImport();
    files.delete(`${CACHE}/restore/photos/journal/200-bbbb.jpg`);

    await expect(applyImport(plan!)).rejects.toThrow();

    await expectUnchanged();
  });
});
