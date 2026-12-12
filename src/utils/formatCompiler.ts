import { unzipSync, zipSync, zlibSync, type Zippable } from 'fflate';
import type { ProductCategory } from '../types/store';
import { getExtensionUpper } from './productFormats';

export interface CompilationTargetOption {
  targetFormat: string;
  label: string;
  description: string;
  mimeType: string;
  recommended?: boolean;
}

export interface CompilePackageInput {
  bytes: Uint8Array;
  fileName: string;
  sourceFormat?: string;
  targetFormat: string;
  productName?: string;
  author?: string;
}

export interface CompilePackageResult {
  bytes: Uint8Array;
  fileName: string;
  mimeType: string;
  targetFormat: string;
  summary: string;
}

const DIRECT_INSTALL_FORMATS: Record<ProductCategory, Set<string>> = {
  apps: new Set(['APK', 'EXE', 'MSI', 'MSIX', 'APPX', 'DMG', 'PKG']),
  games: new Set(['APK', 'EXE', 'MSI', 'MSIX', 'APPX', 'DMG', 'PKG', 'APPIMAGE', 'ZIP']),
  books: new Set(['EPUB', 'PDF', 'TXT']),
  assets: new Set(['GLB', 'GLTF', 'OBJ', 'STL', 'SVG', 'PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'PDF', 'ZIP', 'WAV', 'MP3', 'OTF', 'TTF', 'WOFF2']),
};

const MIME_BY_EXT: Record<string, string> = {
  APK: 'application/vnd.android.package-archive',
  ZIP: 'application/zip',
  GLB: 'model/gltf-binary',
  GLTF: 'model/gltf+json',
  OBJ: 'model/obj',
  STL: 'model/stl',
  PLY: 'model/ply',
  PNG: 'image/png',
  JPG: 'image/jpeg',
  JPEG: 'image/jpeg',
  WEBP: 'image/webp',
  SVG: 'image/svg+xml',
  PDF: 'application/pdf',
  EPUB: 'application/epub+zip',
  FB2: 'application/x-fictionbook+xml',
  TXT: 'text/plain',
  CBZ: 'application/vnd.comicbook+zip',
};

export function isDirectInstallFormat(format: string, category?: ProductCategory): boolean {
  const upper = format.trim().toUpperCase();
  if (!upper) return false;
  if (category && DIRECT_INSTALL_FORMATS[category]) {
    return DIRECT_INSTALL_FORMATS[category].has(upper);
  }
  return Object.values(DIRECT_INSTALL_FORMATS).some((set) => set.has(upper));
}

export function getAvailableCompilationTargets(
  sourceFormat: string,
  _category?: ProductCategory
): CompilationTargetOption[] {
  const src = sourceFormat.trim().replace(/^\./, '').toUpperCase();
  if (!src) return [];

  const targets: CompilationTargetOption[] = [];

  // Android / Desktop Bundles & Installers
  if (src === 'AAB') {
    targets.push({
      targetFormat: 'APK',
      label: 'Compile AAB -> APK',
      description: 'Repackages base module manifest, dex, res, assets, and native libs into an installable APK.',
      mimeType: MIME_BY_EXT.APK,
      recommended: true,
    });
    targets.push({
      targetFormat: 'ZIP',
      label: 'Extract Bundle -> ZIP',
      description: 'Extracts bundle entries into a portable ZIP archive.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  } else if (src === 'XAPK' || src === 'APKS' || src === 'APKM') {
    targets.push({
      targetFormat: 'APK',
      label: `Compile ${src} -> APK`,
      description: 'Extracts base APK and merges split native/resource modules into a standalone APK.',
      mimeType: MIME_BY_EXT.APK,
      recommended: true,
    });
    targets.push({
      targetFormat: 'ZIP',
      label: `Unpack ${src} -> ZIP`,
      description: 'Exposes split APKs and OBB expansion files in a standard ZIP.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  } else if (
    ['APK', 'OBB', 'EXE', 'MSI', 'MSIX', 'APPX', 'APP', 'DMG', 'PKG', 'APPIMAGE'].includes(src)
  ) {
    targets.push({
      targetFormat: 'ZIP',
      label: `Package ${src} -> ZIP`,
      description: 'Wraps or extracts package files into a universal compressed ZIP archive.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  }

  // 3D Geometry Compilation
  if (['OBJ', 'STL', 'PLY', 'GLTF', 'GLB', 'VRM', '3MF'].includes(src)) {
    if (src !== 'GLB') {
      targets.push({
        targetFormat: 'GLB',
        label: `Compile ${src} -> GLB`,
        description: 'Compiles mesh geometry into a single binary glTF 2.0 (.glb) ready for web & mobile viewers.',
        mimeType: MIME_BY_EXT.GLB,
        recommended: true,
      });
    }
    if (src !== 'OBJ') {
      targets.push({
        targetFormat: 'OBJ',
        label: `Compile ${src} -> OBJ`,
        description: 'Exports standard Wavefront .obj geometry for universal 3D DCC tools.',
        mimeType: MIME_BY_EXT.OBJ,
      });
    }
    if (src !== 'STL') {
      targets.push({
        targetFormat: 'STL',
        label: `Compile ${src} -> STL`,
        description: 'Exports compact binary .stl triangle mesh for 3D printing & CAD.',
        mimeType: MIME_BY_EXT.STL,
      });
    }
    if (src !== 'PLY') {
      targets.push({
        targetFormat: 'PLY',
        label: `Compile ${src} -> PLY`,
        description: 'Exports polygon mesh to ASCII .ply point/triangle format.',
        mimeType: MIME_BY_EXT.PLY,
      });
    }
    if (src !== 'GLTF') {
      targets.push({
        targetFormat: 'GLTF',
        label: `Compile ${src} -> glTF`,
        description: 'Exports self-contained glTF 2.0 JSON with embedded vertex buffer.',
        mimeType: MIME_BY_EXT.GLTF,
      });
    }
    targets.push({
      targetFormat: 'ZIP',
      label: `Archive ${src} -> ZIP`,
      description: 'Compresses 3D asset into a portable ZIP archive.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  } else if (
    ['FBX', 'MTL', 'USD', 'USDZ', 'DAE', 'STEP', 'STP', 'IGES', 'IGS', 'BLEND', 'MA', 'MB', 'MAX', 'C4D', 'ZTL', 'ZPR', 'SKP', '3DS'].includes(
      src
    )
  ) {
    targets.push({
      targetFormat: 'ZIP',
      label: src === 'USDZ' ? 'Extract USDZ -> ZIP' : `Archive ${src} -> ZIP`,
      description:
        src === 'USDZ'
          ? 'Unpacks USDZ scene & textures into an editable ZIP package.'
          : 'Packages source scene file into a compressed ZIP archive.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  }

  // 2D Image & Vector Compilation
  if (['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'BMP', 'SVG'].includes(src)) {
    const canRaster = typeof document !== 'undefined';
    if (src !== 'PNG' && canRaster) {
      targets.push({
        targetFormat: 'PNG',
        label: `Convert ${src} -> PNG`,
        description: 'Renders lossless RGBA PNG bitmap.',
        mimeType: MIME_BY_EXT.PNG,
        recommended: src === 'BMP' || src === 'SVG',
      });
    }
    if (src !== 'WEBP' && canRaster) {
      targets.push({
        targetFormat: 'WEBP',
        label: `Convert ${src} -> WebP`,
        description: 'Compresses into web-optimized WebP image.',
        mimeType: MIME_BY_EXT.WEBP,
      });
    }
    if (src !== 'JPG' && src !== 'JPEG' && canRaster) {
      targets.push({
        targetFormat: 'JPEG',
        label: `Convert ${src} -> JPEG`,
        description: 'Exports universal JPEG image.',
        mimeType: MIME_BY_EXT.JPEG,
      });
    }
    if (src !== 'SVG') {
      targets.push({
        targetFormat: 'SVG',
        label: `Wrap ${src} -> SVG`,
        description: 'Embeds artwork inside a portable vector SVG container.',
        mimeType: MIME_BY_EXT.SVG,
      });
    }
    targets.push({
      targetFormat: 'PDF',
      label: `Compile ${src} -> PDF`,
      description: 'Packages graphic into a print-ready PDF document.',
      mimeType: MIME_BY_EXT.PDF,
    });
    targets.push({
      targetFormat: 'ZIP',
      label: `Archive ${src} -> ZIP`,
      description: 'Compresses 2D asset into a ZIP archive.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  } else if (['DXF', 'DWG', 'AI', 'EPS', 'PSD', 'PSB', 'TIFF', 'JSON', 'ATLAS', 'FLA', 'SWF', 'MOC3'].includes(src)) {
    targets.push({
      targetFormat: 'ZIP',
      label: `Archive ${src} -> ZIP`,
      description: 'Packages source 2D asset into a compressed ZIP archive.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  }

  // Ebook Compilation
  if (['TXT', 'RTF', 'FB2', 'EPUB', 'CBZ'].includes(src)) {
    if (src !== 'EPUB') {
      targets.push({
        targetFormat: 'EPUB',
        label: `Compile ${src} -> EPUB`,
        description: 'Builds a valid EPUB ebook with container manifest, spine, and chapters.',
        mimeType: MIME_BY_EXT.EPUB,
        recommended: true,
      });
    }
    targets.push({
      targetFormat: 'PDF',
      label: `Compile ${src} -> PDF`,
      description: 'Typesets chapters or pages into a multi-page PDF reader document.',
      mimeType: MIME_BY_EXT.PDF,
    });
    if (src !== 'TXT' && src !== 'CBZ') {
      targets.push({
        targetFormat: 'TXT',
        label: `Extract ${src} -> TXT`,
        description: 'Extracts clean plain UTF-8 text.',
        mimeType: MIME_BY_EXT.TXT,
      });
    }
    if (src !== 'FB2' && src !== 'CBZ') {
      targets.push({
        targetFormat: 'FB2',
        label: `Compile ${src} -> FB2`,
        description: 'Converts book content into FictionBook XML (.fb2).',
        mimeType: MIME_BY_EXT.FB2,
      });
    }
    if (src === 'CBZ') {
      targets.push({
        targetFormat: 'ZIP',
        label: 'Unpack CBZ -> ZIP',
        description: 'Repacks comic pages into standard ZIP.',
        mimeType: MIME_BY_EXT.ZIP,
      });
    }
  } else if (['MOBI', 'AZW', 'AZW3', 'KFX', 'DJVU', 'CBR', 'LIT', 'IBA'].includes(src)) {
    targets.push({
      targetFormat: 'ZIP',
      label: `Archive ${src} -> ZIP`,
      description: 'Wraps ebook package into a compressed ZIP archive.',
      mimeType: MIME_BY_EXT.ZIP,
    });
  }

  return targets;
}

function replaceFileExtension(fileName: string, nextExtLower: string): string {
  const clean = fileName.trim().split('?')[0] || 'package';
  const dot = clean.lastIndexOf('.');
  const base = dot > 0 ? clean.slice(0, dot) : clean;
  return `${base}.${nextExtLower}`;
}

function sanitizeZipPath(entryPath: string): string | null {
  const normalized = entryPath.replace(/\\/g, '/').replace(/^\/+/, '');
  if (!normalized || normalized.includes('..') || normalized.startsWith('/')) {
    return null;
  }
  return normalized;
}

function safeUnzip(bytes: Uint8Array): Record<string, Uint8Array> {
  const raw = unzipSync(bytes);
  const safe: Record<string, Uint8Array> = {};
  for (const [k, v] of Object.entries(raw)) {
    const clean = sanitizeZipPath(k);
    if (clean && !clean.endsWith('/')) {
      safe[clean] = v;
    }
  }
  return safe;
}

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function decodeXmlEntities(value: string): string {
  return value
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&');
}

function bytesToBase64(bytes: Uint8Array): string {
  if (typeof Buffer !== 'undefined') {
    return Buffer.from(bytes).toString('base64');
  }
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array {
  if (typeof Buffer !== 'undefined') {
    return new Uint8Array(Buffer.from(base64, 'base64'));
  }
  const binary = atob(base64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

/* ============================================================================
 * Android / Desktop Package Compilation
 * ========================================================================== */

function compileAabToApk(bytes: Uint8Array, fileName: string): CompilePackageResult {
  const entries = safeUnzip(bytes);
  const apkEntries: Zippable = {};
  let dexIndex = 1;
  let hasManifest = false;

  const sortedPaths = Object.keys(entries).sort((a, b) => {
    const aIsBase = a.startsWith('base/') ? 0 : 1;
    const bIsBase = b.startsWith('base/') ? 0 : 1;
    return aIsBase - bIsBase || a.localeCompare(b);
  });

  for (const path of sortedPaths) {
    const data = entries[path];
    if (path === 'BundleConfig.pb' || path.startsWith('BUNDLE-METADATA/')) {
      continue;
    }

    if (path === 'base/manifest/AndroidManifest.xml' || (!hasManifest && path.endsWith('/manifest/AndroidManifest.xml'))) {
      apkEntries['AndroidManifest.xml'] = data;
      hasManifest = true;
      continue;
    }

    if (/^[^/]+\/dex\/.*\.dex$/i.test(path)) {
      const dexName = dexIndex === 1 ? 'classes.dex' : `classes${dexIndex}.dex`;
      apkEntries[dexName] = data;
      dexIndex += 1;
      continue;
    }

    const resMatch = path.match(/^[^/]+\/(res|lib|assets)\/(.+)$/);
    if (resMatch) {
      const target = `${resMatch[1]}/${resMatch[2]}`;
      if (!apkEntries[target]) {
        apkEntries[target] = data;
      }
      continue;
    }

    const rootMatch = path.match(/^[^/]+\/root\/(.+)$/);
    if (rootMatch) {
      if (!apkEntries[rootMatch[1]]) {
        apkEntries[rootMatch[1]] = data;
      }
      continue;
    }

    if (path === 'base/resources.pb') {
      apkEntries['resources.pb'] = data;
      continue;
    }

    if (path === 'resources.arsc' || path === 'AndroidManifest.xml') {
      if (path === 'AndroidManifest.xml') hasManifest = true;
      apkEntries[path] = data;
      continue;
    }

    if (path.startsWith('META-INF/')) {
      apkEntries[path] = data;
    }
  }

  if (!hasManifest) {
    throw new Error('Cannot compile AAB to APK: base/manifest/AndroidManifest.xml was not found.');
  }

  if (!apkEntries['META-INF/MANIFEST.MF']) {
    apkEntries['META-INF/MANIFEST.MF'] = new TextEncoder().encode(
      'Manifest-Version: 1.0\r\nCreated-By: HEAVEN Format Compiler\r\n\r\n'
    );
  }

  const out = zipSync(apkEntries, { level: 6 });
  return {
    bytes: out,
    fileName: replaceFileExtension(fileName, 'apk'),
    mimeType: MIME_BY_EXT.APK,
    targetFormat: 'APK',
    summary: `Compiled AAB into APK (${Object.keys(apkEntries).length} entries).`,
  };
}

function compileSplitBundleToApk(bytes: Uint8Array, fileName: string, srcFmt: string): CompilePackageResult {
  const outer = safeUnzip(bytes);
  const apkPaths = Object.keys(outer).filter((p) => p.toLowerCase().endsWith('.apk'));

  if (apkPaths.length === 0) {
    throw new Error(`No embedded .apk payload found inside ${srcFmt} package.`);
  }

  // Prefer explicit base.apk / base-master.apk / non-config APK / largest APK
  apkPaths.sort((a, b) => {
    const score = (name: string) => {
      const lower = name.toLowerCase();
      if (lower.endsWith('/base.apk') || lower === 'base.apk') return 0;
      if (lower.includes('base-master')) return 1;
      if (!lower.includes('config.') && !lower.includes('split_')) return 2;
      return 3;
    };
    const diff = score(a) - score(b);
    if (diff !== 0) return diff;
    return outer[b].byteLength - outer[a].byteLength;
  });

  const merged: Zippable = {};
  const baseEntries = safeUnzip(outer[apkPaths[0]]);
  for (const [k, v] of Object.entries(baseEntries)) {
    merged[k] = v;
  }

  // Merge native libs, resources, assets, and secondary dexes from split config APKs
  let nextDex = Object.keys(merged).filter((k) => /^classes\d*\.dex$/i.test(k)).length + 1;
  for (let i = 1; i < apkPaths.length; i++) {
    const splitEntries = safeUnzip(outer[apkPaths[i]]);
    for (const [k, v] of Object.entries(splitEntries)) {
      if (k === 'AndroidManifest.xml' || k === 'resources.arsc' || k.startsWith('META-INF/')) {
        continue;
      }
      if (/^classes\d*\.dex$/i.test(k)) {
        const target = nextDex === 1 ? 'classes.dex' : `classes${nextDex}.dex`;
        merged[target] = v;
        nextDex += 1;
      } else if (!merged[k]) {
        merged[k] = v;
      }
    }
  }

  if (!merged['AndroidManifest.xml']) {
    throw new Error(`Compiled APK missing AndroidManifest.xml in ${srcFmt}.`);
  }

  const out = zipSync(merged, { level: 6 });
  return {
    bytes: out,
    fileName: replaceFileExtension(fileName, 'apk'),
    mimeType: MIME_BY_EXT.APK,
    targetFormat: 'APK',
    summary: `Merged ${apkPaths.length} module(s) from ${srcFmt} into standalone APK.`,
  };
}

function wrapInZip(bytes: Uint8Array, fileName: string, srcFmt: string): CompilePackageResult {
  const isZipBased =
    bytes.length >= 4 &&
    bytes[0] === 0x50 &&
    bytes[1] === 0x4b &&
    ((bytes[2] === 0x03 && bytes[3] === 0x04) || (bytes[2] === 0x05 && bytes[3] === 0x06));

  if (isZipBased) {
    const extracted = safeUnzip(bytes);
    const out = zipSync(extracted, { level: 6 });
    return {
      bytes: out,
      fileName: replaceFileExtension(fileName, 'zip'),
      mimeType: MIME_BY_EXT.ZIP,
      targetFormat: 'ZIP',
      summary: `Extracted ${srcFmt} container into ZIP (${Object.keys(extracted).length} files).`,
    };
  }

  const cleanName = sanitizeZipPath(fileName.split(/[\\/]/).pop() || `package.${srcFmt.toLowerCase()}`) || 'package.bin';
  const out = zipSync({ [cleanName]: bytes }, { level: 6 });
  return {
    bytes: out,
    fileName: replaceFileExtension(fileName, 'zip'),
    mimeType: MIME_BY_EXT.ZIP,
    targetFormat: 'ZIP',
    summary: `Packaged ${srcFmt} binary into compressed ZIP archive.`,
  };
}

/* ============================================================================
 * 3D Geometry Compilation Engine (OBJ / STL / PLY / GLTF / GLB / VRM / 3MF)
 * ========================================================================== */

interface MeshGeometry {
  name: string;
  positions: number[]; // flat [x,y,z,...]
  normals: number[]; // flat [nx,ny,nz,...]
  uvs: number[]; // flat [u,v,...]
  indices: number[]; // flat [i0,i1,i2,...]
}

function computeFaceNormal(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number
): [number, number, number] {
  const ux = bx - ax;
  const uy = by - ay;
  const uz = bz - az;
  const vx = cx - ax;
  const vy = cy - ay;
  const vz = cz - az;
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz);
  if (len > 1e-8) {
    nx /= len;
    ny /= len;
    nz /= len;
  } else {
    nx = 0;
    ny = 1;
    nz = 0;
  }
  return [nx, ny, nz];
}

function ensureNormals(mesh: MeshGeometry): MeshGeometry {
  if (mesh.normals.length === mesh.positions.length && mesh.positions.length > 0) {
    return mesh;
  }
  const vertCount = Math.floor(mesh.positions.length / 3);
  const accum = new Float32Array(vertCount * 3);
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const i0 = mesh.indices[i];
    const i1 = mesh.indices[i + 1];
    const i2 = mesh.indices[i + 2];
    const [nx, ny, nz] = computeFaceNormal(
      mesh.positions[i0 * 3] ?? 0,
      mesh.positions[i0 * 3 + 1] ?? 0,
      mesh.positions[i0 * 3 + 2] ?? 0,
      mesh.positions[i1 * 3] ?? 0,
      mesh.positions[i1 * 3 + 1] ?? 0,
      mesh.positions[i1 * 3 + 2] ?? 0,
      mesh.positions[i2 * 3] ?? 0,
      mesh.positions[i2 * 3 + 1] ?? 0,
      mesh.positions[i2 * 3 + 2] ?? 0
    );
    for (const idx of [i0, i1, i2]) {
      accum[idx * 3] += nx;
      accum[idx * 3 + 1] += ny;
      accum[idx * 3 + 2] += nz;
    }
  }
  const normals: number[] = [];
  for (let i = 0; i < vertCount; i++) {
    let nx = accum[i * 3];
    let ny = accum[i * 3 + 1];
    let nz = accum[i * 3 + 2];
    const len = Math.hypot(nx, ny, nz);
    if (len > 1e-8) {
      nx /= len;
      ny /= len;
      nz /= len;
    } else {
      nx = 0;
      ny = 1;
      nz = 0;
    }
    normals.push(nx, ny, nz);
  }
  return { ...mesh, normals };
}

function parseObj(bytes: Uint8Array, name: string): MeshGeometry {
  const text = new TextDecoder().decode(bytes);
  const rawPos: number[][] = [];
  const rawNorm: number[][] = [];
  const rawUv: number[][] = [];

  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const vertCache = new Map<string, number>();

  const resolveIdx = (raw: string | undefined, len: number): number => {
    if (!raw) return -1;
    const n = parseInt(raw, 10);
    if (Number.isNaN(n) || n === 0) return -1;
    return n > 0 ? n - 1 : len + n;
  };

  for (const lineRaw of text.split(/\r?\n/)) {
    const line = lineRaw.trim();
    if (!line || line.startsWith('#')) continue;
    const parts = line.split(/\s+/);
    const cmd = parts[0];
    if (cmd === 'v' && parts.length >= 4) {
      rawPos.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
    } else if (cmd === 'vn' && parts.length >= 4) {
      rawNorm.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0, parseFloat(parts[3]) || 0]);
    } else if (cmd === 'vt' && parts.length >= 3) {
      rawUv.push([parseFloat(parts[1]) || 0, parseFloat(parts[2]) || 0]);
    } else if (cmd === 'f' && parts.length >= 4) {
      const faceVerts: number[] = [];
      for (let i = 1; i < parts.length; i++) {
        const key = parts[i];
        const existing = vertCache.get(key);
        if (existing !== undefined) {
          faceVerts.push(existing);
          continue;
        }
        const [vStr, vtStr, vnStr] = key.split('/');
        const vi = resolveIdx(vStr, rawPos.length);
        if (vi < 0 || vi >= rawPos.length) continue;
        const vti = resolveIdx(vtStr, rawUv.length);
        const vni = resolveIdx(vnStr, rawNorm.length);

        const nextIdx = positions.length / 3;
        positions.push(rawPos[vi][0], rawPos[vi][1], rawPos[vi][2]);
        if (vni >= 0 && rawNorm[vni]) {
          normals.push(rawNorm[vni][0], rawNorm[vni][1], rawNorm[vni][2]);
        } else if (rawNorm.length > 0) {
          normals.push(0, 1, 0);
        }
        if (vti >= 0 && rawUv[vti]) {
          uvs.push(rawUv[vti][0], rawUv[vti][1]);
        } else if (rawUv.length > 0) {
          uvs.push(0, 0);
        }
        vertCache.set(key, nextIdx);
        faceVerts.push(nextIdx);
      }
      for (let t = 1; t + 1 < faceVerts.length; t++) {
        indices.push(faceVerts[0], faceVerts[t], faceVerts[t + 1]);
      }
    }
  }

  if (positions.length === 0 || indices.length === 0) {
    throw new Error('Could not find valid vertices and faces inside OBJ file.');
  }

  return ensureNormals({ name, positions, normals, uvs, indices });
}

function parseStl(bytes: Uint8Array, name: string): MeshGeometry {
  const headText = new TextDecoder().decode(bytes.subarray(0, Math.min(bytes.length, 512)));
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];

  const isAscii =
    headText.trimStart().toLowerCase().startsWith('solid') &&
    /facet\s+normal/i.test(headText) &&
    (bytes.length < 84 || new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(80, true) * 50 + 84 !== bytes.length);

  if (isAscii) {
    const text = new TextDecoder().decode(bytes);
    let currentNormal: [number, number, number] = [0, 1, 0];
    const triVerts: [number, number, number][] = [];
    for (const lineRaw of text.split(/\r?\n/)) {
      const line = lineRaw.trim();
      const nMatch = line.match(/^facet\s+normal\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/i);
      if (nMatch) {
        currentNormal = [parseFloat(nMatch[1]) || 0, parseFloat(nMatch[2]) || 0, parseFloat(nMatch[3]) || 0];
        triVerts.length = 0;
        continue;
      }
      const vMatch = line.match(/^vertex\s+([^\s]+)\s+([^\s]+)\s+([^\s]+)/i);
      if (vMatch) {
        triVerts.push([parseFloat(vMatch[1]) || 0, parseFloat(vMatch[2]) || 0, parseFloat(vMatch[3]) || 0]);
        if (triVerts.length === 3) {
          const baseIdx = positions.length / 3;
          for (const [x, y, z] of triVerts) {
            positions.push(x, y, z);
            normals.push(currentNormal[0], currentNormal[1], currentNormal[2]);
          }
          indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
          triVerts.length = 0;
        }
      }
    }
  } else {
    if (bytes.length < 84) {
      throw new Error('Invalid binary STL file (header too short).');
    }
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    const triCount = view.getUint32(80, true);
    const maxTris = Math.floor((bytes.length - 84) / 50);
    const count = Math.min(triCount, maxTris, 2_000_000);
    for (let i = 0; i < count; i++) {
      const off = 84 + i * 50;
      const nx = view.getFloat32(off, true);
      const ny = view.getFloat32(off + 4, true);
      const nz = view.getFloat32(off + 8, true);
      const baseIdx = positions.length / 3;
      for (let v = 0; v < 3; v++) {
        const vOff = off + 12 + v * 12;
        positions.push(
          view.getFloat32(vOff, true),
          view.getFloat32(vOff + 4, true),
          view.getFloat32(vOff + 8, true)
        );
        normals.push(nx, ny, nz);
      }
      indices.push(baseIdx, baseIdx + 1, baseIdx + 2);
    }
  }

  if (positions.length === 0) {
    throw new Error('No triangle geometry found in STL file.');
  }

  return ensureNormals({ name, positions, normals, uvs: [], indices });
}

function parsePly(bytes: Uint8Array, name: string): MeshGeometry {
  const fullText = new TextDecoder().decode(bytes);
  const headerEndIdx = fullText.indexOf('end_header');
  if (headerEndIdx < 0) {
    throw new Error('Invalid PLY header: missing end_header.');
  }
  const header = fullText.slice(0, headerEndIdx);
  const isAscii = /format\s+ascii/i.test(header);
  if (!isAscii) {
    throw new Error('Only ASCII PLY meshes can be compiled to other geometry formats.');
  }

  const vMatch = header.match(/element\s+vertex\s+(\d+)/i);
  const fMatch = header.match(/element\s+face\s+(\d+)/i);
  const vertexCount = vMatch ? parseInt(vMatch[1], 10) : 0;
  const faceCount = fMatch ? parseInt(fMatch[1], 10) : 0;
  const bodyLines = fullText
    .slice(headerEndIdx + 'end_header'.length)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const positions: number[] = [];
  for (let i = 0; i < vertexCount && i < bodyLines.length; i++) {
    const nums = bodyLines[i].split(/\s+/).map(Number);
    positions.push(nums[0] || 0, nums[1] || 0, nums[2] || 0);
  }

  const indices: number[] = [];
  for (let i = 0; i < faceCount && vertexCount + i < bodyLines.length; i++) {
    const nums = bodyLines[vertexCount + i].split(/\s+/).map(Number);
    const nVerts = nums[0] || 0;
    if (nVerts >= 3 && nums.length >= nVerts + 1) {
      const poly = nums.slice(1, 1 + nVerts);
      for (let t = 1; t + 1 < poly.length; t++) {
        indices.push(poly[0], poly[t], poly[t + 1]);
      }
    }
  }

  if (positions.length === 0 || indices.length === 0) {
    throw new Error('PLY file has empty vertex or face data.');
  }
  return ensureNormals({ name, positions, normals: [], uvs: [], indices });
}

function parse3mf(bytes: Uint8Array, name: string): MeshGeometry {
  const entries = safeUnzip(bytes);
  const modelKey = Object.keys(entries).find((k) => k.toLowerCase().endsWith('.model'));
  if (!modelKey) {
    throw new Error('Invalid 3MF file: 3D model XML missing.');
  }
  const xml = new TextDecoder().decode(entries[modelKey]);
  const positions: number[] = [];
  const indices: number[] = [];

  const vRegex = /<vertex\s+[^>]*x=["']([^"']+)["'][^>]*y=["']([^"']+)["'][^>]*z=["']([^"']+)["']/gi;
  let vm: RegExpExecArray | null;
  while ((vm = vRegex.exec(xml)) !== null) {
    positions.push(parseFloat(vm[1]) || 0, parseFloat(vm[2]) || 0, parseFloat(vm[3]) || 0);
  }

  const tRegex = /<triangle\s+[^>]*v1=["'](\d+)["'][^>]*v2=["'](\d+)["'][^>]*v3=["'](\d+)["']/gi;
  let tm: RegExpExecArray | null;
  while ((tm = tRegex.exec(xml)) !== null) {
    indices.push(parseInt(tm[1], 10), parseInt(tm[2], 10), parseInt(tm[3], 10));
  }

  if (positions.length === 0 || indices.length === 0) {
    throw new Error('No mesh geometry found inside 3MF model.');
  }
  return ensureNormals({ name, positions, normals: [], uvs: [], indices });
}

function parseGltfOrGlb(bytes: Uint8Array, fileName: string, isGlb: boolean): MeshGeometry {
  let gltfJson: Record<string, unknown>;
  let binBuffer: Uint8Array | null = null;

  if (isGlb) {
    if (bytes.length < 20) throw new Error('Invalid GLB file: too short.');
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
    if (view.getUint32(0, true) !== 0x46546c67) {
      throw new Error('Invalid GLB magic header.');
    }
    let offset = 12;
    let parsedJson: Record<string, unknown> | null = null;
    while (offset + 8 <= bytes.length) {
      const chunkLen = view.getUint32(offset, true);
      const chunkType = view.getUint32(offset + 4, true);
      const chunkData = bytes.subarray(offset + 8, offset + 8 + chunkLen);
      if (chunkType === 0x4e4f534a) {
        parsedJson = JSON.parse(new TextDecoder().decode(chunkData));
      } else if (chunkType === 0x004e4942) {
        binBuffer = chunkData;
      }
      offset += 8 + chunkLen;
    }
    if (!parsedJson) throw new Error('Invalid GLB: missing JSON chunk.');
    gltfJson = parsedJson;
  } else {
    gltfJson = JSON.parse(new TextDecoder().decode(bytes));
  }

  const buffers = (gltfJson.buffers as Array<{ uri?: string; byteLength: number }> | undefined) ?? [];
  const getBufferBytes = (bufferIndex: number): Uint8Array => {
    if (bufferIndex === 0 && binBuffer) return binBuffer;
    const uri = buffers[bufferIndex]?.uri;
    if (uri && uri.startsWith('data:') && uri.includes(',')) {
      return base64ToBytes(uri.split(',')[1]);
    }
    throw new Error('External .bin glTF buffers are not embedded; upload GLB or embedded glTF.');
  };

  const accessors = (gltfJson.accessors as Array<Record<string, unknown>> | undefined) ?? [];
  const bufferViews = (gltfJson.bufferViews as Array<Record<string, unknown>> | undefined) ?? [];

  const readAccessorFloats = (accIndex: number, components: number): number[] => {
    const acc = accessors[accIndex];
    if (!acc) return [];
    const bv = bufferViews[Number(acc.bufferView)];
    if (!bv) return [];
    const buf = getBufferBytes(Number(bv.buffer ?? 0));
    const byteOffset = Number(bv.byteOffset ?? 0) + Number(acc.byteOffset ?? 0);
    const stride = Number(bv.byteStride ?? components * 4);
    const count = Number(acc.count ?? 0);
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      const base = byteOffset + i * stride;
      for (let c = 0; c < components; c++) {
        out.push(view.getFloat32(base + c * 4, true));
      }
    }
    return out;
  };

  const readIndices = (accIndex: number): number[] => {
    const acc = accessors[accIndex];
    if (!acc) return [];
    const bv = bufferViews[Number(acc.bufferView)];
    if (!bv) return [];
    const buf = getBufferBytes(Number(bv.buffer ?? 0));
    const byteOffset = Number(bv.byteOffset ?? 0) + Number(acc.byteOffset ?? 0);
    const count = Number(acc.count ?? 0);
    const compType = Number(acc.componentType);
    const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
    const out: number[] = [];
    for (let i = 0; i < count; i++) {
      if (compType === 5121) out.push(view.getUint8(byteOffset + i));
      else if (compType === 5123) out.push(view.getUint16(byteOffset + i * 2, true));
      else out.push(view.getUint32(byteOffset + i * 4, true));
    }
    return out;
  };

  const meshes = (gltfJson.meshes as Array<{ name?: string; primitives: Array<Record<string, unknown>> }> | undefined) ?? [];
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (const mesh of meshes) {
    for (const prim of mesh.primitives ?? []) {
      const attrs = (prim.attributes as Record<string, number> | undefined) ?? {};
      if (attrs.POSITION === undefined) continue;
      const baseVertOffset = positions.length / 3;
      const pos = readAccessorFloats(attrs.POSITION, 3);
      positions.push(...pos);
      if (attrs.NORMAL !== undefined) {
        normals.push(...readAccessorFloats(attrs.NORMAL, 3));
      }
      if (attrs.TEXCOORD_0 !== undefined) {
        uvs.push(...readAccessorFloats(attrs.TEXCOORD_0, 2));
      }
      if (prim.indices !== undefined) {
        const primIdx = readIndices(Number(prim.indices));
        for (const idx of primIdx) indices.push(baseVertOffset + idx);
      } else {
        const vCount = pos.length / 3;
        for (let i = 0; i < vCount; i++) indices.push(baseVertOffset + i);
      }
    }
  }

  if (positions.length === 0 || indices.length === 0) {
    throw new Error('No mesh primitives with POSITION data found in glTF/GLB.');
  }
  return ensureNormals({ name: replaceFileExtension(fileName, '').replace(/\.$/, ''), positions, normals, uvs, indices });
}

function buildGltfData(mesh: MeshGeometry): { gltf: Record<string, unknown>; bin: Uint8Array } {
  const posArr = new Float32Array(mesh.positions);
  const normArr = new Float32Array(mesh.normals.length === mesh.positions.length ? mesh.normals : new Array(mesh.positions.length).fill(0));
  const useUint32 = mesh.positions.length / 3 > 65535;
  const idxArr = useUint32 ? new Uint32Array(mesh.indices) : new Uint16Array(mesh.indices);

  let minX = Infinity, minY = Infinity, minZ = Infinity;
  let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
  for (let i = 0; i < posArr.length; i += 3) {
    if (posArr[i] < minX) minX = posArr[i];
    if (posArr[i + 1] < minY) minY = posArr[i + 1];
    if (posArr[i + 2] < minZ) minZ = posArr[i + 2];
    if (posArr[i] > maxX) maxX = posArr[i];
    if (posArr[i + 1] > maxY) maxY = posArr[i + 1];
    if (posArr[i + 2] > maxZ) maxZ = posArr[i + 2];
  }

  const posBytes = new Uint8Array(posArr.buffer);
  const normBytes = new Uint8Array(normArr.buffer);
  const idxBytes = new Uint8Array(idxArr.buffer);
  const rawBinLen = posBytes.byteLength + normBytes.byteLength + idxBytes.byteLength;
  const paddedBinLen = Math.ceil(rawBinLen / 4) * 4;
  const bin = new Uint8Array(paddedBinLen);
  bin.set(posBytes, 0);
  bin.set(normBytes, posBytes.byteLength);
  bin.set(idxBytes, posBytes.byteLength + normBytes.byteLength);

  const vertCount = posArr.length / 3;
  const gltf: Record<string, unknown> = {
    asset: { version: '2.0', generator: 'HEAVEN Cloud Store Format Compiler' },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes: [{ mesh: 0, name: mesh.name }],
    meshes: [
      {
        name: mesh.name,
        primitives: [
          {
            attributes: { POSITION: 0, NORMAL: 1 },
            indices: 2,
          },
        ],
      },
    ],
    buffers: [{ byteLength: paddedBinLen }],
    bufferViews: [
      { buffer: 0, byteOffset: 0, byteLength: posBytes.byteLength, target: 34962 },
      { buffer: 0, byteOffset: posBytes.byteLength, byteLength: normBytes.byteLength, target: 34962 },
      { buffer: 0, byteOffset: posBytes.byteLength + normBytes.byteLength, byteLength: idxBytes.byteLength, target: 34963 },
    ],
    accessors: [
      {
        bufferView: 0,
        componentType: 5126,
        count: vertCount,
        type: 'VEC3',
        min: [minX, minY, minZ],
        max: [maxX, maxY, maxZ],
      },
      {
        bufferView: 1,
        componentType: 5126,
        count: vertCount,
        type: 'VEC3',
      },
      {
        bufferView: 2,
        componentType: useUint32 ? 5125 : 5123,
        count: idxArr.length,
        type: 'SCALAR',
      },
    ],
  };

  return { gltf, bin };
}

function serializeMeshToGlb(mesh: MeshGeometry): Uint8Array {
  const { gltf, bin } = buildGltfData(mesh);
  const jsonText = JSON.stringify(gltf);
  const jsonRaw = new TextEncoder().encode(jsonText);
  const jsonPad = Math.ceil(jsonRaw.length / 4) * 4;
  const jsonChunk = new Uint8Array(jsonPad);
  jsonChunk.fill(0x20);
  jsonChunk.set(jsonRaw);

  const totalLen = 12 + 8 + jsonChunk.length + 8 + bin.length;
  const out = new Uint8Array(totalLen);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true); // glTF
  view.setUint32(4, 2, true);
  view.setUint32(8, totalLen, true);

  view.setUint32(12, jsonChunk.length, true);
  view.setUint32(16, 0x4e4f534a, true); // JSON
  out.set(jsonChunk, 20);

  const binStart = 20 + jsonChunk.length;
  view.setUint32(binStart, bin.length, true);
  view.setUint32(binStart + 4, 0x004e4942, true); // BIN
  out.set(bin, binStart + 8);
  return out;
}

function serializeMeshToGltf(mesh: MeshGeometry): Uint8Array {
  const { gltf, bin } = buildGltfData(mesh);
  (gltf.buffers as Array<Record<string, unknown>>)[0].uri = `data:application/gltf-buffer;base64,${bytesToBase64(bin)}`;
  return new TextEncoder().encode(JSON.stringify(gltf, null, 2));
}

function serializeMeshToObj(mesh: MeshGeometry): Uint8Array {
  const lines: string[] = [`# Exported by HEAVEN Cloud Store Format Compiler`, `o ${mesh.name || 'mesh'}`];
  for (let i = 0; i < mesh.positions.length; i += 3) {
    lines.push(`v ${mesh.positions[i].toFixed(6)} ${mesh.positions[i + 1].toFixed(6)} ${mesh.positions[i + 2].toFixed(6)}`);
  }
  const hasNorms = mesh.normals.length === mesh.positions.length;
  if (hasNorms) {
    for (let i = 0; i < mesh.normals.length; i += 3) {
      lines.push(`vn ${mesh.normals[i].toFixed(6)} ${mesh.normals[i + 1].toFixed(6)} ${mesh.normals[i + 2].toFixed(6)}`);
    }
  }
  for (let i = 0; i + 2 < mesh.indices.length; i += 3) {
    const a = mesh.indices[i] + 1;
    const b = mesh.indices[i + 1] + 1;
    const c = mesh.indices[i + 2] + 1;
    lines.push(hasNorms ? `f ${a}//${a} ${b}//${b} ${c}//${c}` : `f ${a} ${b} ${c}`);
  }
  return new TextEncoder().encode(lines.join('\n') + '\n');
}

function serializeMeshToBinaryStl(mesh: MeshGeometry): Uint8Array {
  const triCount = Math.floor(mesh.indices.length / 3);
  const out = new Uint8Array(84 + triCount * 50);
  const headerText = new TextEncoder().encode('HEAVEN Cloud Store Binary STL');
  out.set(headerText.subarray(0, 80), 0);
  const view = new DataView(out.buffer);
  view.setUint32(80, triCount, true);

  for (let t = 0; t < triCount; t++) {
    const i0 = mesh.indices[t * 3];
    const i1 = mesh.indices[t * 3 + 1];
    const i2 = mesh.indices[t * 3 + 2];
    const ax = mesh.positions[i0 * 3] ?? 0;
    const ay = mesh.positions[i0 * 3 + 1] ?? 0;
    const az = mesh.positions[i0 * 3 + 2] ?? 0;
    const bx = mesh.positions[i1 * 3] ?? 0;
    const by = mesh.positions[i1 * 3 + 1] ?? 0;
    const bz = mesh.positions[i1 * 3 + 2] ?? 0;
    const cx = mesh.positions[i2 * 3] ?? 0;
    const cy = mesh.positions[i2 * 3 + 1] ?? 0;
    const cz = mesh.positions[i2 * 3 + 2] ?? 0;
    const [nx, ny, nz] = computeFaceNormal(ax, ay, az, bx, by, bz, cx, cy, cz);

    const off = 84 + t * 50;
    view.setFloat32(off, nx, true);
    view.setFloat32(off + 4, ny, true);
    view.setFloat32(off + 8, nz, true);
    view.setFloat32(off + 12, ax, true);
    view.setFloat32(off + 16, ay, true);
    view.setFloat32(off + 20, az, true);
    view.setFloat32(off + 24, bx, true);
    view.setFloat32(off + 28, by, true);
    view.setFloat32(off + 32, bz, true);
    view.setFloat32(off + 36, cx, true);
    view.setFloat32(off + 40, cy, true);
    view.setFloat32(off + 44, cz, true);
  }
  return out;
}

function serializeMeshToPly(mesh: MeshGeometry): Uint8Array {
  const vertCount = Math.floor(mesh.positions.length / 3);
  const faceCount = Math.floor(mesh.indices.length / 3);
  const lines: string[] = [
    'ply',
    'format ascii 1.0',
    `element vertex ${vertCount}`,
    'property float x',
    'property float y',
    'property float z',
    `element face ${faceCount}`,
    'property list uchar int vertex_indices',
    'end_header',
  ];
  for (let i = 0; i < vertCount; i++) {
    lines.push(
      `${mesh.positions[i * 3].toFixed(6)} ${mesh.positions[i * 3 + 1].toFixed(6)} ${mesh.positions[i * 3 + 2].toFixed(6)}`
    );
  }
  for (let t = 0; t < faceCount; t++) {
    lines.push(`3 ${mesh.indices[t * 3]} ${mesh.indices[t * 3 + 1]} ${mesh.indices[t * 3 + 2]}`);
  }
  return new TextEncoder().encode(lines.join('\n') + '\n');
}

/* ============================================================================
 * Pure Binary PDF 1.4 Writer (Isomorphic Text & Image Pages)
 * ========================================================================== */

function escapePdfString(text: string): string {
  return text
    .replace(/[^\x20-\x7e]/g, ' ')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function buildPdfFromObjects(objects: Uint8Array[], catalogId = 1): Uint8Array {
  const parts: Uint8Array[] = [];
  const enc = new TextEncoder();
  const offsets: number[] = [0];
  let cursor = 0;

  const pushBytes = (chunk: Uint8Array) => {
    parts.push(chunk);
    cursor += chunk.byteLength;
  };
  const pushStr = (s: string) => pushBytes(enc.encode(s));

  pushStr('%PDF-1.4\n%\xFF\xFF\xFF\xFF\n');

  for (let i = 0; i < objects.length; i++) {
    offsets.push(cursor);
    pushStr(`${i + 1} 0 obj\n`);
    pushBytes(objects[i]);
    pushStr('\nendobj\n');
  }

  const xrefStart = cursor;
  pushStr(`xref\n0 ${objects.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (let i = 1; i < offsets.length; i++) {
    pushStr(`${String(offsets[i]).padStart(10, '0')} 00000 n \n`);
  }
  pushStr(`trailer\n<< /Size ${objects.length + 1} /Root ${catalogId} 0 R >>\nstartxref\n${xrefStart}\n%%EOF\n`);

  const out = new Uint8Array(cursor);
  let pos = 0;
  for (const p of parts) {
    out.set(p, pos);
    pos += p.byteLength;
  }
  return out;
}

function buildTextPdf(title: string, sections: Array<{ heading?: string; body: string[] }>): Uint8Array {
  const enc = new TextEncoder();
  const pageLines: string[][] = [[]];
  const pushLine = (line: string) => {
    if (pageLines[pageLines.length - 1].length >= 46) {
      pageLines.push([]);
    }
    pageLines[pageLines.length - 1].push(line);
  };

  pushLine(title.toUpperCase());
  pushLine('');
  for (const sec of sections) {
    if (sec.heading) {
      pushLine(sec.heading);
    }
    for (const para of sec.body) {
      const words = para.split(/\s+/).filter(Boolean);
      let current = '';
      for (const word of words) {
        if ((current + ' ' + word).trim().length > 82) {
          pushLine(current.trim());
          current = word;
        } else {
          current = `${current} ${word}`.trim();
        }
      }
      if (current) pushLine(current);
      pushLine('');
    }
  }

  // Object layout: 1 = Catalog, 2 = Pages, 3 = Font, then pairs of (Page, ContentStream)
  const objects: Uint8Array[] = [];
  const pageRefs: string[] = [];

  for (let i = 0; i < pageLines.length; i++) {
    const pageObjId = 4 + i * 2;
    pageRefs.push(`${pageObjId} 0 R`);
  }

  objects.push(enc.encode('<< /Type /Catalog /Pages 2 0 R >>'));
  objects.push(enc.encode(`<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageRefs.length} >>`));
  objects.push(enc.encode('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>'));

  for (let i = 0; i < pageLines.length; i++) {
    const contentId = 5 + i * 2;
    const pageDict = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 3 0 R >> >> /Contents ${contentId} 0 R >>`;
    objects.push(enc.encode(pageDict));

    const cmds: string[] = ['BT', '/F1 11 Tf', '54 740 Td', '14 TL'];
    for (const line of pageLines[i]) {
      cmds.push(`(${escapePdfString(line)}) Tj T*`);
    }
    cmds.push('ET');
    const streamStr = cmds.join('\n');
    const streamBytes = zlibSync(enc.encode(streamStr));
    const head = enc.encode(`<< /Length ${streamBytes.byteLength} /Filter /FlateDecode >>\nstream\n`);
    const tail = enc.encode('\nendstream');
    const full = new Uint8Array(head.length + streamBytes.length + tail.length);
    full.set(head, 0);
    full.set(streamBytes, head.length);
    full.set(tail, head.length + streamBytes.length);
    objects.push(full);
  }

  return buildPdfFromObjects(objects);
}

function parseJpegDimensions(bytes: Uint8Array): { width: number; height: number } | null {
  let i = 2;
  while (i + 9 < bytes.length) {
    if (bytes[i] !== 0xff) {
      i += 1;
      continue;
    }
    const marker = bytes[i + 1];
    if (marker === 0xc0 || marker === 0xc2) {
      const height = (bytes[i + 5] << 8) | bytes[i + 6];
      const width = (bytes[i + 7] << 8) | bytes[i + 8];
      return { width: Math.max(1, width), height: Math.max(1, height) };
    }
    const len = (bytes[i + 2] << 8) | bytes[i + 3];
    if (len < 2) break;
    i += 2 + len;
  }
  return null;
}

function buildImagePdf(pages: Array<{ jpegBytes: Uint8Array; width: number; height: number }>): Uint8Array {
  const enc = new TextEncoder();
  const objects: Uint8Array[] = [];
  const pageRefs: string[] = [];

  for (let i = 0; i < pages.length; i++) {
    pageRefs.push(`${3 + i * 3} 0 R`);
  }

  objects.push(enc.encode('<< /Type /Catalog /Pages 2 0 R >>'));
  objects.push(enc.encode(`<< /Type /Pages /Kids [${pageRefs.join(' ')}] /Count ${pageRefs.length} >>`));

  for (let i = 0; i < pages.length; i++) {
    const page = pages[i];
    const imgId = 4 + i * 3;
    const contentId = 5 + i * 3;
    const w = Math.max(1, Math.min(page.width, 612));
    const h = Math.round((w / Math.max(1, page.width)) * page.height);
    const pageW = 612;
    const pageH = Math.max(792, h + 48);
    const x = Math.round((pageW - w) / 2);
    const y = Math.round((pageH - h) / 2);

    objects.push(
      enc.encode(
        `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 ${imgId} 0 R >> >> /Contents ${contentId} 0 R >>`
      )
    );

    const imgHead = enc.encode(
      `<< /Type /XObject /Subtype /Image /Width ${page.width} /Height ${page.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${page.jpegBytes.byteLength} >>\nstream\n`
    );
    const imgTail = enc.encode('\nendstream');
    const imgFull = new Uint8Array(imgHead.length + page.jpegBytes.length + imgTail.length);
    imgFull.set(imgHead, 0);
    imgFull.set(page.jpegBytes, imgHead.length);
    imgFull.set(imgTail, imgHead.length + page.jpegBytes.length);
    objects.push(imgFull);

    const contentStr = `q\n${w} 0 0 ${h} ${x} ${y} cm\n/Im0 Do\nQ\n`;
    objects.push(enc.encode(`<< /Length ${contentStr.length} >>\nstream\n${contentStr}\nendstream`));
  }

  return buildPdfFromObjects(objects);
}

/* ============================================================================
 * 2D Canvas & Vector Compilation
 * ========================================================================== */

async function rasterize2dInBrowser(
  bytes: Uint8Array,
  srcFmt: string,
  targetFmt: 'PNG' | 'JPEG' | 'WEBP'
): Promise<{ bytes: Uint8Array; width: number; height: number }> {
  if (typeof document === 'undefined' || typeof Image === 'undefined') {
    throw new Error(`Browser canvas is required to rasterize ${srcFmt} to ${targetFmt}.`);
  }

  const mimeMap: Record<string, string> = {
    PNG: 'image/png',
    JPG: 'image/jpeg',
    JPEG: 'image/jpeg',
    WEBP: 'image/webp',
    GIF: 'image/gif',
    BMP: 'image/bmp',
    SVG: 'image/svg+xml',
  };
  const srcMime = mimeMap[srcFmt] ?? 'image/png';
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const blobUrl = URL.createObjectURL(new Blob([copy], { type: srcMime }));

  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error(`Unable to decode ${srcFmt} image.`));
      el.src = blobUrl;
    });

    const width = Math.max(1, img.naturalWidth || img.width || 1024);
    const height = Math.max(1, img.naturalHeight || img.height || 1024);
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable.');
    if (targetFmt === 'JPEG') {
      ctx.fillStyle = '#FFFFFF';
      ctx.fillRect(0, 0, width, height);
    }
    ctx.drawImage(img, 0, 0, width, height);

    const outMime = targetFmt === 'PNG' ? 'image/png' : targetFmt === 'WEBP' ? 'image/webp' : 'image/jpeg';
    const outBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob(
        (b) => (b ? resolve(b) : reject(new Error(`Failed to encode ${targetFmt}.`))),
        outMime,
        0.92
      );
    });
    const outBytes = new Uint8Array(await outBlob.arrayBuffer());
    return { bytes: outBytes, width, height };
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}

/* ============================================================================
 * Ebook Parsing & Compilation (TXT / RTF / FB2 / EPUB / CBZ)
 * ========================================================================== */

interface ParsedBook {
  title: string;
  author: string;
  chapters: Array<{ title: string; paragraphs: string[] }>;
  images?: Array<{ name: string; mime: string; bytes: Uint8Array }>;
}

function stripRtfToText(rawRtf: string): string {
  // Remove header metadata groups & decode basic escapes cleanly
  const cleaned = rawRtf
    .replace(/\{\\\*?[\\a-z]+\s*[^}]*\}/gi, (group) => {
      if (/\\(fonttbl|colortbl|stylesheet|info|pict|object)/i.test(group)) return '';
      return group;
    })
    .replace(/\\par[d]?/g, '\n')
    .replace(/\\line/g, '\n')
    .replace(/\\tab/g, ' ')
    .replace(/\\'([0-9a-fA-F]{2})/g, (_, hex) => String.fromCharCode(parseInt(hex, 16)))
    .replace(/\\u(-?\d+)\??/g, (_, code) => String.fromCharCode(Math.abs(parseInt(code, 10))))
    .replace(/\\[a-z]+-?\d* ?/gi, '')
    .replace(/[{}]/g, '');
  return cleaned.replace(/\n{3,}/g, '\n\n').trim();
}

function parseBookFromSource(bytes: Uint8Array, srcFmt: string, fileName: string, productName?: string, author?: string): ParsedBook {
  const defaultTitle = productName?.trim() || replaceFileExtension(fileName, '').replace(/\.$/, '') || 'Untitled Book';
  const defaultAuthor = author?.trim() || 'HEAVEN Cloud Store';

  if (srcFmt === 'TXT') {
    const text = new TextDecoder().decode(bytes);
    const paras = text
      .split(/\r?\n\r?\n+/)
      .map((p) => p.replace(/\r?\n/g, ' ').trim())
      .filter(Boolean);
    return {
      title: defaultTitle,
      author: defaultAuthor,
      chapters: [{ title: defaultTitle, paragraphs: paras.length > 0 ? paras : [''] }],
    };
  }

  if (srcFmt === 'RTF') {
    const text = stripRtfToText(new TextDecoder().decode(bytes));
    const paras = text.split(/\n+/).map((p) => p.trim()).filter(Boolean);
    return {
      title: defaultTitle,
      author: defaultAuthor,
      chapters: [{ title: defaultTitle, paragraphs: paras.length > 0 ? paras : [''] }],
    };
  }

  if (srcFmt === 'FB2') {
    const xml = new TextDecoder().decode(bytes);
    const titleMatch = xml.match(/<book-title>([\s\S]*?)<\/book-title>/i);
    const firstName = xml.match(/<first-name>([\s\S]*?)<\/first-name>/i)?.[1]?.trim() ?? '';
    const lastName = xml.match(/<last-name>([\s\S]*?)<\/last-name>/i)?.[1]?.trim() ?? '';
    const parsedAuthor = `${firstName} ${lastName}`.trim() || defaultAuthor;
    const parsedTitle = titleMatch ? decodeXmlEntities(titleMatch[1].replace(/<[^>]+>/g, '').trim()) : defaultTitle;

    const chapters: Array<{ title: string; paragraphs: string[] }> = [];
    const secRegex = /<section>([\s\S]*?)<\/section>/gi;
    let sm: RegExpExecArray | null;
    while ((sm = secRegex.exec(xml)) !== null) {
      const block = sm[1];
      const secTitleMatch = block.match(/<title>([\s\S]*?)<\/title>/i);
      const secTitle = secTitleMatch
        ? decodeXmlEntities(secTitleMatch[1].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim())
        : `Chapter ${chapters.length + 1}`;
      const paragraphs: string[] = [];
      const pRegex = /<p>([\s\S]*?)<\/p>/gi;
      let pm: RegExpExecArray | null;
      while ((pm = pRegex.exec(block)) !== null) {
        const cleanP = decodeXmlEntities(pm[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
        if (cleanP) paragraphs.push(cleanP);
      }
      if (paragraphs.length > 0) {
        chapters.push({ title: secTitle, paragraphs });
      }
    }

    if (chapters.length === 0) {
      const plain = decodeXmlEntities(xml.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
      chapters.push({ title: parsedTitle, paragraphs: [plain || ''] });
    }

    return { title: parsedTitle, author: parsedAuthor, chapters };
  }

  if (srcFmt === 'EPUB') {
    const entries = safeUnzip(bytes);
    const xhtmlPaths = Object.keys(entries)
      .filter((k) => /\.(xhtml|html|htm)$/i.test(k) && !k.endsWith('nav.xhtml'))
      .sort((a, b) => a.localeCompare(b));
    const chapters: Array<{ title: string; paragraphs: string[] }> = [];

    for (const p of xhtmlPaths) {
      const html = new TextDecoder().decode(entries[p]);
      const hMatch = html.match(/<(?:h1|h2|title)[^>]*>([\s\S]*?)<\/(?:h1|h2|title)>/i);
      const chapTitle = hMatch ? decodeXmlEntities(hMatch[1].replace(/<[^>]+>/g, '').trim()) : `Chapter ${chapters.length + 1}`;
      const paragraphs: string[] = [];
      const pRegex = /<p[^>]*>([\s\S]*?)<\/p>/gi;
      let pm: RegExpExecArray | null;
      while ((pm = pRegex.exec(html)) !== null) {
        const text = decodeXmlEntities(pm[1].replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim());
        if (text) paragraphs.push(text);
      }
      if (paragraphs.length > 0) chapters.push({ title: chapTitle, paragraphs });
    }
    if (chapters.length === 0) {
      chapters.push({ title: defaultTitle, paragraphs: [''] });
    }
    return { title: defaultTitle, author: defaultAuthor, chapters };
  }

  if (srcFmt === 'CBZ') {
    const entries = safeUnzip(bytes);
    const imagePaths = Object.keys(entries)
      .filter((k) => /\.(png|jpe?g|webp|gif)$/i.test(k))
      .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
    const images = imagePaths.map((p, idx) => {
      const ext = getExtensionUpper(p).toLowerCase();
      const mime = ext === 'png' ? 'image/png' : ext === 'webp' ? 'image/webp' : ext === 'gif' ? 'image/gif' : 'image/jpeg';
      return {
        name: `page-${String(idx + 1).padStart(3, '0')}.${ext === 'jpeg' ? 'jpg' : ext}`,
        mime,
        bytes: entries[p],
      };
    });
    return {
      title: defaultTitle,
      author: defaultAuthor,
      chapters: images.map((img, i) => ({
        title: `Page ${i + 1}`,
        paragraphs: [`[Image: ${img.name}]`],
      })),
      images,
    };
  }

  throw new Error(`Unsupported ebook source format: ${srcFmt}`);
}

function serializeBookToEpub(book: ParsedBook): Uint8Array {
  const enc = new TextEncoder();
  const bookId = `urn:heaven:ebook:${Date.now()}`;
  const files: Zippable = {};

  // EPUB specification requires mimetype uncompressed and first
  files['mimetype'] = [enc.encode('application/epub+zip'), { level: 0 }];
  files['META-INF/container.xml'] = enc.encode(
    `<?xml version="1.0" encoding="UTF-8"?>\n<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container"><rootfiles><rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/></rootfiles></container>`
  );

  const manifestItems: string[] = [
    `<item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>`,
  ];
  const spineItems: string[] = [];
  const navPoints: string[] = [];

  if (book.images && book.images.length > 0) {
    book.images.forEach((img, idx) => {
      const href = `images/${img.name}`;
      files[`OEBPS/${href}`] = img.bytes;
      manifestItems.push(`<item id="img-${idx + 1}" href="${href}" media-type="${img.mime}"/>`);

      const pageHref = `page-${idx + 1}.xhtml`;
      files[`OEBPS/${pageHref}`] = enc.encode(
        `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${escapeXml(book.title)} - Page ${idx + 1}</title></head><body style="margin:0;text-align:center;"><img src="${href}" alt="Page ${idx + 1}" style="max-width:100%;height:auto;"/></body></html>`
      );
      manifestItems.push(`<item id="chap-${idx + 1}" href="${pageHref}" media-type="application/xhtml+xml"/>`);
      spineItems.push(`<itemref idref="chap-${idx + 1}"/>`);
      navPoints.push(`<navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}"><navLabel><text>Page ${idx + 1}</text></navLabel><content src="${pageHref}"/></navPoint>`);
    });
  } else {
    book.chapters.forEach((chap, idx) => {
      const chapHref = `chapter-${idx + 1}.xhtml`;
      const parasXml = chap.paragraphs.map((p) => `<p>${escapeXml(p)}</p>`).join('\n');
      files[`OEBPS/${chapHref}`] = enc.encode(
        `<?xml version="1.0" encoding="utf-8"?>\n<!DOCTYPE html>\n<html xmlns="http://www.w3.org/1999/xhtml"><head><title>${escapeXml(chap.title)}</title></head><body><h1>${escapeXml(chap.title)}</h1>\n${parasXml}\n</body></html>`
      );
      manifestItems.push(`<item id="chap-${idx + 1}" href="${chapHref}" media-type="application/xhtml+xml"/>`);
      spineItems.push(`<itemref idref="chap-${idx + 1}"/>`);
      navPoints.push(
        `<navPoint id="navPoint-${idx + 1}" playOrder="${idx + 1}"><navLabel><text>${escapeXml(chap.title)}</text></navLabel><content src="${chapHref}"/></navPoint>`
      );
    });
  }

  files['OEBPS/toc.ncx'] = enc.encode(
    `<?xml version="1.0" encoding="UTF-8"?>\n<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1"><head><meta name="dtb:uid" content="${bookId}"/></head><docTitle><text>${escapeXml(book.title)}</text></docTitle><navMap>${navPoints.join('')}</navMap></ncx>`
  );

  files['OEBPS/content.opf'] = enc.encode(
    `<?xml version="1.0" encoding="utf-8"?>\n<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookId" version="2.0"><metadata xmlns:dc="http://purl.org/dc/elements/1.1/"><dc:title>${escapeXml(book.title)}</dc:title><dc:creator>${escapeXml(book.author)}</dc:creator><dc:language>en</dc:language><dc:identifier id="BookId">${bookId}</dc:identifier></metadata><manifest>${manifestItems.join('')}</manifest><spine toc="ncx">${spineItems.join('')}</spine></package>`
  );

  return zipSync(files, { level: 6 });
}

function serializeBookToFb2(book: ParsedBook): Uint8Array {
  const sectionsXml = book.chapters
    .map(
      (ch) =>
        `<section><title><p>${escapeXml(ch.title)}</p></title>${ch.paragraphs
          .map((p) => `<p>${escapeXml(p)}</p>`)
          .join('')}</section>`
    )
    .join('\n');

  const xml = `<?xml version="1.0" encoding="utf-8"?>\n<FictionBook xmlns="http://www.gribuser.ru/xml/fictionbook/2.0"><description><title-info><author><first-name>${escapeXml(book.author)}</first-name></author><book-title>${escapeXml(book.title)}</book-title><lang>en</lang></title-info></description><body>${sectionsXml}</body></FictionBook>\n`;
  return new TextEncoder().encode(xml);
}

/* ============================================================================
 * Public Compilation Entrypoint
 * ========================================================================== */

export async function compilePackageFormat(input: CompilePackageInput): Promise<CompilePackageResult> {
  const srcFmt = (input.sourceFormat || getExtensionUpper(input.fileName)).trim().toUpperCase();
  const dstFmt = input.targetFormat.trim().toUpperCase();

  if (!srcFmt || !dstFmt) {
    throw new Error('Both source and target formats are required.');
  }

  if (srcFmt === dstFmt) {
    return {
      bytes: input.bytes,
      fileName: input.fileName,
      mimeType: MIME_BY_EXT[dstFmt] ?? 'application/octet-stream',
      targetFormat: dstFmt,
      summary: `Original ${dstFmt} package preserved.`,
    };
  }

  // 1. Archive Repackaging -> ZIP
  if (dstFmt === 'ZIP') {
    return wrapInZip(input.bytes, input.fileName, srcFmt);
  }

  // 2. Android Bundle Compilation -> APK
  if (dstFmt === 'APK') {
    if (srcFmt === 'AAB') {
      return compileAabToApk(input.bytes, input.fileName);
    }
    if (srcFmt === 'XAPK' || srcFmt === 'APKS' || srcFmt === 'APKM') {
      return compileSplitBundleToApk(input.bytes, input.fileName, srcFmt);
    }
    throw new Error(`Cannot compile ${srcFmt} to APK.`);
  }

  // 3. 3D Mesh Compilation
  if (['OBJ', 'STL', 'PLY', 'GLTF', 'GLB', 'VRM', '3MF'].includes(srcFmt) && ['GLB', 'GLTF', 'OBJ', 'STL', 'PLY'].includes(dstFmt)) {
    const baseName = replaceFileExtension(input.fileName, '').replace(/\.$/, '') || 'mesh';
    let mesh: MeshGeometry;
    if (srcFmt === 'OBJ') mesh = parseObj(input.bytes, baseName);
    else if (srcFmt === 'STL') mesh = parseStl(input.bytes, baseName);
    else if (srcFmt === 'PLY') mesh = parsePly(input.bytes, baseName);
    else if (srcFmt === '3MF') mesh = parse3mf(input.bytes, baseName);
    else mesh = parseGltfOrGlb(input.bytes, input.fileName, srcFmt === 'GLB' || srcFmt === 'VRM');

    let outBytes: Uint8Array;
    if (dstFmt === 'GLB') outBytes = serializeMeshToGlb(mesh);
    else if (dstFmt === 'GLTF') outBytes = serializeMeshToGltf(mesh);
    else if (dstFmt === 'OBJ') outBytes = serializeMeshToObj(mesh);
    else if (dstFmt === 'STL') outBytes = serializeMeshToBinaryStl(mesh);
    else outBytes = serializeMeshToPly(mesh);

    const triCount = Math.floor(mesh.indices.length / 3);
    return {
      bytes: outBytes,
      fileName: replaceFileExtension(input.fileName, dstFmt.toLowerCase()),
      mimeType: MIME_BY_EXT[dstFmt] ?? 'application/octet-stream',
      targetFormat: dstFmt,
      summary: `Compiled ${srcFmt} -> ${dstFmt} (${triCount.toLocaleString()} triangles).`,
    };
  }

  // 4. 2D Compilation
  if (['PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'BMP', 'SVG'].includes(srcFmt)) {
    if (dstFmt === 'PNG' || dstFmt === 'JPEG' || dstFmt === 'JPG' || dstFmt === 'WEBP') {
      const targetRaster = dstFmt === 'JPG' ? 'JPEG' : (dstFmt as 'PNG' | 'JPEG' | 'WEBP');
      const { bytes: outBytes, width, height } = await rasterize2dInBrowser(input.bytes, srcFmt, targetRaster);
      return {
        bytes: outBytes,
        fileName: replaceFileExtension(input.fileName, dstFmt.toLowerCase()),
        mimeType: MIME_BY_EXT[dstFmt] ?? 'image/png',
        targetFormat: dstFmt,
        summary: `Converted ${srcFmt} -> ${dstFmt} (${width}x${height}).`,
      };
    }

    if (dstFmt === 'SVG') {
      const mimeMap: Record<string, string> = {
        PNG: 'image/png',
        JPG: 'image/jpeg',
        JPEG: 'image/jpeg',
        WEBP: 'image/webp',
        GIF: 'image/gif',
        BMP: 'image/bmp',
      };
      const b64 = bytesToBase64(input.bytes);
      const svgText = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024" width="1024" height="1024"><image href="data:${mimeMap[srcFmt] ?? 'image/png'};base64,${b64}" width="1024" height="1024" preserveAspectRatio="xMidYMid meet"/></svg>`;
      return {
        bytes: new TextEncoder().encode(svgText),
        fileName: replaceFileExtension(input.fileName, 'svg'),
        mimeType: MIME_BY_EXT.SVG,
        targetFormat: 'SVG',
        summary: `Embedded ${srcFmt} artwork into vector SVG container.`,
      };
    }

    if (dstFmt === 'PDF') {
      if (srcFmt === 'JPG' || srcFmt === 'JPEG') {
        const dims = parseJpegDimensions(input.bytes) ?? { width: 1024, height: 1024 };
        const pdfBytes = buildImagePdf([{ jpegBytes: input.bytes, width: dims.width, height: dims.height }]);
        return {
          bytes: pdfBytes,
          fileName: replaceFileExtension(input.fileName, 'pdf'),
          mimeType: MIME_BY_EXT.PDF,
          targetFormat: 'PDF',
          summary: `Compiled JPEG -> PDF (${dims.width}x${dims.height}).`,
        };
      }
      if (typeof document !== 'undefined') {
        const { bytes: jpegBytes, width, height } = await rasterize2dInBrowser(input.bytes, srcFmt, 'JPEG');
        const pdfBytes = buildImagePdf([{ jpegBytes, width, height }]);
        return {
          bytes: pdfBytes,
          fileName: replaceFileExtension(input.fileName, 'pdf'),
          mimeType: MIME_BY_EXT.PDF,
          targetFormat: 'PDF',
          summary: `Compiled ${srcFmt} -> PDF (${width}x${height}).`,
        };
      }
      const pdfBytes = buildTextPdf(input.productName || input.fileName, [
        { heading: `${srcFmt} Asset Summary`, body: [`Source file: ${input.fileName}`, `Size: ${input.bytes.byteLength} bytes`] },
      ]);
      return {
        bytes: pdfBytes,
        fileName: replaceFileExtension(input.fileName, 'pdf'),
        mimeType: MIME_BY_EXT.PDF,
        targetFormat: 'PDF',
        summary: `Compiled ${srcFmt} -> PDF document.`,
      };
    }
  }

  // 5. Ebook Compilation
  if (['TXT', 'RTF', 'FB2', 'EPUB', 'CBZ'].includes(srcFmt)) {
    const book = parseBookFromSource(input.bytes, srcFmt, input.fileName, input.productName, input.author);

    if (dstFmt === 'EPUB') {
      const epubBytes = serializeBookToEpub(book);
      return {
        bytes: epubBytes,
        fileName: replaceFileExtension(input.fileName, 'epub'),
        mimeType: MIME_BY_EXT.EPUB,
        targetFormat: 'EPUB',
        summary: `Compiled ${srcFmt} -> EPUB (${book.chapters.length} section(s)).`,
      };
    }

    if (dstFmt === 'PDF') {
      if (book.images && book.images.length > 0 && typeof document !== 'undefined') {
        const pdfPages: Array<{ jpegBytes: Uint8Array; width: number; height: number }> = [];
        for (const img of book.images) {
          const ext = getExtensionUpper(img.name);
          if (ext === 'JPG' || ext === 'JPEG') {
            const dims = parseJpegDimensions(img.bytes) ?? { width: 1000, height: 1400 };
            pdfPages.push({ jpegBytes: img.bytes, width: dims.width, height: dims.height });
          } else {
            const { bytes: jpg, width, height } = await rasterize2dInBrowser(img.bytes, ext, 'JPEG');
            pdfPages.push({ jpegBytes: jpg, width, height });
          }
        }
        const pdfBytes = buildImagePdf(pdfPages);
        return {
          bytes: pdfBytes,
          fileName: replaceFileExtension(input.fileName, 'pdf'),
          mimeType: MIME_BY_EXT.PDF,
          targetFormat: 'PDF',
          summary: `Compiled ${srcFmt} comic -> PDF (${pdfPages.length} pages).`,
        };
      }
      const pdfBytes = buildTextPdf(
        book.title,
        book.chapters.map((c) => ({ heading: c.title, body: c.paragraphs }))
      );
      return {
        bytes: pdfBytes,
        fileName: replaceFileExtension(input.fileName, 'pdf'),
        mimeType: MIME_BY_EXT.PDF,
        targetFormat: 'PDF',
        summary: `Compiled ${srcFmt} -> PDF (${book.chapters.length} chapter(s)).`,
      };
    }

    if (dstFmt === 'TXT') {
      const txtContent = book.chapters
        .map((c) => `${c.title}\n${'='.repeat(Math.min(c.title.length, 40))}\n\n${c.paragraphs.join('\n\n')}`)
        .join('\n\n');
      return {
        bytes: new TextEncoder().encode(txtContent + '\n'),
        fileName: replaceFileExtension(input.fileName, 'txt'),
        mimeType: MIME_BY_EXT.TXT,
        targetFormat: 'TXT',
        summary: `Extracted ${srcFmt} -> UTF-8 TXT.`,
      };
    }

    if (dstFmt === 'FB2') {
      const fb2Bytes = serializeBookToFb2(book);
      return {
        bytes: fb2Bytes,
        fileName: replaceFileExtension(input.fileName, 'fb2'),
        mimeType: MIME_BY_EXT.FB2,
        targetFormat: 'FB2',
        summary: `Compiled ${srcFmt} -> FictionBook XML (.fb2).`,
      };
    }
  }

  throw new Error(`Compilation path ${srcFmt} -> ${dstFmt} is not supported.`);
}
