// The only module that touches the file system (DESIGN.md section 6.6).
import { Directory, File, Paths } from 'expo-file-system';

export type PhotoFolder = 'gear' | 'journal';

const DEFAULT_EXTENSION = 'jpg';

function extensionOf(uri: string): string {
  return /\.([a-z0-9]{1,5})$/i.exec(uri)?.[1].toLowerCase() ?? DEFAULT_EXTENSION;
}

function uniqueName(extension: string): string {
  const suffix = Math.floor(Math.random() * 0x10000).toString(16).padStart(4, '0');
  return `${Date.now()}-${suffix}.${extension}`;
}

export function ensureDir(folder: PhotoFolder): void {
  new Directory(Paths.document, folder).create({ idempotent: true, intermediates: true });
}

/** Copies a picked photo into persistent storage and returns its path relative to Paths.document. */
export async function importPhoto(
  sourceUri: string,
  folder: PhotoFolder,
  ext: string = extensionOf(sourceUri),
): Promise<string> {
  ensureDir(folder);
  let name = uniqueName(ext);
  // A taken name would make the copy fail, and the cleanup below would delete that other photo.
  while (new File(Paths.document, folder, name).exists) name = uniqueName(ext);
  const relativePath = `${folder}/${name}`;
  const destination = new File(Paths.document, folder, name);
  try {
    await new File(sourceUri).copy(destination);
    if (!destination.exists || !destination.size) {
      throw new Error('The photo could not be copied.');
    }
  } catch (error) {
    deletePhoto(relativePath);
    throw error;
  }
  return relativePath;
}

export function resolvePhotoUri(relativePath: string): string {
  return new File(Paths.document, relativePath).uri;
}

function deleteIfPresent(file: () => File): void {
  try {
    const target = file();
    if (target.exists) target.delete();
  } catch (error) {
    // A leftover file is harmless; failing the surrounding operation is not.
    console.warn('Could not delete a photo file', error);
  }
}

export function deletePhoto(relativePath: string): void {
  deleteIfPresent(() => new File(Paths.document, relativePath));
}

/** Best-effort removal of the picker's cache file. */
export function deleteQuietly(uri: string): void {
  deleteIfPresent(() => new File(uri));
}
