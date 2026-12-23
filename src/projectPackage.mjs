const MAX_PACKAGE_BYTES = 60 * 1024 * 1024;
const MAX_ENTRY_BYTES = 50 * 1024 * 1024;
const MAX_ENTRIES = 10;
const UTF8_FLAG = 0x0800;
const encoder = new TextEncoder();

const CRC_TABLE = Uint32Array.from({ length: 256 }, (_, value) => {
  let crc = value;
  for (let bit = 0; bit < 8; bit++) crc = (crc & 1) ? (0xedb88320 ^ (crc >>> 1)) : (crc >>> 1);
  return crc >>> 0;
});

export function crc32(bytes) {
  let crc = 0xffffffff;
  for (const byte of bytes) crc = CRC_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  return (crc ^ 0xffffffff) >>> 0;
}

function concatBytes(parts) {
  const length = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(length);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function safeZipName(name) {
  if (typeof name !== 'string' || !name || name.length > 512 || name.startsWith('/') || name.includes('\\') || name.includes('\0')) {
    throw new Error('Unsafe project-package entry name');
  }
  const segments = name.split('/');
  if (segments.some(segment => !segment || segment === '.' || segment === '..' || !/^[a-zA-Z0-9._-]+$/.test(segment))) {
    throw new Error('Unsafe project-package entry path');
  }
  return name;
}

/** Create a ZIP archive using STORE (no compression) so the format needs no third-party runtime dependency. */
export function createStoredZip(entries) {
  if (!Array.isArray(entries) || entries.length < 1 || entries.length > MAX_ENTRIES) {
    throw new Error('Project package must contain between 1 and 10 files');
  }
  const seen = new Set();
  const localParts = [];
  const centralParts = [];
  let localOffset = 0;
  let centralSize = 0;
  let totalUncompressed = 0;

  for (const entry of entries) {
    const name = safeZipName(entry?.name);
    if (seen.has(name)) throw new Error('Duplicate project-package entry');
    seen.add(name);
    const data = entry.data instanceof Uint8Array ? entry.data : new Uint8Array(entry.data);
    if (data.length > MAX_ENTRY_BYTES) throw new Error('Project-package entry exceeds the 50 MB limit');
    totalUncompressed += data.length;
    if (totalUncompressed > MAX_PACKAGE_BYTES) throw new Error('Project package exceeds the 60 MB limit');
    const nameBytes = encoder.encode(name);
    const checksum = crc32(data);

    const localHeader = new Uint8Array(30);
    const localView = new DataView(localHeader.buffer);
    localView.setUint32(0, 0x04034b50, true);
    localView.setUint16(4, 20, true);
    localView.setUint16(6, UTF8_FLAG, true);
    localView.setUint16(8, 0, true);
    localView.setUint16(10, 0, true);
    localView.setUint16(12, 0x21, true);
    localView.setUint32(14, checksum, true);
    localView.setUint32(18, data.length, true);
    localView.setUint32(22, data.length, true);
    localView.setUint16(26, nameBytes.length, true);
    localView.setUint16(28, 0, true);
    const localRecord = concatBytes([localHeader, nameBytes, data]);
    localParts.push(localRecord);

    const centralHeader = new Uint8Array(46);
    const centralView = new DataView(centralHeader.buffer);
    centralView.setUint32(0, 0x02014b50, true);
    centralView.setUint16(4, 20, true);
    centralView.setUint16(6, 20, true);
    centralView.setUint16(8, UTF8_FLAG, true);
    centralView.setUint16(10, 0, true);
    centralView.setUint16(12, 0, true);
    centralView.setUint16(14, 0x21, true);
    centralView.setUint32(16, checksum, true);
    centralView.setUint32(20, data.length, true);
    centralView.setUint32(24, data.length, true);
    centralView.setUint16(28, nameBytes.length, true);
    centralView.setUint16(30, 0, true);
    centralView.setUint16(32, 0, true);
    centralView.setUint16(34, 0, true);
    centralView.setUint16(36, 0, true);
    centralView.setUint32(38, 0, true);
    centralView.setUint32(42, localOffset, true);
    const centralRecord = concatBytes([centralHeader, nameBytes]);
    centralParts.push(centralRecord);
    centralSize += centralRecord.length;
    localOffset += localRecord.length;
  }

  const centralOffset = localOffset;
  const centralDirectory = concatBytes(centralParts);
  const end = new Uint8Array(22);
  const endView = new DataView(end.buffer);
  endView.setUint32(0, 0x06054b50, true);
  endView.setUint16(4, 0, true);
  endView.setUint16(6, 0, true);
  endView.setUint16(8, entries.length, true);
  endView.setUint16(10, entries.length, true);
  endView.setUint32(12, centralSize, true);
  endView.setUint32(16, centralOffset, true);
  endView.setUint16(20, 0, true);

  const archive = concatBytes([...localParts, centralDirectory, end]);
  if (archive.length > MAX_PACKAGE_BYTES) throw new Error('Project package exceeds the 60 MB limit');
  return archive;
}

/** Read only safe, uncompressed STORE archives produced by this project-package writer. */
export function readStoredZip(input) {
  const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
  if (bytes.length < 22 || bytes.length > MAX_PACKAGE_BYTES) throw new Error('Project package is empty or exceeds the 60 MB limit');
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  const minimum = Math.max(0, bytes.length - 65_557);
  let endOffset = -1;
  for (let offset = bytes.length - 22; offset >= minimum; offset--) {
    if (view.getUint32(offset, true) === 0x06054b50) {
      const commentLength = view.getUint16(offset + 20, true);
      if (offset + 22 + commentLength === bytes.length) { endOffset = offset; break; }
    }
  }
  if (endOffset < 0) throw new Error('Project package ZIP directory is missing or invalid');

  const archiveCommentLength = view.getUint16(endOffset + 20, true);
  const disk = view.getUint16(endOffset + 4, true);
  const centralDisk = view.getUint16(endOffset + 6, true);
  const diskEntries = view.getUint16(endOffset + 8, true);
  const totalEntries = view.getUint16(endOffset + 10, true);
  const centralSize = view.getUint32(endOffset + 12, true);
  const centralOffset = view.getUint32(endOffset + 16, true);
  if (archiveCommentLength !== 0 || disk || centralDisk || diskEntries !== totalEntries || totalEntries < 1 || totalEntries > MAX_ENTRIES ||
      centralOffset + centralSize !== endOffset) {
    throw new Error('Unsupported or malformed project-package directory');
  }

  const decoder = new TextDecoder('utf-8', { fatal: true });
  const entries = new Map();
  const localRanges = [];
  let cursor = centralOffset;
  let totalUncompressed = 0;

  for (let index = 0; index < totalEntries; index++) {
    if (cursor + 46 > endOffset || view.getUint32(cursor, true) !== 0x02014b50) {
      throw new Error('Invalid project-package central directory entry');
    }
    const versionNeeded = view.getUint16(cursor + 6, true);
    const flags = view.getUint16(cursor + 8, true);
    const method = view.getUint16(cursor + 10, true);
    const checksum = view.getUint32(cursor + 16, true);
    const compressedSize = view.getUint32(cursor + 20, true);
    const uncompressedSize = view.getUint32(cursor + 24, true);
    const nameLength = view.getUint16(cursor + 28, true);
    const extraLength = view.getUint16(cursor + 30, true);
    const commentLength = view.getUint16(cursor + 32, true);
    const diskStart = view.getUint16(cursor + 34, true);
    const localOffset = view.getUint32(cursor + 42, true);
    const recordEnd = cursor + 46 + nameLength + extraLength + commentLength;
    if (recordEnd > endOffset || versionNeeded !== 20 || flags !== UTF8_FLAG || method !== 0 ||
        extraLength !== 0 || commentLength !== 0 || diskStart !== 0 ||
        compressedSize !== uncompressedSize || uncompressedSize > MAX_ENTRY_BYTES) {
      throw new Error('Unsupported or oversized project-package entry');
    }
    const nameBytes = bytes.slice(cursor + 46, cursor + 46 + nameLength);
    const name = safeZipName(decoder.decode(nameBytes));
    if (entries.has(name)) throw new Error('Duplicate project-package entry');

    if (localOffset + 30 > centralOffset || view.getUint32(localOffset, true) !== 0x04034b50) {
      throw new Error('Project-package local file header is invalid');
    }
    const localVersionNeeded = view.getUint16(localOffset + 4, true);
    const localFlags = view.getUint16(localOffset + 6, true);
    const localMethod = view.getUint16(localOffset + 8, true);
    const localCrc = view.getUint32(localOffset + 14, true);
    const localCompressed = view.getUint32(localOffset + 18, true);
    const localUncompressed = view.getUint32(localOffset + 22, true);
    const localNameLength = view.getUint16(localOffset + 26, true);
    const localExtraLength = view.getUint16(localOffset + 28, true);
    const dataOffset = localOffset + 30 + localNameLength + localExtraLength;
    const localName = decoder.decode(bytes.slice(localOffset + 30, localOffset + 30 + localNameLength));
    if (localVersionNeeded !== 20 || localExtraLength !== 0 || localFlags !== flags || localMethod !== method || localCrc !== checksum ||
        localCompressed !== compressedSize || localUncompressed !== uncompressedSize || localName !== name ||
        dataOffset + compressedSize > centralOffset) {
      throw new Error('Project-package local and central headers do not match');
    }
    const data = bytes.slice(dataOffset, dataOffset + compressedSize);
    if (crc32(data) !== checksum) throw new Error('Project-package asset checksum failed');
    totalUncompressed += data.length;
    if (totalUncompressed > MAX_PACKAGE_BYTES) throw new Error('Project package expands beyond the 60 MB limit');
    entries.set(name, data);
    localRanges.push([localOffset, dataOffset + compressedSize]);
    cursor = recordEnd;
  }

  if (cursor !== centralOffset + centralSize) throw new Error('Project-package central directory size is inconsistent');
  localRanges.sort((a, b) => a[0] - b[0]);
  let expectedOffset = 0;
  for (const [start, end] of localRanges) {
    if (start !== expectedOffset || end < start) throw new Error('Project package contains overlapping or unreferenced data');
    expectedOffset = end;
  }
  if (expectedOffset !== centralOffset) throw new Error('Project package contains trailing unreferenced data');
  return entries;
}

export const PROJECT_PACKAGE_LIMITS = Object.freeze({
  maxPackageBytes: MAX_PACKAGE_BYTES,
  maxEntryBytes: MAX_ENTRY_BYTES,
  maxEntries: MAX_ENTRIES
});
