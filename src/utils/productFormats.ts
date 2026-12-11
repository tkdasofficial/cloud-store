import type { ProductCategory } from '../types/store';

export const PRODUCT_TYPE_ALLOWED_FORMATS: Record<ProductCategory, readonly string[]> = {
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

export function getAllowedFormatsForProduct(
  category: ProductCategory,
  subCategory?: string
): string[] {
  if (category === 'apps') return [...PRODUCT_TYPE_ALLOWED_FORMATS.apps];
  if (category === 'games') return [...PRODUCT_TYPE_ALLOWED_FORMATS.games];
  if (category === 'books') return [...PRODUCT_TYPE_ALLOWED_FORMATS.books];

  const sub = (subCategory ?? '').trim().toLowerCase();
  if (sub.includes('3d') || sub.includes('mesh') || sub.includes('spatial')) {
    return ['GLB', 'GLTF', 'FBX', 'OBJ', 'BLEND', 'STL', 'USD', 'USDZ', 'DAE', '3DS', 'ZIP'];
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
    return ['PNG', 'JPG', 'JPEG', 'SVG', 'PSD', 'AI', 'TIFF', 'WEBP', 'ZIP', 'JSON'];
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

export function validatePackageFileHeader(
  category: ProductCategory,
  fileName: string,
  headerBytes?: Uint8Array
): { valid: boolean; format: string; error?: string } {
  const ext = getExtensionUpper(fileName);
  if (!ext) {
    return { valid: false, format: '', error: 'Package file must include an extension.' };
  }

  if (category === 'apps') {
    if (ext === 'AAB') {
      return {
        valid: false,
        format: ext,
        error: 'Android App Bundles (.aab) are rejected for Apps. Upload a release .apk file.',
      };
    }
    if (ext !== 'APK') {
      return {
        valid: false,
        format: ext,
        error: `Only release .apk packages are allowed for Apps (received .${ext.toLowerCase()}).`,
      };
    }
  }

  const allowed = PRODUCT_TYPE_ALLOWED_FORMATS[category];
  if (!allowed.includes(ext)) {
    return {
      valid: false,
      format: ext,
      error: `Format .${ext.toLowerCase()} is not allowed for ${category}. Allowed: ${allowed.join(', ')}.`,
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
          error: 'Android App Bundle (.aab) structure detected. Upload a compiled release .apk.',
        };
      }
      if (!containsAscii(headerBytes, 'AndroidManifest.xml')) {
        return {
          valid: false,
          format: ext,
          error: 'Invalid APK file: AndroidManifest.xml entry missing.',
        };
      }
    } else if (ext === 'ZIP' || ext === 'EPUB' || ext === 'USDZ') {
      if (!isZipSignature(headerBytes)) {
        return {
          valid: false,
          format: ext,
          error: `File signature does not match a valid .${ext.toLowerCase()} archive.`,
        };
      }
    } else if (ext === 'PDF' && !startsWithAscii(headerBytes, '%PDF-')) {
      return { valid: false, format: ext, error: 'Invalid PDF file signature.' };
    } else if (ext === 'GLB' && !startsWithAscii(headerBytes, 'glTF')) {
      return { valid: false, format: ext, error: 'Invalid binary glTF (.glb) header.' };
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
