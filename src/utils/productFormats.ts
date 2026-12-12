import type { ProductCategory } from '../types/store';

export const ANDROID_FORMATS = ['APK', 'AAB', 'XAPK', 'APKS', 'APKM', 'OBB'] as const;
export const WINDOWS_FORMATS = ['EXE', 'MSI', 'MSIX', 'APPX', 'ZIP'] as const;
export const MACOS_FORMATS = ['APP', 'DMG', 'PKG', 'ZIP'] as const;

export const FORMAT_2D_LIST = [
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
] as const;

export const FORMAT_3D_LIST = [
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
] as const;

export const FORMAT_EBOOK_LIST = [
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
] as const;

export const PLATFORM_FORMAT_GROUPS: Record<'Android' | 'Windows' | 'macOS', readonly string[]> = {
  Android: ANDROID_FORMATS,
  Windows: WINDOWS_FORMATS,
  macOS: MACOS_FORMATS,
};

export const PRODUCT_TYPE_ALLOWED_FORMATS: Record<ProductCategory, readonly string[]> = {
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
  books: [...FORMAT_EBOOK_LIST],
  assets: [
    ...FORMAT_2D_LIST,
    ...FORMAT_3D_LIST,
    'ZIP',
    'WAV',
    'FLAC',
    'MP3',
    'OTF',
    'TTF',
    'WOFF2',
  ],
};

export function getAllowedFormatsForProduct(
  category: ProductCategory,
  subCategory?: string
): string[] {
  if (category === 'apps') return [...PRODUCT_TYPE_ALLOWED_FORMATS.apps];
  if (category === 'games') return [...PRODUCT_TYPE_ALLOWED_FORMATS.games];
  if (category === 'books') return [...PRODUCT_TYPE_ALLOWED_FORMATS.books];

  const sub = (subCategory ?? '').trim().toLowerCase();
  if (sub.includes('3d') || sub.includes('mesh') || sub.includes('spatial')) {
    return [...FORMAT_3D_LIST, 'ZIP'];
  }
  if (sub.includes('font')) {
    return ['OTF', 'TTF', 'WOFF2', 'ZIP'];
  }
  if (sub.includes('audio') || sub.includes('sound')) {
    return ['WAV', 'FLAC', 'MP3', 'ZIP'];
  }
  if (
    sub.includes('2d') ||
    sub.includes('icon') ||
    sub.includes('texture') ||
    sub.includes('material') ||
    sub.includes('ui')
  ) {
    return [...FORMAT_2D_LIST, 'ZIP'];
  }
  return [...PRODUCT_TYPE_ALLOWED_FORMATS.assets];
}

export function getPackageAcceptAttr(category: ProductCategory, subCategory?: string): string {
  return getAllowedFormatsForProduct(category, subCategory)
    .map((f) => `.${f.toLowerCase()}`)
    .join(',');
}

export function getExtensionUpper(fileName: string): string {
  const clean = fileName.trim().split('?')[0];
  const idx = clean.lastIndexOf('.');
  if (idx <= 0 || idx === clean.length - 1) return '';
  return clean.slice(idx + 1).toUpperCase();
}

function startsWithAscii(bytes: Uint8Array, prefix: string, offset = 0): boolean {
  if (bytes.length < offset + prefix.length) return false;
  for (let i = 0; i < prefix.length; i++) {
    if (bytes[offset + i] !== prefix.charCodeAt(i)) return false;
  }
  return true;
}

function containsAscii(bytes: Uint8Array, needle: string): boolean {
  const target = new TextEncoder().encode(needle);
  outer: for (let i = 0; i <= bytes.length - target.length; i++) {
    for (let j = 0; j < target.length; j++) {
      if (bytes[i + j] !== target[j]) continue outer;
    }
    return true;
  }
  return false;
}

function isZipSignature(bytes: Uint8Array): boolean {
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

export function validatePackageFileHeader(
  category: ProductCategory,
  fileName: string,
  headerBytes?: Uint8Array
): { valid: boolean; format: string; error?: string } {
  const ext = getExtensionUpper(fileName);
  if (!ext) {
    return { valid: false, format: '', error: 'Package file must include an extension.' };
  }

  const allowed = PRODUCT_TYPE_ALLOWED_FORMATS[category];
  if (!allowed.includes(ext)) {
    return {
      valid: false,
      format: ext,
      error: `Format .${ext.toLowerCase()} is not allowed for ${category}.`,
    };
  }

  if (headerBytes && headerBytes.length >= 4) {
    if (ext === 'APK') {
      if (!isZipSignature(headerBytes)) {
        return {
          valid: false,
          format: ext,
          error: 'Invalid APK file: ZIP archive signature missing.',
        };
      }
      if (
        containsAscii(headerBytes, 'BundleConfig.pb') ||
        containsAscii(headerBytes, 'base/manifest/AndroidManifest.xml')
      ) {
        return {
          valid: false,
          format: ext,
          error: 'Android App Bundle (.aab) structure detected inside .apk filename. Rename to .aab or compile to .apk.',
        };
      }
      if (!containsAscii(headerBytes, 'AndroidManifest.xml')) {
        return {
          valid: false,
          format: ext,
          error: 'Invalid APK file: AndroidManifest.xml entry missing.',
        };
      }
    } else if (ZIP_CONTAINER_FORMATS.has(ext)) {
      if (!isZipSignature(headerBytes)) {
        return {
          valid: false,
          format: ext,
          error: `File signature does not match a valid .${ext.toLowerCase()} container.`,
        };
      }
    } else if (ext === 'PDF' && !startsWithAscii(headerBytes, '%PDF-')) {
      return { valid: false, format: ext, error: 'Invalid PDF file signature.' };
    } else if ((ext === 'GLB' || ext === 'VRM') && !startsWithAscii(headerBytes, 'glTF')) {
      return { valid: false, format: ext, error: `Invalid binary .${ext.toLowerCase()} header.` };
    } else if (
      ext === 'WEBP' &&
      !(startsWithAscii(headerBytes, 'RIFF', 0) && startsWithAscii(headerBytes, 'WEBP', 8))
    ) {
      return { valid: false, format: ext, error: 'Invalid WebP signature.' };
    } else if (
      ext === 'PNG' &&
      !(headerBytes[0] === 0x89 && headerBytes[1] === 0x50 && headerBytes[2] === 0x4e && headerBytes[3] === 0x47)
    ) {
      return { valid: false, format: ext, error: 'Invalid PNG signature.' };
    } else if (
      (ext === 'JPG' || ext === 'JPEG') &&
      !(headerBytes[0] === 0xff && headerBytes[1] === 0xd8 && headerBytes[2] === 0xff)
    ) {
      return { valid: false, format: ext, error: 'Invalid JPEG signature.' };
    } else if (
      ext === 'GIF' &&
      !(startsWithAscii(headerBytes, 'GIF87a') || startsWithAscii(headerBytes, 'GIF89a'))
    ) {
      return { valid: false, format: ext, error: 'Invalid GIF signature.' };
    } else if (ext === 'BMP' && !startsWithAscii(headerBytes, 'BM')) {
      return { valid: false, format: ext, error: 'Invalid BMP signature.' };
    } else if (
      ext === 'TIFF' &&
      !(
        (headerBytes[0] === 0x49 && headerBytes[1] === 0x49 && headerBytes[2] === 0x2a && headerBytes[3] === 0x00) ||
        (headerBytes[0] === 0x4d && headerBytes[1] === 0x4d && headerBytes[2] === 0x00 && headerBytes[3] === 0x2a)
      )
    ) {
      return { valid: false, format: ext, error: 'Invalid TIFF signature.' };
    } else if ((ext === 'PSD' || ext === 'PSB') && !startsWithAscii(headerBytes, '8BPS')) {
      return { valid: false, format: ext, error: `Invalid Adobe .${ext.toLowerCase()} header.` };
    } else if (ext === 'EXE' && !(headerBytes[0] === 0x4d && headerBytes[1] === 0x5a)) {
      return { valid: false, format: ext, error: 'Invalid Windows EXE header.' };
    } else if (
      ext === 'MSI' &&
      !(headerBytes[0] === 0xd0 && headerBytes[1] === 0xcf && headerBytes[2] === 0x11 && headerBytes[3] === 0xe0)
    ) {
      return { valid: false, format: ext, error: 'Invalid Windows MSI installer header.' };
    } else if (
      ext === 'BLEND' &&
      !(
        startsWithAscii(headerBytes, 'BLENDER') ||
        (headerBytes[0] === 0x1f && headerBytes[1] === 0x8b) ||
        (headerBytes[0] === 0x28 && headerBytes[1] === 0xb5 && headerBytes[2] === 0x2f && headerBytes[3] === 0xfd)
      )
    ) {
      return { valid: false, format: ext, error: 'Invalid Blender (.blend) header.' };
    } else if (
      ext === 'SWF' &&
      !(startsWithAscii(headerBytes, 'FWS') || startsWithAscii(headerBytes, 'CWS') || startsWithAscii(headerBytes, 'ZWS'))
    ) {
      return { valid: false, format: ext, error: 'Invalid Flash SWF signature.' };
    } else if (ext === 'CBR' && !(startsWithAscii(headerBytes, 'Rar!') || isZipSignature(headerBytes))) {
      return { valid: false, format: ext, error: 'Invalid CBR comic archive header.' };
    } else if (ext === 'DJVU' && !startsWithAscii(headerBytes, 'AT&TFORM')) {
      return { valid: false, format: ext, error: 'Invalid DjVu document signature.' };
    } else if (ext === 'RTF' && !startsWithAscii(headerBytes, '{\\rtf')) {
      return { valid: false, format: ext, error: 'Invalid RTF document signature.' };
    } else if (ext === 'SVG') {
      const text = new TextDecoder().decode(headerBytes.slice(0, Math.min(headerBytes.length, 8192)));
      if (!/<svg[\s>]/i.test(text)) {
        return { valid: false, format: ext, error: 'Invalid SVG document.' };
      }
    }
  }

  return { valid: true, format: ext };
}

export async function validateClientPackageFile(
  category: ProductCategory,
  file: File
): Promise<{ valid: boolean; format: string; error?: string }> {
  const slice = await file.slice(0, Math.min(file.size, 512 * 1024)).arrayBuffer();
  return validatePackageFileHeader(category, file.name, new Uint8Array(slice));
}

export async function validateClientMediaFile(
  mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional',
  file: File
): Promise<{ valid: boolean; error?: string }> {
  const ext = getExtensionUpper(file.name);
  const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 64 * 1024)).arrayBuffer());

  if (mediaType === 'icon') {
    if (ext === 'WEBP') {
      const ok = startsWithAscii(bytes, 'RIFF', 0) && startsWithAscii(bytes, 'WEBP', 8);
      return ok ? { valid: true } : { valid: false, error: 'Invalid WebP icon file.' };
    }
    if (ext === 'PNG') {
      const ok =
        bytes.length >= 8 &&
        bytes[0] === 0x89 &&
        bytes[1] === 0x50 &&
        bytes[2] === 0x4e &&
        bytes[3] === 0x47;
      return ok ? { valid: true } : { valid: false, error: 'Invalid PNG icon file.' };
    }
    if (ext === 'SVG') {
      const text = new TextDecoder().decode(bytes);
      if (!/<svg[\s>]/i.test(text)) {
        return { valid: false, error: 'Invalid SVG markup.' };
      }
      if (/<script|javascript:|foreignObject/i.test(text)) {
        return { valid: false, error: 'SVG contains unsafe active script elements.' };
      }
      return { valid: true };
    }
    return { valid: false, error: 'Product icons must be PNG, WebP, or SVG.' };
  }

  if (ext !== 'WEBP') {
    return {
      valid: false,
      error: 'Screenshots, previews, and promotional artwork must be WebP (.webp) files.',
    };
  }
  const ok = startsWithAscii(bytes, 'RIFF', 0) && startsWithAscii(bytes, 'WEBP', 8);
  return ok ? { valid: true } : { valid: false, error: 'Invalid WebP image header.' };
}

export function formatBytesReadable(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 KB';
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
