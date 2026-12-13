// An in-memory stand-in for expo-file-system, holding real bytes. Use it as
// jest.mock('expo-file-system', () => jest.requireActual('../helpers/fakeFileSystem'));

export const files = new Map<string, Uint8Array>();
export const directories = new Set<string>();
export const disk = { free: 0 };

export const DOCUMENT = 'file:///documents';
export const CACHE = 'file:///cache';

export function resetFileSystem(): void {
  files.clear();
  directories.clear();
  directories.add(DOCUMENT).add(CACHE);
  disk.free = 1024 ** 3;
}

type Part = string | { uri: string };

const join = (parts: Part[]) =>
  parts
    .map((part) => (typeof part === 'string' ? part : part.uri))
    .reduce((path, part) => `${path.replace(/\/$/, '')}/${part}`);

const parentOf = (uri: string) => uri.slice(0, uri.lastIndexOf('/'));
const nameOf = (uri: string) => uri.slice(uri.lastIndexOf('/') + 1);

function addDirectory(uri: string): void {
  for (let path = uri; path.length > 'file:///'.length; path = parentOf(path)) {
    directories.add(path);
  }
}

function content(uri: string): Uint8Array {
  const bytes = files.get(uri);
  if (!bytes) throw new Error(`No such file: ${uri}`);
  return bytes;
}

export const FileMode = { ReadWrite: 'rw', ReadOnly: 'r' };

export const Paths = {
  document: { uri: DOCUMENT },
  cache: { uri: CACHE },
  get availableDiskSpace() {
    return disk.free;
  },
};

export class Directory {
  uri: string;
  constructor(...parts: Part[]) {
    this.uri = join(parts);
  }
  get exists() {
    return directories.has(this.uri);
  }
  create() {
    addDirectory(this.uri);
  }
  list(): (File | Directory)[] {
    const children = (uris: Iterable<string>) => [...uris].filter((uri) => parentOf(uri) === this.uri);
    return [
      ...children(files.keys()).map((uri) => new File(uri)),
      ...children(directories).map((uri) => new Directory(uri)),
    ];
  }
  delete() {
    const inside = (uri: string) => uri === this.uri || uri.startsWith(`${this.uri}/`);
    [...files.keys()].filter(inside).forEach((uri) => files.delete(uri));
    [...directories].filter(inside).forEach((uri) => directories.delete(uri));
  }
}

export class File {
  uri: string;
  constructor(...parts: Part[]) {
    this.uri = join(parts);
  }
  get name() {
    return nameOf(this.uri);
  }
  get parentDirectory() {
    return new Directory(parentOf(this.uri));
  }
  get exists() {
    return files.has(this.uri);
  }
  get size() {
    return files.get(this.uri)?.length ?? 0;
  }
  create(options?: { overwrite?: boolean }) {
    if (!directories.has(parentOf(this.uri))) throw new Error('No parent directory');
    if (this.exists && !options?.overwrite) throw new Error('The file exists');
    files.set(this.uri, new Uint8Array());
  }
  writeSync(bytes: Uint8Array) {
    files.set(this.uri, bytes.slice());
  }
  async bytes() {
    return content(this.uri).slice();
  }
  async copy(destination: { uri: string }) {
    if (files.has(destination.uri)) throw new Error('The destination exists');
    files.set(destination.uri, content(this.uri).slice());
  }
  delete() {
    content(this.uri);
    files.delete(this.uri);
  }
  open() {
    content(this.uri);
    const uri = this.uri;
    return {
      offset: 0,
      get size() {
        return content(uri).length;
      },
      readBytesSync(length: number) {
        const bytes = content(uri).slice(this.offset, this.offset + length);
        this.offset += bytes.length;
        return bytes;
      },
      writeBytesSync(bytes: Uint8Array) {
        const old = content(uri);
        const next = new Uint8Array(Math.max(old.length, this.offset + bytes.length));
        next.set(old);
        next.set(bytes, this.offset);
        files.set(uri, next);
        this.offset += bytes.length;
      },
      close() {},
    };
  }
}
