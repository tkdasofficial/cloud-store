import type { ProductCategory } from '../types/store';
import { normalizeSupportedPlatforms, type SupportedPlatform } from './catalog';
import { scanZipDirectoryFromBlob } from './zipInspect';

export const IMAGE_ICON_ACCEPT_ATTR = '.png,.webp,.svg,.jpg,.jpeg';
export const IMAGE_GALLERY_ACCEPT_ATTR = '.webp,.png,.jpg,.jpeg';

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
  const exts = getAllowedFormatsForProduct(category, subCategory).map((f) => `.${f.toLowerCase()}`);
  if (category === 'apps' || category === 'games') {
    return ['application/vnd.android.package-archive', ...exts].join(',');
  }
  return exts.join(',');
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
  headerBytes?: Uint8Array,
  zipEntryNames?: string[]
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
      const normNames = (zipEntryNames ?? []).map((n) => n.replace(/\\/g, '/').replace(/^\/+/, ''));
      const isDisguisedAab =
        normNames.some(
          (n) =>
            n === 'BundleConfig.pb' ||
            n === 'base/manifest/AndroidManifest.xml' ||
            n.endsWith('/manifest/AndroidManifest.xml')
        ) ||
        containsAscii(headerBytes, 'BundleConfig.pb') ||
        containsAscii(headerBytes, 'base/manifest/AndroidManifest.xml');

      if (isDisguisedAab) {
        return {
          valid: false,
          format: ext,
          error: 'Android App Bundle (.aab) structure detected inside .apk filename. Rename to .aab or compile to .apk.',
        };
      }

      const hasAndroidManifest =
        normNames.some((n) => n === 'AndroidManifest.xml') ||
        containsAscii(headerBytes, 'AndroidManifest.xml');

      if (!hasAndroidManifest) {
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
  const ext = getExtensionUpper(file.name);
  let zipEntryNames: string[] | undefined;

  if (ext === 'APK' || ZIP_CONTAINER_FORMATS.has(ext)) {
    const scan = await scanZipDirectoryFromBlob(file);
    if (scan.entries.length > 0) {
      zipEntryNames = scan.entries.map((e) => e.fileName);
    }
  }

  return validatePackageFileHeader(category, file.name, new Uint8Array(slice), zipEntryNames);
}

export function getFormatsForPlatforms(
  category: ProductCategory,
  platforms: string[],
  subCategory?: string
): string[] {
  const allowed = getAllowedFormatsForProduct(category, subCategory);
  if (category !== 'apps' && category !== 'games') {
    return allowed;
  }

  const normalized = normalizeSupportedPlatforms(platforms);
  if (normalized.length === 0) {
    return allowed;
  }

  const seen = new Set<string>();
  const scoped: string[] = [];
  for (const os of normalized) {
    const group = PLATFORM_FORMAT_GROUPS[os];
    for (const fmt of group) {
      if (allowed.includes(fmt) && !seen.has(fmt)) {
        seen.add(fmt);
        scoped.push(fmt);
      }
    }
    if (os === 'Windows' && category === 'games' && allowed.includes('APPIMAGE') && !seen.has('APPIMAGE')) {
      seen.add('APPIMAGE');
      scoped.push('APPIMAGE');
    }
  }
  return scoped.length > 0 ? scoped : allowed;
}

export function detectPlatformsFromFormat(
  format: string,
  fallbackPlatforms: string[] = []
): SupportedPlatform[] {
  const fmt = format.trim().replace(/^\./, '').toUpperCase();
  if ((ANDROID_FORMATS as readonly string[]).includes(fmt)) {
    return ['Android'];
  }
  if ((WINDOWS_FORMATS as readonly string[]).includes(fmt) && fmt !== 'ZIP') {
    return ['Windows'];
  }
  if ((MACOS_FORMATS as readonly string[]).includes(fmt) && fmt !== 'ZIP') {
    return ['macOS'];
  }
  const normalizedFallback = normalizeSupportedPlatforms(fallbackPlatforms);
  if (normalizedFallback.length > 0) {
    return normalizedFallback;
  }
  return ['Android', 'Windows', 'macOS'];
}

function validateRasterImageHeader(ext: string, bytes: Uint8Array): { valid: boolean; error?: string } {
  if (ext === 'WEBP') {
    const ok = startsWithAscii(bytes, 'RIFF', 0) && startsWithAscii(bytes, 'WEBP', 8);
    return ok ? { valid: true } : { valid: false, error: 'Invalid WebP image header.' };
  }
  if (ext === 'PNG') {
    const ok =
      bytes.length >= 8 &&
      bytes[0] === 0x89 &&
      bytes[1] === 0x50 &&
      bytes[2] === 0x4e &&
      bytes[3] === 0x47;
    return ok ? { valid: true } : { valid: false, error: 'Invalid PNG image header.' };
  }
  if (ext === 'JPG' || ext === 'JPEG') {
    const ok = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
    return ok ? { valid: true } : { valid: false, error: 'Invalid JPEG image header.' };
  }
  if (ext === 'GIF') {
    const ok = startsWithAscii(bytes, 'GIF87a') || startsWithAscii(bytes, 'GIF89a');
    return ok ? { valid: true } : { valid: false, error: 'Invalid GIF image header.' };
  }
  if (ext === 'BMP') {
    const ok = startsWithAscii(bytes, 'BM');
    return ok ? { valid: true } : { valid: false, error: 'Invalid BMP image header.' };
  }
  return { valid: false, error: `Unsupported image format .${ext.toLowerCase()}.` };
}

export async function validateClientMediaFile(
  mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional' | 'collection_hero',
  file: File
): Promise<{ valid: boolean; error?: string }> {
  const ext = getExtensionUpper(file.name);
  const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 64 * 1024)).arrayBuffer());

  if (mediaType === 'icon') {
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
    if (ext === 'WEBP' || ext === 'PNG') {
      return validateRasterImageHeader(ext, bytes);
    }
    return { valid: false, error: 'Product icons must be PNG, WebP, or SVG.' };
  }

  if (ext !== 'WEBP') {
    return {
      valid: false,
      error: 'Screenshots, previews, and promotional artwork must be WebP (.webp) files.',
    };
  }
  return validateRasterImageHeader('WEBP', bytes);
}

async function convertImageFileToWebp(file: File): Promise<File> {
  if (typeof document === 'undefined' || typeof createImageBitmap === 'undefined') {
    throw new Error('Automatic WebP conversion is only supported in a browser context.');
  }
  const bitmap = await createImageBitmap(file);
  try {
    const canvas = document.createElement('canvas');
    canvas.width = Math.max(1, bitmap.width);
    canvas.height = Math.max(1, bitmap.height);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Could not initialize image conversion context.');
    }
    ctx.drawImage(bitmap, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/webp', 0.92)
    );
    if (!blob) {
      throw new Error('Failed to encode image as WebP.');
    }
    const baseName = file.name.replace(/\.[^.]+$/, '') || 'artwork';
    return new File([blob], `${baseName}.webp`, {
      type: 'image/webp',
      lastModified: Date.now(),
    });
  } finally {
    bitmap.close();
  }
}

export async function prepareClientMediaFile(
  mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional' | 'collection_hero',
  file: File
): Promise<{ valid: boolean; file?: File; converted?: boolean; error?: string }> {
  const ext = getExtensionUpper(file.name);
  if (!ext) {
    return { valid: false, error: 'Artwork file must include an extension.' };
  }
  const bytes = new Uint8Array(await file.slice(0, Math.min(file.size, 64 * 1024)).arrayBuffer());

  if (mediaType === 'icon') {
    if (ext === 'SVG') {
      const direct = await validateClientMediaFile('icon', file);
      return direct.valid ? { valid: true, file, converted: false } : { valid: false, error: direct.error };
    }
    if (ext === 'PNG' || ext === 'WEBP') {
      const check = validateRasterImageHeader(ext, bytes);
      return check.valid ? { valid: true, file, converted: false } : { valid: false, error: check.error };
    }
    if (ext === 'JPG' || ext === 'JPEG' || ext === 'GIF' || ext === 'BMP') {
      const check = validateRasterImageHeader(ext, bytes);
      if (!check.valid) return { valid: false, error: check.error };
      try {
        const webpFile = await convertImageFileToWebp(file);
        return { valid: true, file: webpFile, converted: true };
      } catch (err) {
        return {
          valid: false,
          error: err instanceof Error ? err.message : 'Could not convert icon image to WebP.',
        };
      }
    }
    return { valid: false, error: 'Product icons must be PNG, WebP, JPG, or SVG.' };
  }

  if (ext === 'WEBP') {
    const check = validateRasterImageHeader('WEBP', bytes);
    return check.valid ? { valid: true, file, converted: false } : { valid: false, error: check.error };
  }

  if (ext === 'PNG' || ext === 'JPG' || ext === 'JPEG' || ext === 'GIF' || ext === 'BMP') {
    const check = validateRasterImageHeader(ext, bytes);
    if (!check.valid) return { valid: false, error: check.error };
    try {
      const webpFile = await convertImageFileToWebp(file);
      return { valid: true, file: webpFile, converted: true };
    } catch (err) {
      return {
        valid: false,
        error: err instanceof Error ? err.message : 'Could not convert artwork to WebP.',
      };
    }
  }

  return { valid: false, error: 'Gallery artwork must be WebP, PNG, or JPG.' };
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
