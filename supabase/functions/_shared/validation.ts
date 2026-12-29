// Shared server-side format validation, magic-byte inspection, and SVG sanitization

export type ProductTypeId = 'apps' | 'games' | 'books' | 'assets';
export type MediaKind = 'icon' | 'screenshot' | 'preview' | 'promotional' | 'collection_hero';

export const ALLOWED_PACKAGE_FORMATS: Record<ProductTypeId, readonly string[]> = {
  apps: [
    'APK',
    'AAB',
    'XAPK',
    'APKS',
    'APKM',
    'OBB',
    'EXE',
    'MSI',
    'MSIX',
    'APPX',
    'APP',
    'DMG',
    'PKG',
    'ZIP',
  ],
  games: [
    'APK',
    'AAB',
    'XAPK',
    'APKS',
    'APKM',
    'OBB',
    'EXE',
    'MSI',
    'MSIX',
    'APPX',
    'APP',
    'DMG',
    'PKG',
    'APPIMAGE',
    'ZIP',
  ],
  books: [
    'EPUB',
    'MOBI',
    'AZW',
    'AZW3',
    'PDF',
    'KFX',
    'FB2',
    'DJVU',
    'CBR',
    'CBZ',
    'TXT',
    'RTF',
    'LIT',
    'IBA',
  ],
  assets: [
    'SVG',
    'DXF',
    'DWG',
    'AI',
    'EPS',
    'PDF',
    'PSD',
    'PSB',
    'PNG',
    'JPG',
    'JPEG',
    'WEBP',
    'GIF',
    'TIFF',
    'BMP',
    'JSON',
    'ATLAS',
    'FLA',
    'SWF',
    'MOC3',
    'GLTF',
    'GLB',
    'FBX',
    'OBJ',
    'MTL',
    'USD',
    'USDZ',
    'DAE',
    'VRM',
    'STL',
    '3MF',
    'STEP',
    'STP',
    'IGES',
    'IGS',
    'PLY',
    'BLEND',
    'MA',
    'MB',
    'MAX',
    'C4D',
    'ZTL',
    'ZPR',
    'SKP',
    '3DS',
    'ZIP',
    'WAV',
    'FLAC',
    'MP3',
    'OTF',
    'TTF',
    'WOFF2',
  ],
};

export const FORMAT_MIME_TYPES: Record<string, string> = {
  APK: 'application/vnd.android.package-archive',
  AAB: 'application/octet-stream',
  XAPK: 'application/vnd.android.package-archive',
  APKS: 'application/zip',
  APKM: 'application/zip',
  OBB: 'application/octet-stream',
  EXE: 'application/vnd.microsoft.portable-executable',
  MSI: 'application/x-msi',
  MSIX: 'application/msix',
  APPX: 'application/appx',
  APP: 'application/octet-stream',
  DMG: 'application/x-apple-diskimage',
  PKG: 'application/x-newton-compatible-pkg',
  APPIMAGE: 'application/x-executable',
  ZIP: 'application/zip',
  PDF: 'application/pdf',
  EPUB: 'application/epub+zip',
  MOBI: 'application/x-mobipocket-ebook',
  AZW: 'application/vnd.amazon.ebook',
  AZW3: 'application/vnd.amazon.ebook',
  KFX: 'application/octet-stream',
  FB2: 'application/x-fictionbook+xml',
  DJVU: 'image/vnd.djvu',
  CBR: 'application/vnd.comicbook-rar',
  CBZ: 'application/vnd.comicbook+zip',
  TXT: 'text/plain',
  RTF: 'application/rtf',
  LIT: 'application/x-ms-reader',
  IBA: 'application/x-ibooks+zip',
  PNG: 'image/png',
  JPG: 'image/jpeg',
  JPEG: 'image/jpeg',
  SVG: 'image/svg+xml',
  WEBP: 'image/webp',
  GIF: 'image/gif',
  BMP: 'image/bmp',
  TIFF: 'image/tiff',
  PSD: 'image/vnd.adobe.photoshop',
  PSB: 'image/vnd.adobe.photoshop',
  AI: 'application/postscript',
  EPS: 'application/postscript',
  DXF: 'image/vnd.dxf',
  DWG: 'image/vnd.dwg',
  JSON: 'application/json',
  ATLAS: 'text/plain',
  FLA: 'application/octet-stream',
  SWF: 'application/x-shockwave-flash',
  MOC3: 'application/octet-stream',
  OBJ: 'model/obj',
  MTL: 'model/mtl',
  FBX: 'application/octet-stream',
  GLB: 'model/gltf-binary',
  GLTF: 'model/gltf+json',
  BLEND: 'application/x-blender',
  STL: 'model/stl',
  '3MF': 'model/3mf',
  USD: 'model/vnd.usd',
  USDZ: 'model/vnd.usdz+zip',
  DAE: 'model/vnd.collada+xml',
  VRM: 'model/gltf-binary',
  STEP: 'model/step',
  STP: 'model/step',
  IGES: 'model/iges',
  IGS: 'model/iges',
  PLY: 'model/ply',
  MA: 'application/octet-stream',
  MB: 'application/octet-stream',
  MAX: 'application/octet-stream',
  C4D: 'application/octet-stream',
  ZTL: 'application/octet-stream',
  ZPR: 'application/octet-stream',
  SKP: 'application/vnd.sketchup.skp',
  '3DS': 'application/x-3ds',
  WAV: 'audio/wav',
  FLAC: 'audio/flac',
  MP3: 'audio/mpeg',
  OTF: 'font/otf',
  TTF: 'font/ttf',
  WOFF2: 'font/woff2',
};

export function extractExtension(fileName: string): string {
  const clean = fileName.trim().split('?')[0];
  const idx = clean.lastIndexOf('.');
  if (idx <= 0 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1).toUpperCase();
}

export function sanitizeStorageFileName(fileName: string, fallback = 'file'): string {
  const base = fileName
    .replace(/[\x00-\x1f\x7f\\/:*?"<>|]/g, '-')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
  return base || fallback;
}

function startsWithAscii(bytes: Uint8Array, prefix: string, offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[offset + i] !== prefix.charCodeAt(i)) return false;
  }
  return true;
}

function containsAscii(bytes: Uint8Array, needle: string, maxScan = 512 * 1024): boolean {
  const limit = Math.min(bytes.length, maxScan);
  const target = new TextEncoder().encode(needle);
  outer: for (let i = 0; i <= limit - target.length; i++) {
    for (let j = 0; j < target.length; j++) {
      if (bytes[i + j] !== target[j]) continue outer;
    }
    return true;
  }
  return false;
}

function hasZipSignature(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06))
  );
}

const ZIP_CONTAINER_FORMATS = new Set([
  'ZIP',
  'AAB',
  'XAPK',
  'APKS',
  'APKM',
  'MSIX',
  'APPX',
  'EPUB',
  'CBZ',
  'USDZ',
  '3MF',
  'IBA',
]);

function scanCentralDirNames(buffer: Uint8Array): string[] {
  const names: string[] = [];
  for (let i = 0; i + 46 <= buffer.length; i++) {
    if (
      buffer[i] === 0x50 &&
      buffer[i + 1] === 0x4b &&
      buffer[i + 2] === 0x01 &&
      buffer[i + 3] === 0x02
    ) {
      const fnLen = (buffer[i + 28] | (buffer[i + 29] << 8)) >>> 0;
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

export function validateApkHeaderBytes(
  bytes: Uint8Array,
  tailBytes?: Uint8Array
): { valid: boolean; error?: string } {
  if (!hasZipSignature(bytes)) {
    return {
      valid: false,
      error: 'Invalid APK package: file does not contain a valid Android APK ZIP container.',
    };
  }

  const tailCdNames = tailBytes && tailBytes.length > 0 ? scanCentralDirNames(tailBytes) : [];
  const hasCdNames = tailCdNames.length > 0;

  // Reject Android App Bundle (.aab) disguised as .apk
  const isDisguisedAab =
    tailCdNames.some(
      (n) =>
        n === 'BundleConfig.pb' ||
        n === 'base/manifest/AndroidManifest.xml' ||
        n.endsWith('/manifest/AndroidManifest.xml')
    ) ||
    containsAscii(bytes, 'BundleConfig.pb', bytes.length) ||
    containsAscii(bytes, 'base/manifest/AndroidManifest.xml', bytes.length) ||
    Boolean(
      !hasCdNames &&
        tailBytes &&
        (containsAscii(tailBytes, 'BundleConfig.pb', tailBytes.length) ||
          containsAscii(tailBytes, 'base/manifest/AndroidManifest.xml', tailBytes.length))
    );

  if (isDisguisedAab) {
    return {
      valid: false,
      error: 'Android App Bundle (.aab) structure detected inside .apk filename. Upload with .aab extension or compile to .apk.',
    };
  }

  const hasAndroidManifest =
    tailCdNames.some((n) => n === 'AndroidManifest.xml') ||
    containsAscii(bytes, 'AndroidManifest.xml', bytes.length) ||
    Boolean(tailBytes && containsAscii(tailBytes, 'AndroidManifest.xml', tailBytes.length));

  if (!hasAndroidManifest) {
    return {
      valid: false,
      error: 'Invalid APK package: AndroidManifest.xml entry was not found in the archive header.',
    };
  }
  return { valid: true };
}

/**
 * Lightweight magic-byte check for chunk 0 after `init_package_upload` has already validated
 * extension, format allow-list, and the full ZIP Central Directory (including AndroidManifest.xml).
 */
export function validatePackageChunkSignature(
  fileName: string,
  headerBytes: Uint8Array
): { valid: boolean; error?: string } {
  if (headerBytes.length < 4) return { valid: true };
  const ext = extractExtension(fileName);
  if (ext === 'APK' || ZIP_CONTAINER_FORMATS.has(ext)) {
    if (!hasZipSignature(headerBytes)) {
      return {
        valid: false,
        error: `Invalid .${ext.toLowerCase()} package: ZIP archive signature missing.`,
      };
    }
    return { valid: true };
  }
  if (ext === 'PDF' && !startsWithAscii(headerBytes, '%PDF-')) {
    return { valid: false, error: 'Invalid PDF file signature.' };
  }
  if (ext === 'EXE' && !(headerBytes[0] === 0x4d && headerBytes[1] === 0x5a)) {
    return { valid: false, error: 'Invalid Windows EXE header.' };
  }
  if (
    ext === 'MSI' &&
    !(
      headerBytes[0] === 0xd0 &&
      headerBytes[1] === 0xcf &&
      headerBytes[2] === 0x11 &&
      headerBytes[3] === 0xe0
    )
  ) {
    return { valid: false, error: 'Invalid Windows MSI header.' };
  }
  return { valid: true };
}

export function validatePackageExtensionAndHeader(
  productType: ProductTypeId,
  fileName: string,
  headerBytes?: Uint8Array,
  tailBytes?: Uint8Array
): { valid: boolean; format: string; mimeType: string; error?: string } {
  const ext = extractExtension(fileName);
  if (!ext) {
    return {
      valid: false,
      format: '',
      mimeType: 'application/octet-stream',
      error: 'Package file must include a valid file extension.',
    };
  }

  const allowed = ALLOWED_PACKAGE_FORMATS[productType] ?? [];
  if (!allowed.includes(ext)) {
    return {
      valid: false,
      format: ext,
      mimeType: 'application/octet-stream',
      error: `Format .${ext.toLowerCase()} is not allowed for ${productType}.`,
    };
  }

  if (headerBytes && headerBytes.length >= 4) {
    if (ext === 'APK') {
      const apkCheck = validateApkHeaderBytes(headerBytes, tailBytes);
      if (!apkCheck.valid) {
        return {
          valid: false,
          format: ext,
          mimeType: FORMAT_MIME_TYPES.APK,
          error: apkCheck.error,
        };
      }
    } else if (ZIP_CONTAINER_FORMATS.has(ext)) {
      if (!hasZipSignature(headerBytes)) {
        return {
          valid: false,
          format: ext,
          mimeType: FORMAT_MIME_TYPES[ext] ?? 'application/zip',
          error: `File signature does not match a valid .${ext.toLowerCase()} archive.`,
        };
      }
    } else if (ext === 'PDF') {
      if (!startsWithAscii(headerBytes, '%PDF-')) {
        return {
          valid: false,
          format: ext,
          mimeType: FORMAT_MIME_TYPES.PDF,
          error: 'Invalid PDF file signature.',
        };
      }
    } else if (ext === 'PNG') {
      if (
        !(
          headerBytes[0] === 0x89 &&
          headerBytes[1] === 0x50 &&
          headerBytes[2] === 0x4e &&
          headerBytes[3] === 0x47
        )
      ) {
        return { valid: false, format: ext, mimeType: 'image/png', error: 'Invalid PNG file header.' };
      }
    } else if (ext === 'JPG' || ext === 'JPEG') {
      if (!(headerBytes[0] === 0xff && headerBytes[1] === 0xd8 && headerBytes[2] === 0xff)) {
        return { valid: false, format: ext, mimeType: 'image/jpeg', error: 'Invalid JPEG file header.' };
      }
    } else if (ext === 'WEBP') {
      if (!isWebpBytes(headerBytes)) {
        return { valid: false, format: ext, mimeType: 'image/webp', error: 'Invalid WebP file header.' };
      }
    } else if (ext === 'GIF') {
      if (!(startsWithAscii(headerBytes, 'GIF87a') || startsWithAscii(headerBytes, 'GIF89a'))) {
        return { valid: false, format: ext, mimeType: 'image/gif', error: 'Invalid GIF file header.' };
      }
    } else if (ext === 'BMP') {
      if (!startsWithAscii(headerBytes, 'BM')) {
        return { valid: false, format: ext, mimeType: 'image/bmp', error: 'Invalid BMP file header.' };
      }
    } else if (ext === 'TIFF') {
      if (
        !(
          (headerBytes[0] === 0x49 && headerBytes[1] === 0x49 && headerBytes[2] === 0x2a && headerBytes[3] === 0x00) ||
          (headerBytes[0] === 0x4d && headerBytes[1] === 0x4d && headerBytes[2] === 0x00 && headerBytes[3] === 0x2a)
        )
      ) {
        return { valid: false, format: ext, mimeType: 'image/tiff', error: 'Invalid TIFF file header.' };
      }
    } else if (ext === 'EXE') {
      if (!(headerBytes[0] === 0x4d && headerBytes[1] === 0x5a)) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.EXE, error: 'Invalid Windows EXE header.' };
      }
    } else if (ext === 'MSI') {
      if (!(headerBytes[0] === 0xd0 && headerBytes[1] === 0xcf && headerBytes[2] === 0x11 && headerBytes[3] === 0xe0)) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.MSI, error: 'Invalid Windows MSI header.' };
      }
    } else if (ext === 'GLB' || ext === 'VRM') {
      if (!startsWithAscii(headerBytes, 'glTF')) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES[ext], error: `Invalid binary .${ext.toLowerCase()} header.` };
      }
    } else if (ext === 'PSD' || ext === 'PSB') {
      if (!startsWithAscii(headerBytes, '8BPS')) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES[ext], error: `Invalid Adobe .${ext.toLowerCase()} header.` };
      }
    } else if (ext === 'BLEND') {
      if (
        !(
          startsWithAscii(headerBytes, 'BLENDER') ||
          (headerBytes[0] === 0x1f && headerBytes[1] === 0x8b) ||
          (headerBytes[0] === 0x28 && headerBytes[1] === 0xb5 && headerBytes[2] === 0x2f && headerBytes[3] === 0xfd)
        )
      ) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.BLEND, error: 'Invalid Blender (.blend) header.' };
      }
    } else if (ext === 'SWF') {
      if (!(startsWithAscii(headerBytes, 'FWS') || startsWithAscii(headerBytes, 'CWS') || startsWithAscii(headerBytes, 'ZWS'))) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.SWF, error: 'Invalid Flash SWF signature.' };
      }
    } else if (ext === 'CBR') {
      if (!(startsWithAscii(headerBytes, 'Rar!') || hasZipSignature(headerBytes))) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.CBR, error: 'Invalid CBR archive header.' };
      }
    } else if (ext === 'DJVU') {
      if (!startsWithAscii(headerBytes, 'AT&TFORM')) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.DJVU, error: 'Invalid DjVu signature.' };
      }
    } else if (ext === 'RTF') {
      if (!startsWithAscii(headerBytes, '{\\rtf')) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.RTF, error: 'Invalid RTF signature.' };
      }
    } else if (ext === 'SVG') {
      const text = new TextDecoder().decode(headerBytes.slice(0, Math.min(headerBytes.length, 8192)));
      if (!/<svg[\s>]/i.test(text)) {
        return { valid: false, format: ext, mimeType: 'image/svg+xml', error: 'Invalid SVG document.' };
      }
    }
  }

  return {
    valid: true,
    format: ext,
    mimeType: FORMAT_MIME_TYPES[ext] ?? 'application/octet-stream',
  };
}

export function isWebpBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 12 &&
    startsWithAscii(bytes, 'RIFF', 0) &&
    startsWithAscii(bytes, 'WEBP', 8)
  );
}

export function isPngBytes(bytes: Uint8Array): boolean {
  return (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  );
}

export function sanitizeSvgContent(rawSvg: string): { valid: boolean; sanitized?: string; error?: string } {
  const trimmed = rawSvg.trim();
  if (!/<svg[\s>]/i.test(trimmed)) {
    return { valid: false, error: 'Uploaded SVG does not contain a valid <svg> root element.' };
  }

  // Strip dangerous script/foreignObject/iframe/object/embed tags and active handlers
  let clean = trimmed
    .replace(/<\?xml[\s\S]*?\?>/gi, '')
    .replace(/<!DOCTYPE[\s\S]*?>/gi, '')
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<script[^>]*\/>/gi, '')
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, '')
    .replace(/<(iframe|object|embed|meta|link|base)[\s\S]*?(?:<\/\1>|\/?>)/gi, '')
    .replace(/\son[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
    .replace(/(href|xlink:href)\s*=\s*(?:"\s*(?:javascript:|data:text\/html|https?:)[^"]*"|'\s*(?:javascript:|data:text\/html|https?:)[^']*')/gi, '');

  if (/javascript:|<script|foreignObject/i.test(clean)) {
    return { valid: false, error: 'SVG contains disallowed executable content.' };
  }

  // Ensure UTF-8 XML header is clean
  if (!clean.toLowerCase().startsWith('<svg')) {
    const startIdx = clean.toLowerCase().indexOf('<svg');
    if (startIdx < 0) {
      return { valid: false, error: 'Invalid SVG markup after sanitization.' };
    }
    clean = clean.slice(startIdx);
  }

  return { valid: true, sanitized: clean };
}

export function validateMediaUpload(
  mediaType: MediaKind,
  fileName: string,
  bytes: Uint8Array
): { valid: boolean; mimeType: string; processedBytes: Uint8Array; error?: string } {
  const ext = extractExtension(fileName);

  if (mediaType === 'icon') {
    if (ext === 'WEBP' || isWebpBytes(bytes)) {
      if (!isWebpBytes(bytes)) {
        return { valid: false, mimeType: 'image/webp', processedBytes: bytes, error: 'Invalid WebP icon file.' };
      }
      return { valid: true, mimeType: 'image/webp', processedBytes: bytes };
    }
    if (ext === 'PNG' || isPngBytes(bytes)) {
      if (!isPngBytes(bytes)) {
        return { valid: false, mimeType: 'image/png', processedBytes: bytes, error: 'Invalid PNG icon file.' };
      }
      return { valid: true, mimeType: 'image/png', processedBytes: bytes };
    }
    if (ext === 'SVG') {
      const rawText = new TextDecoder().decode(bytes);
      const svgCheck = sanitizeSvgContent(rawText);
      if (!svgCheck.valid || !svgCheck.sanitized) {
        return {
          valid: false,
          mimeType: 'image/svg+xml',
          processedBytes: bytes,
          error: svgCheck.error ?? 'Invalid SVG icon.',
        };
      }
      return {
        valid: true,
        mimeType: 'image/svg+xml',
        processedBytes: new TextEncoder().encode(svgCheck.sanitized),
      };
    }
    return {
      valid: false,
      mimeType: 'application/octet-stream',
      processedBytes: bytes,
      error: 'Product icons must be PNG, WebP, or SVG.',
    };
  }

  // Screenshots, Previews, Promotional, Collection Hero MUST be WebP only
  if (ext !== 'WEBP' || !isWebpBytes(bytes)) {
    return {
      valid: false,
      mimeType: 'image/webp',
      processedBytes: bytes,
      error: 'Screenshots, previews, and promotional artwork must be WebP (.webp) files.',
    };
  }

  return { valid: true, mimeType: 'image/webp', processedBytes: bytes };
}

export function formatBytesLabel(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}

export async function computeSha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await crypto.subtle.digest('SHA-256', copy);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
