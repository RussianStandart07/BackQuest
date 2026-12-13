import * as DocumentPicker from 'expo-document-picker';
import * as Sharing from 'expo-sharing';
import { strFromU8, strToU8, Zip, ZipDeflate, ZipPassThrough } from 'fflate';

import {
  availableSpace,
  createBackupFile,
  listPhotos,
  openForReading,
  photoSize,
  readPhoto,
  removeStaging,
  stagedUri,
  writeStaged,
} from '@/storage/backupFiles';
import { readAllTables, replaceAllTables } from '@/storage/backupRepository';
import { SCHEMA_VERSION } from '@/storage/migrations';
import { deletePhoto, deleteQuietly, importPhoto } from '@/storage/photoStorage';
import type { BackupData } from '@/types';
import {
  BackupError,
  DATA_ENTRY,
  isAllowedEntryName,
  mapPhotoPaths,
  parseBackupData,
  photoEntryName,
  referencedPhotos,
} from '@/utils/backup';
import { nowIso, toLocalDateTimeParts } from '@/utils/date';
import { listZipEntries, readZipEntry } from '@/utils/zip';

const MIME_TYPE = 'application/zip';
/** File managers do not agree on the type of a zip file. */
const PICKABLE_TYPES = [MIME_TYPE, 'application/x-zip-compressed', 'application/octet-stream'];
/** Space left free on top of the files themselves, for the database. */
const SPACE_MARGIN = 10 * 1024 * 1024;
/** The limits of a zip without the Zip64 extension. */
const MAX_ZIP_BYTES = 0xffffffff;
const MAX_ZIP_ENTRIES = 0xffff;

export interface ExportResult {
  /** Referenced photos that no longer exist, and so are not in the file. */
  missingPhotos: number;
}

export interface ImportPlan {
  data: BackupData;
  counts: { gear: number; packs: number; journal: number; quests: number; photos: number };
}

/** Lets the screen redraw between two long steps. */
const pause = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

const noSpace = (purpose: string) =>
  new BackupError(`There is not enough free space to ${purpose}.`);

/** Streams the archive into a file in the cache, holding one photo in memory at a time. */
async function writeArchive(name: string, data: BackupData, photos: string[]): Promise<string> {
  const target = createBackupFile(name);
  let complete = false;
  try {
    let failure: Error | null = null;
    const zip = new Zip((error, chunk) => {
      if (error) failure = error;
      else target.write(chunk);
    });
    const add = (entry: ZipDeflate | ZipPassThrough, bytes: Uint8Array) => {
      zip.add(entry);
      entry.push(bytes, true);
      if (failure) throw failure;
    };

    add(new ZipDeflate(DATA_ENTRY), strToU8(JSON.stringify(data)));
    for (const path of photos) {
      // Photos are compressed already, so they are stored as they are.
      add(new ZipPassThrough(photoEntryName(path)), await readPhoto(path));
      await pause();
    }
    zip.end();
    if (failure) throw failure;
    complete = true;
    return target.uri;
  } finally {
    target.close();
    if (!complete) target.discard();
  }
}

/** Writes all data and photos into one file and opens the share sheet for it. */
export async function exportBackup(): Promise<ExportResult> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new BackupError('Sharing files is not available on this device.');
  }
  const tables = await readAllTables();
  const referenced = referencedPhotos(tables);
  const sizes = new Map(referenced.map((path) => [path, photoSize(path)]));
  const photos = referenced.filter((path) => sizes.get(path)! > 0);

  const data: BackupData = {
    format: 'backquest-backup',
    formatVersion: 1,
    schemaVersion: SCHEMA_VERSION,
    exportedAt: nowIso(),
    tables: mapPhotoPaths(tables, (path) => (sizes.get(path)! > 0 ? path : null)),
  };

  const bytes = photos.reduce((total, path) => total + sizes.get(path)!, SPACE_MARGIN);
  if (bytes > MAX_ZIP_BYTES || photos.length + 1 >= MAX_ZIP_ENTRIES) {
    throw new BackupError('There are too many photos to fit into one backup file.');
  }
  if (bytes > availableSpace()) throw noSpace('create the backup');

  const date = toLocalDateTimeParts(data.exportedAt).date;
  const uri = await writeArchive(`BackQuest-backup-${date}.zip`, data, photos);
  await Sharing.shareAsync(uri, { mimeType: MIME_TYPE, dialogTitle: 'Save your backup' });

  return { missingPhotos: referenced.length - photos.length };
}

/** Unpacks the file into the staging folder and checks all of it. */
async function unpack(uri: string): Promise<ImportPlan> {
  const source = openForReading(uri);
  try {
    const entries = listZipEntries(source.read, source.size);
    const sizes = new Map(entries.map((entry) => [entry.name, entry.size]));
    if (
      sizes.size !== entries.length ||
      !sizes.has(DATA_ENTRY) ||
      !entries.every((entry) => isAllowedEntryName(entry.name))
    ) {
      throw new BackupError('This file is not a valid BackQuest backup.');
    }
    const unpackedBytes = entries.reduce((total, entry) => total + entry.size, SPACE_MARGIN);
    if (unpackedBytes > availableSpace()) throw noSpace('import this backup');

    let text = '';
    for (const entry of entries) {
      const bytes = readZipEntry(source.read, entry);
      if (entry.name === DATA_ENTRY) text = strFromU8(bytes);
      else writeStaged(entry.name, bytes);
      await pause();
    }

    const data = parseBackupData(text, SCHEMA_VERSION);
    const photos = referencedPhotos(data.tables);
    let photoBytes = SPACE_MARGIN;
    for (const path of photos) {
      const size = sizes.get(photoEntryName(path));
      if (!size) throw new BackupError('A photo is missing from this backup.');
      photoBytes += size;
    }
    // The unpacked files stay until the photos have been copied next to them.
    if (photoBytes > availableSpace()) throw noSpace('import this backup');

    return {
      data,
      counts: {
        gear: data.tables.gear_items.length,
        packs: data.tables.packs.length,
        journal: data.tables.journal_entries.length,
        // Deleted ones are kept for past entries only, so the user does not count them.
        quests: data.tables.custom_sidequests.filter((row) => row.deleted_at === null).length,
        photos: photos.length,
      },
    };
  } finally {
    source.close();
  }
}

/**
 * Lets the user pick a backup and checks it without changing any data. Resolves to null when
 * nothing was picked. A returned plan is then passed to applyImport or dropped by discardImport.
 */
export async function prepareImport(): Promise<ImportPlan | null> {
  const picked = await DocumentPicker.getDocumentAsync({
    type: PICKABLE_TYPES,
    copyToCacheDirectory: true,
  });
  if (picked.canceled) return null;
  const { uri } = picked.assets[0];

  removeStaging();
  try {
    return await unpack(uri);
  } catch (error) {
    removeStaging();
    if (error instanceof BackupError) throw error;
    console.error('Could not read the backup', error);
    throw new BackupError('This file is damaged or is not a BackQuest backup.');
  } finally {
    deleteQuietly(uri);
  }
}

export function discardImport(): void {
  removeStaging();
}

/** Replaces all data and photos with those of the backup, or leaves everything as it was. */
export async function applyImport({ data }: ImportPlan): Promise<void> {
  /** Path in the backup → path of its new copy. */
  const copies = new Map<string, string>();
  try {
    for (const path of referencedPhotos(data.tables)) {
      const folder = path.startsWith('gear/') ? 'gear' : 'journal';
      copies.set(path, await importPhoto(stagedUri(photoEntryName(path)), folder));
      await pause();
    }
    await replaceAllTables(mapPhotoPaths(data.tables, (path) => copies.get(path)!));
  } catch (error) {
    copies.forEach((copy) => deletePhoto(copy));
    throw error;
  } finally {
    removeStaging();
  }

  // The data is replaced from here on, so a failed cleanup must not be reported as a failed import.
  try {
    const kept = new Set(copies.values());
    listPhotos()
      .filter((path) => !kept.has(path))
      .forEach((path) => deletePhoto(path));
  } catch (error) {
    console.warn('Could not remove the old photos', error);
  }
}
