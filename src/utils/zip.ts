// Random-access zip reading, so that a large backup is never held in memory as a whole. The sizes
// are taken from the central directory, which also covers archives with data descriptors.
import { inflateSync, strFromU8 } from 'fflate';

/** Returns exactly `length` bytes of the archive starting at `offset`. */
export type ReadAt = (offset: number, length: number) => Uint8Array;

export interface ZipEntry {
  name: string;
  method: number;
  crc: number;
  compressedSize: number;
  size: number;
  headerOffset: number;
}

const END_SIGNATURE = 0x06054b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const LOCAL_SIGNATURE = 0x04034b50;
const END_LENGTH = 22;
const CENTRAL_LENGTH = 46;
const LOCAL_LENGTH = 30;
const MAX_COMMENT_LENGTH = 0xffff;
const STORED = 0;
const DEFLATED = 8;

const CRC_TABLE = Array.from({ length: 256 }, (_, index) => {
  let value = index;
  for (let bit = 0; bit < 8; bit += 1) {
    value = value & 1 ? 0xedb88320 ^ (value >>> 1) : value >>> 1;
  }
  return value >>> 0;
});

export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let index = 0; index < data.length; index += 1) {
    crc = CRC_TABLE[(crc ^ data[index]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

const viewOf = (bytes: Uint8Array) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);

const damaged = () => new Error('The zip file is damaged.');

/** The entries of the archive; throws when it is not a complete zip file. */
export function listZipEntries(readAt: ReadAt, fileSize: number): ZipEntry[] {
  if (fileSize < END_LENGTH) throw damaged();
  const tailLength = Math.min(fileSize, END_LENGTH + MAX_COMMENT_LENGTH);
  const tail = readAt(fileSize - tailLength, tailLength);
  const tailView = viewOf(tail);

  let end = tailLength - END_LENGTH;
  while (end >= 0 && tailView.getUint32(end, true) !== END_SIGNATURE) end -= 1;
  if (end < 0) throw damaged();

  const count = tailView.getUint16(end + 10, true);
  const directorySize = tailView.getUint32(end + 12, true);
  const directoryOffset = tailView.getUint32(end + 16, true);
  // This also rejects Zip64, whose markers are larger than any position in the file.
  if (directoryOffset + directorySize > fileSize - tailLength + end) throw damaged();

  const directory = readAt(directoryOffset, directorySize);
  const view = viewOf(directory);
  const entries: ZipEntry[] = [];
  let position = 0;
  for (let index = 0; index < count; index += 1) {
    if (position + CENTRAL_LENGTH > directorySize) throw damaged();
    if (view.getUint32(position, true) !== CENTRAL_SIGNATURE) throw damaged();
    const encrypted = view.getUint16(position + 8, true) & 1;
    const nameEnd = position + CENTRAL_LENGTH + view.getUint16(position + 28, true);
    if (encrypted || nameEnd > directorySize) throw damaged();
    entries.push({
      name: strFromU8(directory.subarray(position + CENTRAL_LENGTH, nameEnd)),
      method: view.getUint16(position + 10, true),
      crc: view.getUint32(position + 16, true),
      compressedSize: view.getUint32(position + 20, true),
      size: view.getUint32(position + 24, true),
      headerOffset: view.getUint32(position + 42, true),
    });
    // Skips the extra field and the comment.
    position = nameEnd + view.getUint16(position + 30, true) + view.getUint16(position + 32, true);
  }
  return entries;
}

/** The content of one entry, verified against its size and checksum. */
export function readZipEntry(readAt: ReadAt, entry: ZipEntry): Uint8Array {
  const header = viewOf(readAt(entry.headerOffset, LOCAL_LENGTH));
  if (header.getUint32(0, true) !== LOCAL_SIGNATURE) throw damaged();
  const start =
    entry.headerOffset + LOCAL_LENGTH + header.getUint16(26, true) + header.getUint16(28, true);
  const stored = readAt(start, entry.compressedSize);

  let data: Uint8Array;
  if (entry.method === STORED) data = stored;
  else if (entry.method === DEFLATED) {
    data = inflateSync(stored, { out: new Uint8Array(entry.size) });
  } else throw damaged();

  if (data.length !== entry.size || crc32(data) !== entry.crc) throw damaged();
  return data;
}
