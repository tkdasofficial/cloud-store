import { unzipSync } from 'fflate';
import {
  readZipEntryBytesFromBlob,
  scanZipDirectoryFromBlob,
  type ZipCentralEntry,
} from './zipInspect';

export type BuildMetadataSource =
  | 'manifest'
  | 'axml'
  | 'aab'
  | 'archive'
  | 'filename'
  | 'default';

export interface BuildMetadataResult {
  versionName: string;
  versionCode: number;
  source: BuildMetadataSource;
  sourceLabel: string;
  packageName?: string;
  detectedName?: string;
}

export function deriveVersionCodeFromSemver(versionName: string): number {
  const clean = versionName.trim().replace(/^v/i, '');
  const parts = clean.split(/[.-]/).map((segment) => {
    const n = parseInt(segment, 10);
    return Number.isFinite(n) && n >= 0 ? n : null;
  });

  const major = parts[0];
  if (major === null || major === undefined) return 10000;
  const minor = parts[1] ?? 0;
  const patch = parts[2] ?? 0;
  const code = major * 10000 + minor * 100 + Math.min(99, patch);
  return code > 0 ? code : 10000;
}

function decodeUtf16Le(bytes: Uint8Array): string {
  let out = '';
  for (let i = 0; i + 1 < bytes.length; i += 2) {
    out += String.fromCharCode(bytes[i] | (bytes[i + 1] << 8));
  }
  return out;
}

function readUint16LE(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

function readUint32LE(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readInt32LE(bytes: Uint8Array, offset: number): number {
  return (
    bytes[offset] |
    (bytes[offset + 1] << 8) |
    (bytes[offset + 2] << 16) |
    (bytes[offset + 3] << 24)
  );
}

/**
 * Parses Android Binary XML (AXML) AndroidManifest.xml for manifest attributes:
 * android:versionCode, android:versionName, and package.
 */
export function parseAndroidBinaryXmlManifest(bytes: Uint8Array): {
  versionName?: string;
  versionCode?: number;
  packageName?: string;
} | null {
  if (bytes.length < 16) return null;
  const chunkType = readUint16LE(bytes, 0);
  if (chunkType !== 0x0003) return null; // RES_XML_TYPE

  const fileSize = readUint32LE(bytes, 4);
  const headerSize = readUint16LE(bytes, 2);
  let pos = headerSize;
  const strings: string[] = [];

  const limit = Math.min(bytes.length, fileSize || bytes.length);

  while (pos + 8 <= limit) {
    const type = readUint16LE(bytes, pos);
    const cHeaderSize = readUint16LE(bytes, pos + 2);
    const chunkSize = readUint32LE(bytes, pos + 4);
    if (chunkSize < 8 || pos + chunkSize > limit) break;

    if (type === 0x0001 && cHeaderSize >= 28) {
      // RES_STRING_POOL_TYPE
      const stringCount = readUint32LE(bytes, pos + 8);
      const flags = readUint32LE(bytes, pos + 16);
      const stringsStart = readUint32LE(bytes, pos + 20);
      const isUtf8 = (flags & 0x00000100) !== 0;
      const poolDataStart = pos + stringsStart;

      for (let i = 0; i < stringCount; i++) {
        const offsetEntryPos = pos + cHeaderSize + i * 4;
        if (offsetEntryPos + 4 > pos + chunkSize) break;
        const strOffset = readUint32LE(bytes, offsetEntryPos);
        let p = poolDataStart + strOffset;
        if (p >= pos + chunkSize) {
          strings.push('');
          continue;
        }

        if (isUtf8) {
          // UTF-16 char length (varint 1 or 2 bytes)
          const u16len = bytes[p++];
          if ((u16len & 0x80) !== 0) p++;
          // UTF-8 byte length (varint 1 or 2 bytes)
          let u8len = bytes[p++];
          if ((u8len & 0x80) !== 0) {
            u8len = ((u8len & 0x7f) << 8) | bytes[p++];
          }
          const sliceEnd = Math.min(pos + chunkSize, p + u8len);
          strings.push(new TextDecoder().decode(bytes.slice(p, sliceEnd)));
        } else {
          let u16len = readUint16LE(bytes, p);
          p += 2;
          if ((u16len & 0x8000) !== 0 && p + 2 <= pos + chunkSize) {
            u16len = ((u16len & 0x7fff) << 16) | readUint16LE(bytes, p);
            p += 2;
          }
          const byteLen = u16len * 2;
          const sliceEnd = Math.min(pos + chunkSize, p + byteLen);
          strings.push(decodeUtf16Le(bytes.slice(p, sliceEnd)));
        }
      }
    } else if (type === 0x0102 && pos + 36 <= limit) {
      // RES_XML_START_ELEMENT_TYPE
      const nameIdx = readInt32LE(bytes, pos + 20);
      const elemName = nameIdx >= 0 && nameIdx < strings.length ? strings[nameIdx] : '';

      if (elemName === 'manifest') {
        const attrStart = readUint16LE(bytes, pos + 24);
        const attrSize = readUint16LE(bytes, pos + 26) || 20;
        const attrCount = readUint16LE(bytes, pos + 28);
        const attrsBase = pos + cHeaderSize + attrStart;

        let versionName: string | undefined;
        let versionCode: number | undefined;
        let packageName: string | undefined;

        for (let i = 0; i < attrCount; i++) {
          const aPos = attrsBase + i * attrSize;
          if (aPos + 20 > pos + chunkSize) break;
          const attrNameIdx = readInt32LE(bytes, aPos + 4);
          const rawValueIdx = readInt32LE(bytes, aPos + 8);
          const dataType = bytes[aPos + 15];
          const data = readInt32LE(bytes, aPos + 16);
          const attrName =
            attrNameIdx >= 0 && attrNameIdx < strings.length ? strings[attrNameIdx] : '';

          if (attrName === 'versionCode') {
            if (dataType === 0x10 || dataType === 0x11) {
              if (data > 0) versionCode = data;
            } else if (dataType === 0x03 && data >= 0 && data < strings.length) {
              const parsed = parseInt(strings[data], 10);
              if (Number.isFinite(parsed) && parsed > 0) versionCode = parsed;
            } else if (rawValueIdx >= 0 && rawValueIdx < strings.length) {
              const parsed = parseInt(strings[rawValueIdx], 10);
              if (Number.isFinite(parsed) && parsed > 0) versionCode = parsed;
            }
          } else if (attrName === 'versionName') {
            if (dataType === 0x03 && data >= 0 && data < strings.length) {
              versionName = strings[data].trim();
            } else if (rawValueIdx >= 0 && rawValueIdx < strings.length) {
              versionName = strings[rawValueIdx].trim();
            }
          } else if (attrName === 'package') {
            if (dataType === 0x03 && data >= 0 && data < strings.length) {
              packageName = strings[data].trim();
            } else if (rawValueIdx >= 0 && rawValueIdx < strings.length) {
              packageName = strings[rawValueIdx].trim();
            }
          }
        }

        if (versionName || versionCode || packageName) {
          return { versionName, versionCode, packageName };
        }
      }
    }

    pos += chunkSize;
  }

  return null;
}

function parsePlainAndroidXml(text: string): {
  versionName?: string;
  versionCode?: number;
  packageName?: string;
} | null {
  if (!text.includes('<manifest')) return null;
  const verNameMatch = text.match(/android:versionName\s*=\s*["']([^"']+)["']/i);
  const verCodeMatch = text.match(/android:versionCode\s*=\s*["'](\d+)["']/i);
  const pkgMatch = text.match(/\bpackage\s*=\s*["']([^"']+)["']/i);

  const versionName = verNameMatch?.[1]?.trim();
  const versionCode = verCodeMatch ? parseInt(verCodeMatch[1], 10) : undefined;
  const packageName = pkgMatch?.[1]?.trim();

  if (!versionName && !versionCode && !packageName) return null;
  return { versionName, versionCode, packageName };
}

function parseAabProtoManifest(bytes: Uint8Array): {
  versionName?: string;
  versionCode?: number;
  packageName?: string;
} | null {
  // Check plain XML first (useful for readable/test manifests)
  const text = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
  const plain = parsePlainAndroidXml(text);
  if (plain) return plain;

  // Protobuf XmlNode encodes UTF-8 strings directly. Look for versionName / versionCode nearby.
  const semverMatch = text.match(/\b(\d+\.\d+\.\d+(?:[-+][a-zA-Z0-9.]+)?)\b/);
  const pkgMatch = text.match(/\b([a-z][a-z0-9_]*\.[a-z0-9_]+(?:\.[a-z0-9_]+)+)\b/);

  let versionCode: number | undefined;
  const codeIdx = text.indexOf('versionCode');
  if (codeIdx !== -1) {
    // Check nearby ASCII digits or protobuf integer string in a small byte window
    const windowText = text.slice(codeIdx, Math.min(text.length, codeIdx + 48));
    const digitMatch = windowText.match(/(\d{1,9})/);
    if (digitMatch) {
      const parsed = parseInt(digitMatch[1], 10);
      if (Number.isFinite(parsed) && parsed > 0) versionCode = parsed;
    }
  }

  if (semverMatch || versionCode) {
    return {
      versionName: semverMatch?.[1],
      versionCode,
      packageName: pkgMatch?.[1],
    };
  }
  return null;
}

export function extractMetadataFromFilename(fileName: string): BuildMetadataResult {
  let base = fileName.trim().replace(/\.[^.]+$/, '');

  // Match explicit build/versionCode markers like -b42, -build105, -vc203, (203)
  let explicitCode: number | undefined;
  const codePatterns = [
    /(?:^|[-_.\s])(?:build|vc|code|b)[-_.\s]?(\d{1,9})(?=$|[-_.\s])/i,
    /\s*\((\d{1,9})\)/,
  ];
  for (const re of codePatterns) {
    const m = base.match(re);
    if (m) {
      const n = parseInt(m[1], 10);
      if (Number.isFinite(n) && n > 0) {
        explicitCode = n;
        base = base.replace(re, ' ').trim();
        break;
      }
    }
  }

  // Match semver like v1.2.3 or 2.4.0 or 1.2
  const verMatch =
    base.match(/(?:^|[-_.\s])v?(\d+\.\d+\.\d+(?:[-+][a-z0-9.]+)?)(?:$|[-_.\s])/i) ||
    base.match(/(?:^|[-_.\s])v(\d+\.\d+)(?:$|[-_.\s])/i) ||
    base.match(/(\d+\.\d+\.\d+)/);

  if (verMatch?.[1]) {
    const versionName = verMatch[1];
    return {
      versionName,
      versionCode: explicitCode ?? deriveVersionCodeFromSemver(versionName),
      source: 'filename',
      sourceLabel: 'Detected from filename',
    };
  }

  if (explicitCode) {
    return {
      versionName: '1.0.0',
      versionCode: explicitCode,
      source: 'filename',
      sourceLabel: 'Detected build code from filename',
    };
  }

  return {
    versionName: '1.0.0',
    versionCode: 10000,
    source: 'default',
    sourceLabel: 'Default version metadata',
  };
}

function findEntry(
  entries: Record<string, Uint8Array>,
  matcher: (normalizedPath: string) => boolean
): [string, Uint8Array] | null {
  for (const [key, data] of Object.entries(entries)) {
    const norm = key.replace(/\\/g, '/').replace(/^\/+/, '');
    if (matcher(norm)) return [norm, data];
  }
  return null;
}

export function extractBuildMetadata(bytes: Uint8Array, fileName: string): BuildMetadataResult {
  const isZip =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06));

  if (isZip) {
    try {
      const entries = unzipSync(bytes);

      // 1. XAPK / APKM manifest.json or info.json
      const jsonEntry = findEntry(
        entries,
        (p) => p === 'manifest.json' || p === 'info.json'
      );
      if (jsonEntry) {
        try {
          const parsed = JSON.parse(new TextDecoder().decode(jsonEntry[1])) as Record<
            string,
            unknown
          >;
          const vName = String(
            parsed.version_name ?? parsed.versionName ?? parsed.version ?? ''
          ).trim();
          const rawCode = Number(parsed.version_code ?? parsed.versionCode ?? 0);
          const vCode =
            Number.isFinite(rawCode) && rawCode > 0
              ? Math.round(rawCode)
              : vName
              ? deriveVersionCodeFromSemver(vName)
              : 0;
          const pkg = String(parsed.package_name ?? parsed.packageName ?? '').trim() || undefined;
          const detName = String(parsed.name ?? '').trim() || undefined;

          if (vName || vCode > 0) {
            const finalName = vName || '1.0.0';
            return {
              versionName: finalName,
              versionCode: vCode > 0 ? vCode : deriveVersionCodeFromSemver(finalName),
              source: 'manifest',
              sourceLabel: `Extracted from ${jsonEntry[0]}`,
              packageName: pkg,
              detectedName: detName,
            };
          }
        } catch {
          // ignore invalid json
        }
      }

      // 2. Standard APK AndroidManifest.xml
      const apkManifest = findEntry(entries, (p) => p === 'AndroidManifest.xml');
      if (apkManifest) {
        const axml = parseAndroidBinaryXmlManifest(apkManifest[1]);
        const plain = !axml
          ? parsePlainAndroidXml(new TextDecoder('utf-8', { fatal: false }).decode(apkManifest[1]))
          : null;
        const hit = axml || plain;
        if (hit && (hit.versionName || hit.versionCode)) {
          const fallback = extractMetadataFromFilename(fileName);
          const versionName = hit.versionName || fallback.versionName;
          return {
            versionName,
            versionCode: hit.versionCode ?? deriveVersionCodeFromSemver(versionName),
            source: 'axml',
            sourceLabel: 'Extracted from AndroidManifest.xml',
            packageName: hit.packageName,
          };
        }
      }

      // 3. AAB base/manifest/AndroidManifest.xml
      const aabManifest = findEntry(
        entries,
        (p) => p === 'base/manifest/AndroidManifest.xml' || p.endsWith('/manifest/AndroidManifest.xml')
      );
      if (aabManifest) {
        const parsedAab = parseAabProtoManifest(aabManifest[1]);
        if (parsedAab && (parsedAab.versionName || parsedAab.versionCode)) {
          const fallback = extractMetadataFromFilename(fileName);
          const versionName = parsedAab.versionName || fallback.versionName;
          return {
            versionName,
            versionCode: parsedAab.versionCode ?? deriveVersionCodeFromSemver(versionName),
            source: 'aab',
            sourceLabel: 'Extracted from App Bundle manifest',
            packageName: parsedAab.packageName,
          };
        }
      }

      // 4. Nested APK inside XAPK / APKS
      const nestedApk = findEntry(entries, (p) => p.toLowerCase().endsWith('.apk'));
      if (nestedApk) {
        const nestedMeta = extractBuildMetadata(nestedApk[1], nestedApk[0]);
        if (nestedMeta.source === 'axml' || nestedMeta.source === 'manifest') {
          return nestedMeta;
        }
      }

      // 5. macOS Info.plist
      const infoPlist = findEntry(entries, (p) => p.endsWith('/Info.plist') || p === 'Info.plist');
      if (infoPlist) {
        const plist = new TextDecoder('utf-8', { fatal: false }).decode(infoPlist[1]);
        const shortVer = plist.match(
          /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/i
        )?.[1];
        const buildVer = plist.match(
          /<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/i
        )?.[1];
        if (shortVer || buildVer) {
          const vName = (shortVer || buildVer || '1.0.0').trim();
          const numericBuild = buildVer ? parseInt(buildVer, 10) : NaN;
          return {
            versionName: vName,
            versionCode:
              Number.isFinite(numericBuild) && numericBuild > 0
                ? numericBuild
                : deriveVersionCodeFromSemver(vName),
            source: 'archive',
            sourceLabel: 'Extracted from Info.plist',
          };
        }
      }

      // 6. Windows AppxManifest.xml
      const appxManifest = findEntry(entries, (p) => p === 'AppxManifest.xml');
      if (appxManifest) {
        const xml = new TextDecoder('utf-8', { fatal: false }).decode(appxManifest[1]);
        const identityVer = xml.match(/<Identity[^>]*\bVersion\s*=\s*["']([^"']+)["']/i)?.[1];
        if (identityVer) {
          const clean = identityVer.trim();
          return {
            versionName: clean,
            versionCode: deriveVersionCodeFromSemver(clean),
            source: 'archive',
            sourceLabel: 'Extracted from AppxManifest.xml',
          };
        }
      }

      // 7. package.json
      const pkgJson = findEntry(entries, (p) => p === 'package.json' || p.endsWith('/package.json'));
      if (pkgJson) {
        try {
          const parsed = JSON.parse(new TextDecoder().decode(pkgJson[1])) as Record<
            string,
            unknown
          >;
          const ver = String(parsed.version ?? '').trim();
          if (ver) {
            return {
              versionName: ver,
              versionCode: deriveVersionCodeFromSemver(ver),
              source: 'archive',
              sourceLabel: 'Extracted from package.json',
              detectedName: typeof parsed.name === 'string' ? parsed.name : undefined,
            };
          }
        } catch {
          // ignore
        }
      }
    } catch {
      // Fallback to filename if archive is malformed or streamed partially
    }
  }

  return extractMetadataFromFilename(fileName);
}

function pickZipEntry(
  entries: ZipCentralEntry[],
  matcher: (normalizedPath: string) => boolean
): ZipCentralEntry | null {
  for (const entry of entries) {
    const norm = entry.fileName.replace(/\\/g, '/').replace(/^\/+/, '');
    if (matcher(norm)) return entry;
  }
  return null;
}

async function extractZipMetadataFromBlob(
  blob: Blob,
  fileName: string
): Promise<BuildMetadataResult | null> {
  const scan = await scanZipDirectoryFromBlob(blob);
  if (!scan.isZip || scan.entries.length === 0) return null;

  // 1. XAPK / APKM manifest.json or info.json
  const jsonEntry = pickZipEntry(
    scan.entries,
    (p) => p === 'manifest.json' || p === 'info.json'
  );
  if (jsonEntry) {
    const raw = await readZipEntryBytesFromBlob(blob, jsonEntry);
    if (raw) {
      try {
        const parsed = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
        const vName = String(
          parsed.version_name ?? parsed.versionName ?? parsed.version ?? ''
        ).trim();
        const rawCode = Number(parsed.version_code ?? parsed.versionCode ?? 0);
        const vCode =
          Number.isFinite(rawCode) && rawCode > 0
            ? Math.round(rawCode)
            : vName
            ? deriveVersionCodeFromSemver(vName)
            : 0;
        const pkg = String(parsed.package_name ?? parsed.packageName ?? '').trim() || undefined;
        const detName = String(parsed.name ?? '').trim() || undefined;

        if (vName || vCode > 0) {
          const finalName = vName || '1.0.0';
          return {
            versionName: finalName,
            versionCode: vCode > 0 ? vCode : deriveVersionCodeFromSemver(finalName),
            source: 'manifest',
            sourceLabel: `Extracted from ${jsonEntry.fileName}`,
            packageName: pkg,
            detectedName: detName,
          };
        }
      } catch {
        // ignore invalid json
      }
    }
  }

  // 2. Standard APK AndroidManifest.xml
  const apkEntry = pickZipEntry(scan.entries, (p) => p === 'AndroidManifest.xml');
  if (apkEntry) {
    const raw = await readZipEntryBytesFromBlob(blob, apkEntry);
    if (raw) {
      const axml = parseAndroidBinaryXmlManifest(raw);
      const plain = !axml
        ? parsePlainAndroidXml(new TextDecoder('utf-8', { fatal: false }).decode(raw))
        : null;
      const hit = axml || plain;
      if (hit && (hit.versionName || hit.versionCode || hit.packageName)) {
        const fallback = extractMetadataFromFilename(fileName);
        const versionName = hit.versionName || fallback.versionName;
        return {
          versionName,
          versionCode: hit.versionCode ?? deriveVersionCodeFromSemver(versionName),
          source: 'axml',
          sourceLabel: 'Extracted from AndroidManifest.xml',
          packageName: hit.packageName,
        };
      }
    }
  }

  // 3. AAB base/manifest/AndroidManifest.xml
  const aabEntry = pickZipEntry(
    scan.entries,
    (p) => p === 'base/manifest/AndroidManifest.xml' || p.endsWith('/manifest/AndroidManifest.xml')
  );
  if (aabEntry) {
    const raw = await readZipEntryBytesFromBlob(blob, aabEntry);
    if (raw) {
      const parsedAab = parseAabProtoManifest(raw);
      if (parsedAab && (parsedAab.versionName || parsedAab.versionCode)) {
        const fallback = extractMetadataFromFilename(fileName);
        const versionName = parsedAab.versionName || fallback.versionName;
        return {
          versionName,
          versionCode: parsedAab.versionCode ?? deriveVersionCodeFromSemver(versionName),
          source: 'aab',
          sourceLabel: 'Extracted from App Bundle manifest',
          packageName: parsedAab.packageName,
        };
      }
    }
  }

  // 4. Nested APK inside XAPK / APKS
  const nestedApkEntry = pickZipEntry(scan.entries, (p) => p.toLowerCase().endsWith('.apk'));
  if (nestedApkEntry && nestedApkEntry.uncompressedSize <= 120 * 1024 * 1024) {
    const rawNested = await readZipEntryBytesFromBlob(blob, nestedApkEntry);
    if (rawNested) {
      const nestedCopy = new Uint8Array(rawNested.byteLength);
      nestedCopy.set(rawNested);
      const nestedMeta = await extractZipMetadataFromBlob(
        new Blob([nestedCopy]),
        nestedApkEntry.fileName
      );
      if (nestedMeta && (nestedMeta.source === 'axml' || nestedMeta.source === 'manifest')) {
        return nestedMeta;
      }
    }
  }

  // 5. macOS Info.plist
  const infoPlistEntry = pickZipEntry(
    scan.entries,
    (p) => p.endsWith('/Info.plist') || p === 'Info.plist'
  );
  if (infoPlistEntry) {
    const raw = await readZipEntryBytesFromBlob(blob, infoPlistEntry);
    if (raw) {
      const plist = new TextDecoder('utf-8', { fatal: false }).decode(raw);
      const shortVer = plist.match(
        /<key>CFBundleShortVersionString<\/key>\s*<string>([^<]+)<\/string>/i
      )?.[1];
      const buildVer = plist.match(
        /<key>CFBundleVersion<\/key>\s*<string>([^<]+)<\/string>/i
      )?.[1];
      if (shortVer || buildVer) {
        const vName = (shortVer || buildVer || '1.0.0').trim();
        const numericBuild = buildVer ? parseInt(buildVer, 10) : NaN;
        return {
          versionName: vName,
          versionCode:
            Number.isFinite(numericBuild) && numericBuild > 0
              ? numericBuild
              : deriveVersionCodeFromSemver(vName),
          source: 'archive',
          sourceLabel: 'Extracted from Info.plist',
        };
      }
    }
  }

  // 6. Windows AppxManifest.xml
  const appxEntry = pickZipEntry(scan.entries, (p) => p === 'AppxManifest.xml');
  if (appxEntry) {
    const raw = await readZipEntryBytesFromBlob(blob, appxEntry);
    if (raw) {
      const xml = new TextDecoder('utf-8', { fatal: false }).decode(raw);
      const identityVer = xml.match(/<Identity[^>]*\bVersion\s*=\s*["']([^"']+)["']/i)?.[1];
      if (identityVer) {
        const clean = identityVer.trim();
        return {
          versionName: clean,
          versionCode: deriveVersionCodeFromSemver(clean),
          source: 'archive',
          sourceLabel: 'Extracted from AppxManifest.xml',
        };
      }
    }
  }

  // 7. package.json
  const pkgJsonEntry = pickZipEntry(
    scan.entries,
    (p) => p === 'package.json' || p.endsWith('/package.json')
  );
  if (pkgJsonEntry) {
    const raw = await readZipEntryBytesFromBlob(blob, pkgJsonEntry);
    if (raw) {
      try {
        const parsed = JSON.parse(new TextDecoder().decode(raw)) as Record<string, unknown>;
        const ver = String(parsed.version ?? '').trim();
        if (ver) {
          return {
            versionName: ver,
            versionCode: deriveVersionCodeFromSemver(ver),
            source: 'archive',
            sourceLabel: 'Extracted from package.json',
            detectedName: typeof parsed.name === 'string' ? parsed.name : undefined,
          };
        }
      } catch {
        // ignore
      }
    }
  }

  return null;
}

const MAX_IN_MEMORY_INSPECT_BYTES = 80 * 1024 * 1024;

export async function extractBuildMetadataFromFile(file: File): Promise<BuildMetadataResult> {
  try {
    const targeted = await extractZipMetadataFromBlob(file, file.name);
    if (targeted) return targeted;
  } catch {
    // Fall through to full-buffer / filename fallback
  }

  if (file.size <= MAX_IN_MEMORY_INSPECT_BYTES) {
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      return extractBuildMetadata(bytes, file.name);
    } catch {
      return extractMetadataFromFilename(file.name);
    }
  }
  return extractMetadataFromFilename(file.name);
}
