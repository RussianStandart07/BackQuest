import {
  deletePhoto,
  deleteQuietly,
  importPhoto,
  resolvePhotoUri,
} from '@/storage/photoStorage';

/** In-memory file system: URI → size in bytes. */
const mockFiles = new Map<string, number>();
const mockDirectories = new Set<string>();

jest.mock('expo-file-system', () => {
  const join = (parts: (string | { uri: string })[]) =>
    parts
      .map((part) => (typeof part === 'string' ? part : part.uri))
      .reduce((path, part) => `${path.replace(/\/$/, '')}/${part}`);

  class File {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    get exists() {
      return mockFiles.has(this.uri);
    }
    get size() {
      return mockFiles.get(this.uri) ?? 0;
    }
    async copy(destination: { uri: string }) {
      const size = mockFiles.get(this.uri);
      if (size === undefined) throw new Error('source does not exist');
      mockFiles.set(destination.uri, size);
    }
    delete() {
      if (!mockFiles.delete(this.uri)) throw new Error('file does not exist');
    }
  }

  class Directory {
    uri: string;
    constructor(...parts: (string | { uri: string })[]) {
      this.uri = join(parts);
    }
    create() {
      mockDirectories.add(this.uri);
    }
  }

  return { File, Directory, Paths: { document: { uri: 'file:///documents' } } };
});

const SOURCE = 'file:///cache/ImagePicker/photo.PNG';

beforeEach(() => {
  mockFiles.clear();
  mockDirectories.clear();
  mockFiles.set(SOURCE, 1234);
});

describe('importPhoto', () => {
  it('copies into the folder and returns a relative path', async () => {
    const path = await importPhoto(SOURCE, 'gear');

    expect(path).toMatch(/^gear\/\d+-[0-9a-f]{4}\.png$/);
    expect(mockDirectories).toContain('file:///documents/gear');
    expect(mockFiles.get(`file:///documents/${path}`)).toBe(1234);
    expect(mockFiles.has(SOURCE)).toBe(true);
  });

  it('defaults to the jpg extension and accepts an explicit one', async () => {
    mockFiles.set('content://media/42', 10);
    expect(await importPhoto('content://media/42', 'journal')).toMatch(/^journal\/.+\.jpg$/);
    expect(await importPhoto(SOURCE, 'gear', 'webp')).toMatch(/\.webp$/);
  });

  it('rejects a missing source', async () => {
    await expect(importPhoto('file:///cache/nothing.jpg', 'gear')).rejects.toThrow();
  });

  it('rejects an empty copy and removes it', async () => {
    mockFiles.set(SOURCE, 0);
    await expect(importPhoto(SOURCE, 'gear')).rejects.toThrow('could not be copied');
    expect([...mockFiles.keys()]).toEqual([SOURCE]);
  });
});

describe('deleting and resolving', () => {
  it('deletes a stored photo', async () => {
    const path = await importPhoto(SOURCE, 'gear');
    deletePhoto(path);
    expect([...mockFiles.keys()]).toEqual([SOURCE]);
  });

  it('does not throw for a missing file', () => {
    expect(() => deletePhoto('gear/missing.jpg')).not.toThrow();
    expect(() => deleteQuietly('file:///cache/missing.jpg')).not.toThrow();
  });

  it('deletes a cache file', () => {
    deleteQuietly(SOURCE);
    expect(mockFiles.size).toBe(0);
  });

  it('builds URIs from the document directory', () => {
    expect(resolvePhotoUri('gear/a.jpg')).toBe('file:///documents/gear/a.jpg');
  });
});
