import { inflateSync } from 'fflate';

export interface ZipCentralEntry {
  fileName: string;
  compressionMethod: number;
  compressedSize: number;
  uncompressedSize: number;
  localHeaderOffset: number;
}

export interface ZipDirectoryScan {
  isZip: boolean;
  entries: ZipCentralEntry[];
  centralDirOffset: number;
  centralDirSize: number;
}

function readU16LE(bytes: Uint8Array, offset: number): number {
  return (bytes[offset] | (bytes[offset + 1] << 8)) >>> 0;
}

function readU32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readU64LE(bytes: Uint8Array, offset: number): number {
  const lo = readU32LE(bytes, offset);
  const hi = readU32LE(bytes, offset + 4);
  return hi * 4294967296 + lo;
}

export function hasZipLocalHeaderSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

/**
 * Finds the End of Central Directory (EOCD) signature `PK\x05\x06` in a tail buffer.
 */
function findEocdOffset(tailBytes: Uint8Array): number {
  if (tailBytes.length < 22) return -1;
  const minOffset = Math.max(0, tailBytes.length - 65557);
  for (let i = tailBytes.length - 22; i >= minOffset; i--) {
    if (
      tailBytes[i] === 0x50 &&
      tailBytes[i + 1] === 0x4b &&
      tailBytes[i + 2] === 0x05 &&
      tailBytes[i + 3] === 0x06
    ) {
      const commentLen = readU16LE(tailBytes, i + 20);
      if (i + 22 + commentLen <= tailBytes.length) {
        return i;
      }
    }
  }
  return -1;
}

/**
 * Parses `PK\x01\x02` Central Directory records from a contiguous Central Directory buffer.
 */
export function parseZipCentralDirectoryEntries(
  cdBytes: Uint8Array,
  maxEntries = 100_000
): ZipCentralEntry[] {
  const entries: ZipCentralEntry[] = [];
  let pos = 0;

  while (pos + 46 <= cdBytes.length && entries.length < maxEntries) {
    if (
      cdBytes[pos] !== 0x50 ||
      cdBytes[pos + 1] !== 0x4b ||
      cdBytes[pos + 2] !== 0x01 ||
      cdBytes[pos + 3] !== 0x02
    ) {
      break;
    }

    const flags = readU16LE(cdBytes, pos + 8);
    const compressionMethod = readU16LE(cdBytes, pos + 10);
    let compressedSize = readU32LE(cdBytes, pos + 20);
    let uncompressedSize = readU32LE(cdBytes, pos + 24);
    const fileNameLen = readU16LE(cdBytes, pos + 28);
    const extraLen = readU16LE(cdBytes, pos + 30);
    const commentLen = readU16LE(cdBytes, pos + 32);
    let localHeaderOffset = readU32LE(cdBytes, pos + 42);

    const nameStart = pos + 46;
    const nameEnd = nameStart + fileNameLen;
    if (nameEnd > cdBytes.length) break;

    const nameBytes = cdBytes.subarray(nameStart, nameEnd);
    const utf8 = (flags & 0x0800) !== 0;
    const fileName = new TextDecoder(utf8 ? 'utf-8' : 'utf-8', { fatal: false })
      .decode(nameBytes)
      .replace(/\\/g, '/')
      .replace(/^\/+/, '');

    // Handle ZIP64 extended information extra field (header ID 0x0001)
    if (
      (compressedSize === 0xffffffff ||
        uncompressedSize === 0xffffffff ||
        localHeaderOffset === 0xffffffff) &&
      nameEnd + extraLen <= cdBytes.length
    ) {
      let exPos = nameEnd;
      const exEnd = nameEnd + extraLen;
      while (exPos + 4 <= exEnd) {
        const tag = readU16LE(cdBytes, exPos);
        const sz = readU16LE(cdBytes, exPos + 2);
        if (tag === 0x0001 && exPos + 4 + sz <= exEnd) {
          let valPos = exPos + 4;
          if (uncompressedSize === 0xffffffff && valPos + 8 <= exPos + 4 + sz) {
            uncompressedSize = readU64LE(cdBytes, valPos);
            valPos += 8;
          }
          if (compressedSize === 0xffffffff && valPos + 8 <= exPos + 4 + sz) {
            compressedSize = readU64LE(cdBytes, valPos);
            valPos += 8;
          }
          if (localHeaderOffset === 0xffffffff && valPos + 8 <= exPos + 4 + sz) {
            localHeaderOffset = readU64LE(cdBytes, valPos);
          }
          break;
        }
        exPos += 4 + sz;
      }
    }

    entries.push({
      fileName,
      compressionMethod,
      compressedSize,
      uncompressedSize,
      localHeaderOffset,
    });

    pos = nameEnd + extraLen + commentLen;
  }

  return entries;
}

/**
 * Fallback scanner when only partial Central Directory bytes (without start offset 0) are available.
 * Scans for `PK\x01\x02` signatures in a tail buffer and extracts entry names safely.
 */
export function scanPartialCentralDirectoryNames(buffer: Uint8Array): string[] {
  const names: string[] = [];
  for (let i = 0; i + 46 <= buffer.length; i++) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x01 &&
      buffer[i + 3] === 0x02
    ) {
      const fnLen = readU16LE(buffer, i + 28);
      if (fnLen > 0 && fnLen < 512 && i + 46 + fnLen <= buffer.length) {
        const raw = new TextDecoder('utf-8', { fatal: false }).decode(
          buffer.subarray(i + 46, i + 46 + fnLen)
        );
        names.push(raw.replace(/\\/g, '/').replace(/^\/+/, ''));
      }
    }
  }
  return names;
}

/**
 * Inspects a Blob/File (or synthetic Uint8Array) via targeted tail reads without loading the whole archive into memory.
 */
export async function scanZipDirectoryFromBlob(blob: Blob): Promise<ZipDirectoryScan> {
  if (blob.size < 22) {
    return { isZip: false, entries: [], centralDirOffset: 0, centralDirSize: 0 };
  }

  const headSlice = new Uint8Array(await blob.slice(0, Math.min(blob.size, 64)).arrayBuffer());
  if (!hasZipLocalHeaderSignature(headSlice)) {
    return { isZip: false, entries: [], centralDirOffset: 0, centralDirSize: 0 };
  }

  const tailWindowSize = Math.min(blob.size, 128 * 1024);
  const tailOffset = blob.size - tailWindowSize;
  const tailBytes = new Uint8Array(await blob.slice(tailOffset, blob.size).arrayBuffer());

  const eocdLocalOffset = findEocdOffset(tailBytes);
  if (eocdLocalOffset < 0) {
    return { isZip: true, entries: [], centralDirOffset: 0, centralDirSize: 0 };
  }

  let cdSize = readU32LE(tailBytes, eocdLocalOffset + 12);
  let cdOffset = readU32LE(tailBytes, eocdLocalOffset + 16);

  // Check ZIP64 EOCD Locator (`PK\x06\x07`) 20 bytes before EOCD if markers are 0xFFFFFFFF
  if ((cdSize === 0xffffffff || cdOffset === 0xffffffff) && eocdLocalOffset >= 20) {
    const locPos = eocdLocalOffset - 20;
    if (
      tailBytes[locPos] === 0x50 &&
      tailBytes[locPos + 1] === 0x4b &&
      tailBytes[locPos + 2] === 0x06 &&
      tailBytes[locPos + 3] === 0x07
    ) {
      const zip64EocdOffset = readU64LE(tailBytes, locPos + 8);
      if (zip64EocdOffset >= 0 && zip64EocdOffset + 56 <= blob.size) {
        const z64 = new Uint8Array(
          await blob.slice(zip64EocdOffset, zip64EocdOffset + 56).arrayBuffer()
        );
        if (z64[0] === 0x50 && z64[1] === 0x4b && z64[2] === 0x06 && z64[3] === 0x06) {
          cdSize = readU64LE(z64, 40);
          cdOffset = readU64LE(z64, 48);
        }
      }
    }
  }

  if (cdSize <= 0 || cdOffset < 0 || cdOffset + cdSize > blob.size) {
    return { isZip: true, entries: [], centralDirOffset: 0, centralDirSize: 0 };
  }

  // Safety cap at 24 MB for enormous central directories
  const cappedCdSize = Math.min(cdSize, 24 * 1024 * 1024);
  let cdBytes: Uint8Array;
  if (cdOffset >= tailOffset && cdOffset + cappedCdSize <= blob.size) {
    const relStart = cdOffset - tailOffset;
    cdBytes = tailBytes.subarray(relStart, relStart + cappedCdSize);
  } else {
    cdBytes = new Uint8Array(
      await blob.slice(cdOffset, cdOffset + cappedCdSize).arrayBuffer()
    );
  }

  const entries = parseZipCentralDirectoryEntries(cdBytes);
  return {
    isZip: true,
    entries,
    centralDirOffset: cdOffset,
    centralDirSize: cdSize,
  };
}

/**
 * Extracts and decompresses a single ZIP entry from a Blob/File using its Central Directory entry.
 */
export async function readZipEntryBytesFromBlob(
  blob: Blob,
  entry: ZipCentralEntry
): Promise<Uint8Array | null> {
  if (entry.localHeaderOffset < 0 || entry.localHeaderOffset + 30 > blob.size) {
    return null;
  }
  const headerSlice = new Uint8Array(
    await blob.slice(entry.localHeaderOffset, Math.min(blob.size, entry.localHeaderOffset + 30)).arrayBuffer()
  );
  if (
    headerSlice.length < 30 ||
    headerSlice[0] !== 0x50 ||
    headerSlice[1] !== 0x4b ||
    headerSlice[2] !== 0x03 ||
    headerSlice[3] !== 0x04
  ) {
    return null;
  }

  const localFnLen = readU16LE(headerSlice, 26);
  const localExLen = readU16LE(headerSlice, 28);
  const dataStart = entry.localHeaderOffset + 30 + localFnLen + localExLen;
  if (dataStart + entry.compressedSize > blob.size) {
    return null;
  }

  // Cap single metadata entry at 16 MB
  if (entry.uncompressedSize > 16 * 1024 * 1024 || entry.compressedSize > 16 * 1024 * 1024) {
    return null;
  }

  const rawData = new Uint8Array(
    await blob.slice(dataStart, dataStart + entry.compressedSize).arrayBuffer()
  );
  if (entry.compressionMethod === 0) {
    return rawData;
  }
  if (entry.compressionMethod === 8) {
    try {
      return inflateSync(rawData);
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Builds a compact tail buffer for backend upload validation (`init_package_upload`) containing
 * the ZIP Central Directory (or the critical manifest entries + EOCD tail if CD > 400 KB).
 */
export async function buildZipValidationTailSlice(blob: Blob): Promise<Uint8Array | undefined> {
  if (blob.size <= 64 * 1024) return undefined;
  const scan = await scanZipDirectoryFromBlob(blob);
  if (!scan.isZip) return undefined;

  if (scan.centralDirSize > 0 && scan.centralDirSize <= 450 * 1024) {
    return new Uint8Array(
      await blob.slice(scan.centralDirOffset, scan.centralDirOffset + scan.centralDirSize).arrayBuffer()
    );
  }

  // If Central Directory is huge (> 450 KB), pack matching manifest/bundle indicator names cleanly
  if (scan.entries.length > 0) {
    const manifestHits = scan.entries
      .filter((e) => {
        const lower = e.fileName.toLowerCase();
        return (
          lower === 'androidmanifest.xml' ||
          lower === 'bundleconfig.pb' ||
          lower === 'base/manifest/androidmanifest.xml' ||
          lower.endsWith('/manifest/androidmanifest.xml')
        );
      })
      .slice(0, 16);

    if (manifestHits.length > 0) {
      const encoder = new TextEncoder();
      const chunks: Uint8Array[] = [];
      for (const hit of manifestHits) {
        const nameBytes = encoder.encode(hit.fileName);
        const rec = new Uint8Array(46 + nameBytes.length);
        rec[0] = 0x50;
        rec[1] = 0x4b;
        rec[2] = 0x01;
        rec[3] = 0x02;
        rec[28] = nameBytes.length & 0xff;
        rec[29] = (nameBytes.length >> 8) & 0xff;
        rec.set(nameBytes, 46);
        chunks.push(rec);
      }
      const total = chunks.reduce((acc, c) => acc + c.length, 0);
      const out = new Uint8Array(total);
      let off = 0;
      for (const c of chunks) {
        out.set(c, off);
        off += c.length;
      }
      return out;
    }
  }

  // Fallback: last 256 KB
  const start = Math.max(0, blob.size - 256 * 1024);
  return new Uint8Array(await blob.slice(start, blob.size).arrayBuffer());
}
