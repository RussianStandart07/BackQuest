// The file system side of backup and restore.
import { Directory, File, FileMode, Paths } from 'expo-file-system';

import type { PhotoFolder } from './photoStorage';

const PHOTO_FOLDERS: PhotoFolder[] = ['gear', 'journal'];
const BACKUP_NAME = /^BackQuest-backup-.*\.zip$/;

const staging = () => new Directory(Paths.cache, 'restore');

export function availableSpace(): number {
  return Paths.availableDiskSpace;
}

/** The size of a stored photo in bytes; 0 when there is no such file. */
export function photoSize(relativePath: string): number {
  const file = new File(Paths.document, relativePath);
  return file.exists ? (file.size ?? 0) : 0;
}

export function readPhoto(relativePath: string): Promise<Uint8Array> {
  return new File(Paths.document, relativePath).bytes();
}

/** The relative paths of all photos on the phone. */
export function listPhotos(): string[] {
  return PHOTO_FOLDERS.flatMap((folder) => {
    const directory = new Directory(Paths.document, folder);
    if (!directory.exists) return [];
    return directory
      .list()
      .flatMap((item) => (item instanceof File ? [`${folder}/${item.name}`] : []));
  });
}

/**
 * Starts a new backup file in the cache. Earlier ones are removed only now, because the app a
 * backup was shared with may still have been reading it.
 */
export function createBackupFile(name: string) {
  for (const item of new Directory(Paths.cache).list()) {
    if (item instanceof File && BACKUP_NAME.test(item.name)) item.delete();
  }
  const file = new File(Paths.cache, name);
  file.create({ overwrite: true });
  const handle = file.open(FileMode.ReadWrite);
  return {
    uri: file.uri,
    write: (bytes: Uint8Array) => handle.writeBytesSync(bytes),
    close: () => handle.close(),
    discard: () => {
      if (file.exists) file.delete();
    },
  };
}

/** Random-access reading of a picked file. */
export function openForReading(uri: string) {
  const handle = new File(uri).open(FileMode.ReadOnly);
  const size = handle.size ?? 0;
  return {
    size,
    read(offset: number, length: number): Uint8Array {
      if (offset < 0 || length < 0 || offset + length > size) {
        throw new Error('The file ends too early.');
      }
      handle.offset = offset;
      const bytes = handle.readBytesSync(length);
      if (bytes.length !== length) throw new Error('The file could not be read.');
      return bytes;
    },
    close: () => handle.close(),
  };
}

/** Removes the folder a backup is unpacked into. Never throws. */
export function removeStaging(): void {
  try {
    const directory = staging();
    if (directory.exists) directory.delete();
  } catch (error) {
    console.warn('Could not remove the restore folder', error);
  }
}

/** `name` is an entry name that isAllowedEntryName accepts. */
export function stagedUri(name: string): string {
  return new File(staging(), name).uri;
}

export function writeStaged(name: string, bytes: Uint8Array): void {
  const file = new File(staging(), name);
  file.parentDirectory.create({ idempotent: true, intermediates: true });
  file.create({ overwrite: true });
  file.writeSync(bytes);
}
