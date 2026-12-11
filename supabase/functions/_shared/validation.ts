// Shared server-side format validation, magic-byte inspection, and SVG sanitization

export type ProductTypeId = 'apps' | 'games' | 'books' | 'assets';
export type MediaKind = 'icon' | 'screenshot' | 'preview' | 'promotional' | 'collection_hero';

export const ALLOWED_PACKAGE_FORMATS: Record<ProductTypeId, readonly string[]> = {
  apps: ['APK'],
  games: ['ZIP', 'APK', 'DMG', 'EXE', 'APPIMAGE'],
  books: ['PDF', 'EPUB', 'MOBI', 'AZW3'],
  assets: [
    'PNG',
    'JPG',
    'JPEG',
    'SVG',
    'PSD',
    'AI',
    'TIFF',
    'WEBP',
    'OBJ',
    'FBX',
    'GLB',
    'GLTF',
    'BLEND',
    'STL',
    'USD',
    'USDZ',
    'DAE',
    '3DS',
    'ZIP',
    'JSON',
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
  ZIP: 'application/zip',
  DMG: 'application/x-apple-diskimage',
  EXE: 'application/vnd.microsoft.portable-executable',
  APPIMAGE: 'application/x-executable',
  PDF: 'application/pdf',
  EPUB: 'application/epub+zip',
  MOBI: 'application/x-mobipocket-ebook',
  AZW3: 'application/vnd.amazon.ebook',
  PNG: 'image/png',
  JPG: 'image/jpeg',
  JPEG: 'image/jpeg',
  SVG: 'image/svg+xml',
  WEBP: 'image/webp',
  PSD: 'image/vnd.adobe.photoshop',
  AI: 'application/postscript',
  TIFF: 'image/tiff',
  OBJ: 'model/obj',
  FBX: 'application/octet-stream',
  GLB: 'model/gltf-binary',
  GLTF: 'model/gltf+json',
  BLEND: 'application/x-blender',
  STL: 'model/stl',
  USD: 'model/vnd.usd',
  USDZ: 'model/vnd.usdz+zip',
  DAE: 'model/vnd.collada+xml',
  '3DS': 'application/x-3ds',
  JSON: 'application/json',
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

export function validateApkHeaderBytes(bytes: Uint8Array): { valid: boolean; error?: string } {
  if (!hasZipSignature(bytes)) {
    return {
      valid: false,
      error: 'Invalid APK package: file does not contain a valid Android APK ZIP container.',
    };
  }
  // Reject Android App Bundle (.aab) disguised as .apk
  if (containsAscii(bytes, 'BundleConfig.pb') || containsAscii(bytes, 'base/manifest/AndroidManifest.xml')) {
    return {
      valid: false,
      error: 'Android App Bundle (.aab) packages are not accepted. Upload a compiled release .apk.',
    };
  }
  if (!containsAscii(bytes, 'AndroidManifest.xml')) {
    return {
      valid: false,
      error: 'Invalid APK package: AndroidManifest.xml entry was not found in the archive header.',
    };
  }
  return { valid: true };
}

export function validatePackageExtensionAndHeader(
  productType: ProductTypeId,
  fileName: string,
  headerBytes?: Uint8Array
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

  if (productType === 'apps') {
    if (ext === 'AAB') {
      return {
        valid: false,
        format: ext,
        mimeType: 'application/octet-stream',
        error: 'Android App Bundles (.aab) are not allowed for Apps. Upload a release .apk file.',
      };
    }
    if (ext !== 'APK') {
      return {
        valid: false,
        format: ext,
        mimeType: 'application/octet-stream',
        error: `Format .${ext.toLowerCase()} is not allowed for Apps. Only release .apk files are permitted.`,
      };
    }
  }

  const allowed = ALLOWED_PACKAGE_FORMATS[productType] ?? [];
  if (!allowed.includes(ext)) {
    return {
      valid: false,
      format: ext,
      mimeType: 'application/octet-stream',
      error: `Format .${ext.toLowerCase()} is not allowed for ${productType}. Allowed formats: ${allowed.join(', ')}.`,
    };
  }

  if (headerBytes && headerBytes.length >= 4) {
    if (ext === 'APK') {
      const apkCheck = validateApkHeaderBytes(headerBytes);
      if (!apkCheck.valid) {
        return {
          valid: false,
          format: ext,
          mimeType: FORMAT_MIME_TYPES.APK,
          error: apkCheck.error,
        };
      }
    } else if (ext === 'ZIP' || ext === 'EPUB' || ext === 'USDZ') {
      if (!hasZipSignature(headerBytes)) {
        return {
          valid: false,
          format: ext,
          mimeType: FORMAT_MIME_TYPES[ext],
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
    } else if (ext === 'EXE') {
      if (!(headerBytes[0] === 0x4d && headerBytes[1] === 0x5a)) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.EXE, error: 'Invalid Windows EXE header.' };
      }
    } else if (ext === 'GLB') {
      if (!startsWithAscii(headerBytes, 'glTF')) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.GLB, error: 'Invalid binary glTF (.glb) header.' };
      }
    } else if (ext === 'PSD') {
      if (!startsWithAscii(headerBytes, '8BPS')) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.PSD, error: 'Invalid Adobe Photoshop (.psd) header.' };
      }
    } else if (ext === 'BLEND') {
      if (!startsWithAscii(headerBytes, 'BLENDER')) {
        return { valid: false, format: ext, mimeType: FORMAT_MIME_TYPES.BLEND, error: 'Invalid Blender (.blend) header.' };
      }
    } else if (ext === 'SVG') {
      const text = new TextDecoder().decode(headerBytes.slice(0, Math.min(headerBytes.length, 4096)));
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
