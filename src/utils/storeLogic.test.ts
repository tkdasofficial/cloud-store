import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validatePackageChunkSignature,
  validatePackageExtensionAndHeader,
} from '../../supabase/functions/_shared/validation';
import {
  createInitialHistory,
  getActiveNavTab,
  getDefaultBackFallback,
  isRestorableActiveRoute,
  pushHistoryEntry,
  replaceHistoryEntry,
  resolveBackAction,
  resolveInitialActivePath,
  resolveLegacyRedirect,
  sanitizeInternalPath,
  shouldShowBottomNav,
  shouldShowGlobalHeader,
  syncPopHistoryEntry,
} from './navigation';
import { getProductPath, getProductPid, isValidProductPid, parseProductRoute } from './productUrl';
import {
  getAvailableSubCategories,
  getDynamicSearchFilters,
  getLiveSuggestions,
  normalizeSearchHistory,
  searchProducts,
} from './search';
import {
  createOtpRecord,
  generateEightDigitOtp,
  validateEmailFormat,
  validatePasswordStrength,
  verifyOtpAttempt,
} from './auth';
import {
  SUPPORTED_PLATFORMS,
  chunkIntoTriples,
  compareSemver,
  formatPrice,
  getProductActionState,
  normalizeSupportedPlatforms,
  toFiniteNumber,
  toOptionalPositiveInt,
  validatePublishReadiness,
} from './catalog';
import {
  detectPlatformsFromFormat,
  getAllowedFormatsForProduct,
  getFormatsForPlatforms,
  validateClientPackageFile,
  validatePackageFileHeader,
} from './productFormats';
import { buildZipValidationTailSlice } from './zipInspect';
import {
  deriveVersionCodeFromSemver,
  extractBuildMetadata,
  extractBuildMetadataFromFile,
} from './buildMetadata';
import { unzipSync, zipSync } from 'fflate';
import {
  EMAIL_DESIGN_TOKENS,
  HEAVEN_EMAIL_TEMPLATES,
  renderEmailTemplateForPreview,
} from './emailTemplates';
import {
  mapRowToCollection,
  mapRowToProduct,
  mapRowToProductMedia,
  mapRowToPurchase,
  type CollectionRow,
  type ProductMediaRow,
  type ProductRow,
  type PurchaseRow,
} from './supabaseMappers';
import type { Product } from '../types/store';

const sampleProducts: Product[] = [
  {
    id: 'app-1',
    slug: 'cadence-notes',
    name: 'Cadence Notes',
    category: 'apps',
    subCategory: 'Productivity',
    developerOrAuthor: 'HEAVEN Core Studio',
    publisherInfo: 'HEAVEN Systems',
    shortDescription: 'Minimalist offline-first markdown workspace.',
    about: 'A distraction-free monochrome writing and knowledge studio.',
    whatsNew: 'Added instant local indexing.',
    features: ['Offline sync', 'Markdown tables'],
    requirements: ['Android 11+'],
    formats: ['APK'],
    platforms: ['Android'],
    version: '2.1.0',
    versionHistory: [],
    downloadSize: '42 MB',
    fileName: 'cadence-notes-2.1.0.apk',
    downloadAvailable: true,
    uploadStatus: 'ready',
    priceCents: 0,
    artworkUrl: '',
    artworkVariant: 'monolith',
    screenshots: [],
    keywords: ['markdown', 'notes', 'writing'],
    featured: true,
    popular: true,
    collectionIds: ['col-1'],
    status: 'published',
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-11-15T10:00:00Z',
  },
  {
    id: 'asset-1',
    slug: 'obsidian-vessel-glb',
    name: 'Obsidian Vessel Pack',
    category: 'assets',
    subCategory: '3D Models',
    developerOrAuthor: 'Atelier Nord',
    publisherInfo: 'Atelier Nord',
    shortDescription: 'Architectural ceramic and stone 3D vessels.',
    about: 'High-precision architectural 3D models ready for GLTF pipelines.',
    whatsNew: '4K normal maps included.',
    features: ['Clean topology'],
    requirements: ['Blender 4.0+'],
    formats: ['GLB', 'FBX', 'OBJ'],
    platforms: ['Cross-platform'],
    version: '1.0.0',
    versionHistory: [],
    downloadSize: '185 MB',
    fileName: 'obsidian-vessel-pack.zip',
    downloadAvailable: true,
    uploadStatus: 'ready',
    priceCents: 1800,
    artworkUrl: '',
    artworkVariant: 'wireframe',
    screenshots: [],
    keywords: ['3d', 'sculpture', 'glb', 'ceramic'],
    featured: true,
    popular: false,
    collectionIds: ['col-2'],
    status: 'published',
    createdAt: '2026-11-20T10:00:00Z',
    updatedAt: '2026-12-01T10:00:00Z',
  },
  {
    id: 'book-draft',
    slug: 'unpublished-guide',
    name: 'Draft Architecture Guide',
    category: 'books',
    subCategory: 'Technology',
    developerOrAuthor: 'Elena Vance',
    publisherInfo: 'HEAVEN Press',
    shortDescription: 'Internal draft book.',
    about: 'Draft content not yet published.',
    whatsNew: 'Draft',
    features: [],
    requirements: ['PDF Reader'],
    formats: ['PDF'],
    platforms: ['All'],
    version: '0.9.0',
    versionHistory: [],
    downloadSize: '12 MB',
    fileName: 'draft.pdf',
    downloadAvailable: false,
    uploadStatus: 'missing_binary',
    priceCents: 0,
    artworkUrl: '',
    artworkVariant: 'typography',
    screenshots: [],
    keywords: ['draft'],
    featured: false,
    popular: false,
    collectionIds: [],
    status: 'draft',
    createdAt: '2026-12-02T10:00:00Z',
    updatedAt: '2026-12-02T10:00:00Z',
  },
];

test('navigation visibility rules strictly follow primary vs secondary routes', () => {
  assert.equal(shouldShowBottomNav('/', false, false), true);
  assert.equal(shouldShowBottomNav('/apps', false, false), true);
  assert.equal(shouldShowBottomNav('/games', false, false), true);
  assert.equal(shouldShowBottomNav('/books', false, false), true);
  assert.equal(shouldShowBottomNav('/assets', false, false), true);
  assert.equal(shouldShowBottomNav('/search', false, false), true);

  // Hidden states
  assert.equal(shouldShowBottomNav('/search', true, false), false);
  assert.equal(shouldShowBottomNav('/apps', false, true), false);
  assert.equal(shouldShowBottomNav('/search/results', false, false), false);
  assert.equal(shouldShowBottomNav('/apps/cadence-notes', false, false), false);
  assert.equal(shouldShowBottomNav('/account', false, false), false);
  assert.equal(shouldShowBottomNav('/settings', false, false), false);
  assert.equal(shouldShowBottomNav('/auth/verify', false, false), false);
  assert.equal(shouldShowBottomNav('/security', false, false), false);

  assert.equal(shouldShowGlobalHeader('/apps'), true);
  assert.equal(shouldShowGlobalHeader('/'), true);
  assert.equal(shouldShowGlobalHeader('/search'), false);
  assert.equal(getActiveNavTab('/games'), 'games');
  assert.equal(getActiveNavTab('/'), 'apps');
});

test('centralized search searches across all categories, ignores drafts, and filters/sorts', () => {
  const all = searchProducts(sampleProducts, '', {
    category: 'all',
    sortBy: 'name',
    pricing: 'all',
    format: 'all',
  });
  assert.equal(all.length, 2);
  assert.equal(all[0].name, 'Cadence Notes');

  const formatMatches = searchProducts(sampleProducts, 'GLB', {
    category: 'all',
    sortBy: 'relevance',
    pricing: 'all',
    format: 'all',
  });
  assert.equal(formatMatches.length, 1);
  assert.equal(formatMatches[0].id, 'asset-1');

  const paidOnly = searchProducts(sampleProducts, '', {
    category: 'all',
    sortBy: 'newest',
    pricing: 'paid',
    format: 'all',
  });
  assert.equal(paidOnly.length, 1);
  assert.equal(paidOnly[0].id, 'asset-1');

  assert.equal(getLiveSuggestions(sampleProducts, 'cade').length, 1);
  assert.deepEqual(normalizeSearchHistory(['GLB', 'Notes'], 'glb'), ['glb', 'Notes']);

  assert.deepEqual(getAvailableSubCategories(sampleProducts, 'all'), ['3D Models', 'Productivity']);
  assert.deepEqual(getAvailableSubCategories(sampleProducts, 'assets'), ['3D Models']);

  const subCatFiltered = searchProducts(sampleProducts, '', {
    category: 'all',
    subCategory: 'Productivity',
    sortBy: 'relevance',
    pricing: 'all',
    format: 'all',
  });
  assert.equal(subCatFiltered.length, 1);
  assert.equal(subCatFiltered[0].id, 'app-1');

  const singularAssetQuery = searchProducts(sampleProducts, 'asset', {
    category: 'all',
    sortBy: 'relevance',
    pricing: 'all',
    format: 'all',
  });
  assert.equal(singularAssetQuery.length, 1);
  assert.equal(singularAssetQuery[0].id, 'asset-1');
});

test('8-digit OTP generation, hashing, expiration, and attempt limits', async () => {
  const code = generateEightDigitOtp();
  assert.match(code, /^\d{8}$/);

  const now = 1_000_000;
  const { record, plainCode } = await createOtpRecord('user@heaven.cloud', 'signup', now);
  assert.match(plainCode, /^\d{8}$/);
  assert.notEqual(record.codeHash, plainCode);

  const wrong = await verifyOtpAttempt(record, '00000000', now + 1000);
  if (plainCode !== '00000000') {
    assert.equal(wrong.valid, false);
    assert.equal(wrong.reason, 'invalid');
    assert.equal(wrong.updatedRecord.attempts, 1);
  }

  const expired = await verifyOtpAttempt(record, plainCode, now + 6 * 60 * 1000);
  assert.equal(expired.valid, false);
  assert.equal(expired.reason, 'expired');

  const ok = await verifyOtpAttempt(record, plainCode, now + 2000);
  assert.equal(ok.valid, true);
  assert.equal(ok.updatedRecord.used, true);

  const replay = await verifyOtpAttempt(ok.updatedRecord, plainCode, now + 3000);
  assert.equal(replay.valid, false);
  assert.equal(replay.reason, 'used');

  assert.equal(validateEmailFormat('valid@heaven.cloud'), true);
  assert.equal(validateEmailFormat('bad-email'), false);
  assert.equal(validatePasswordStrength('Heaven2026').valid, true);
  assert.equal(validatePasswordStrength('short').valid, false);
});

test('catalog version comparison, action state machine, and publish validation', () => {
  assert.equal(compareSemver('2.2.0', '2.1.0') > 0, true);
  assert.equal(compareSemver('1.0.0', '1.0.0'), 0);

  const app = sampleProducts[0];
  const asset = sampleProducts[1];

  assert.equal(getProductActionState(app, [], [], false), 'GET');
  assert.equal(getProductActionState(asset, [], [], false), 'PURCHASE');
  assert.equal(
    getProductActionState(
      app,
      [
        {
          id: 'd1',
          productId: 'app-1',
          productName: 'Cadence Notes',
          category: 'apps',
          version: '2.0.0',
          fileSize: '40 MB',
          fileName: 'cadence-notes-2.0.0.apk',
          userId: 'u1',
          status: 'ready',
          downloadedAt: '2026-10-10T00:00:00Z',
        },
      ],
      [],
      false
    ),
    'UPDATE'
  );
  assert.equal(formatPrice(0), 'Free');
  assert.equal(formatPrice(1800), '$18.00');
  assert.equal(validatePublishReadiness(app).ready, true);
  assert.equal(validatePublishReadiness({ name: '' }).ready, false);

  assert.deepEqual(chunkIntoTriples([1, 2, 3, 4, 5, 6, 7]), [
    [1, 2, 3],
    [4, 5, 6],
    [7],
  ]);
  assert.deepEqual(chunkIntoTriples([]), []);
});

import {
  computeProductRankScore,
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
} from './catalogFilters';

test('category filters match real rankings, featured flags, release dates, and return empty for unmatched genres', () => {
  const testCatalog: Product[] = [
    ...sampleProducts,
    {
      ...sampleProducts[0],
      id: 'app-2',
      slug: 'gridline-tools',
      name: 'Gridline Tools',
      category: 'apps',
      subCategory: 'Design Tools',
      featured: false,
      popular: false,
      priceCents: 500,
      versionHistory: [
        {
          version: '3.0.0',
          releaseDate: '2026-12-09',
          releaseNotes: 'Newest release',
          fileSize: '12 MB',
          fileName: 'gridline.zip',
        },
      ],
      updatedAt: '2026-12-09T10:00:00Z',
    },
    {
      ...sampleProducts[0],
      id: 'book-1',
      slug: 'systems-book',
      name: 'Systems Book',
      category: 'books',
      subCategory: 'Technology',
      featured: true,
      popular: true,
      updatedAt: '2026-11-30T10:00:00Z',
    },
  ];

  // With no backend config or products, zero hardcoded categories are returned
  assert.deepEqual(getCategoryFilterOptions('apps', [], []), []);

  // App options include backend-configured filters plus dynamic product subcategories without duplicating Tools vs Design Tools
  const appOptions = getCategoryFilterOptions('apps', testCatalog, [
    'For You',
    'Top Charts',
    'Tools',
    'AI Workflows',
  ]);
  assert.equal(appOptions.includes('Productivity'), true);
  assert.equal(appOptions.includes('Tools'), true);
  assert.equal(appOptions.includes('Design Tools'), false);
  assert.equal(appOptions.includes('AI Workflows'), true);
  assert.equal(appOptions.includes('Finance'), false);

  // Latest sorts by newest releaseDate descending
  const latestApps = filterAndSortCategoryProducts(testCatalog, 'apps', 'Latest');
  assert.equal(latestApps[0].id, 'app-2');

  // Featured filters strictly to featured === true
  const featuredApps = filterAndSortCategoryProducts(testCatalog, 'apps', 'Featured');
  assert.deepEqual(
    featuredApps.map((p) => p.id),
    ['app-1']
  );

  // Top Charts ranks using real downloads + popular/featured score
  const topApps = filterAndSortCategoryProducts(testCatalog, 'apps', 'Top Charts', [
    {
      id: 'dl-top',
      productId: 'app-2',
      productName: 'Gridline Tools',
      category: 'apps',
      version: '3.0.0',
      fileSize: '12 MB',
      fileName: 'gridline.zip',
      userId: 'u1',
      status: 'ready',
      downloadedAt: '2026-12-10T00:00:00Z',
    },
    {
      id: 'dl-top-2',
      productId: 'app-2',
      productName: 'Gridline Tools',
      category: 'apps',
      version: '3.0.0',
      fileSize: '12 MB',
      fileName: 'gridline.zip',
      userId: 'u1',
      status: 'ready',
      downloadedAt: '2026-12-10T01:00:00Z',
    },
    {
      id: 'dl-top-3',
      productId: 'app-2',
      productName: 'Gridline Tools',
      category: 'apps',
      version: '3.0.0',
      fileSize: '12 MB',
      fileName: 'gridline.zip',
      userId: 'u1',
      status: 'ready',
      downloadedAt: '2026-12-10T02:00:00Z',
    },
    {
      id: 'dl-top-4',
      productId: 'app-2',
      productName: 'Gridline Tools',
      category: 'apps',
      version: '3.0.0',
      fileSize: '12 MB',
      fileName: 'gridline.zip',
      userId: 'u1',
      status: 'ready',
      downloadedAt: '2026-12-10T03:00:00Z',
    },
    {
      id: 'dl-top-5',
      productId: 'app-2',
      productName: 'Gridline Tools',
      category: 'apps',
      version: '3.0.0',
      fileSize: '12 MB',
      fileName: 'gridline.zip',
      userId: 'u1',
      status: 'ready',
      downloadedAt: '2026-12-10T04:00:00Z',
    },
  ]);
  assert.equal(
    computeProductRankScore(testCatalog[3]) < computeProductRankScore(testCatalog[0]),
    true
  );
  assert.equal(topApps[0].id, 'app-2');

  // Empty category returns [] with no fake results
  assert.deepEqual(filterAndSortCategoryProducts(testCatalog, 'apps', 'Finance'), []);
  assert.deepEqual(filterAndSortCategoryProducts(testCatalog, 'books', 'Fiction'), []);
  assert.equal(filterAndSortCategoryProducts(testCatalog, 'books', 'Popular').length, 1);
  assert.equal(filterAndSortCategoryProducts(testCatalog, 'apps', 'Tools')[0].id, 'app-2');
});

test('product format rules support Android, Windows, macOS, 2D, 3D, and Ebook formats, catch disguised AAB-in-APK, and mark missing binaries UNAVAILABLE', () => {
  const appFormats = getAllowedFormatsForProduct('apps');
  for (const fmt of ['APK', 'AAB', 'XAPK', 'APKS', 'APKM', 'OBB', 'EXE', 'MSI', 'MSIX', 'APPX', 'APP', 'DMG', 'PKG', 'ZIP']) {
    assert.equal(appFormats.includes(fmt), true, `Missing app format ${fmt}`);
  }
  assert.equal(getAllowedFormatsForProduct('games').includes('EXE'), true);
  assert.equal(getAllowedFormatsForProduct('games').includes('AAB'), true);

  const bookFormats = getAllowedFormatsForProduct('books');
  for (const fmt of ['EPUB', 'MOBI', 'AZW', 'AZW3', 'PDF', 'KFX', 'FB2', 'DJVU', 'CBR', 'CBZ', 'TXT', 'RTF', 'LIT', 'IBA']) {
    assert.equal(bookFormats.includes(fmt), true, `Missing ebook format ${fmt}`);
  }

  const models3d = getAllowedFormatsForProduct('assets', '3D Models');
  for (const fmt of ['GLTF', 'GLB', 'FBX', 'OBJ', 'MTL', 'USD', 'USDZ', 'DAE', 'VRM', 'STL', '3MF', 'STEP', 'STP', 'IGES', 'IGS', 'PLY', 'BLEND', 'MA', 'MB', 'MAX', 'C4D', 'ZTL', 'ZPR', 'SKP']) {
    assert.equal(models3d.includes(fmt), true, `Missing 3D format ${fmt}`);
  }

  const assets2d = getAllowedFormatsForProduct('assets', '2D UI & Icons');
  for (const fmt of ['SVG', 'DXF', 'DWG', 'AI', 'EPS', 'PDF', 'PSD', 'PSB', 'PNG', 'JPG', 'JPEG', 'WEBP', 'GIF', 'TIFF', 'BMP', 'JSON', 'ATLAS', 'FLA', 'SWF', 'MOC3']) {
    assert.equal(assets2d.includes(fmt), true, `Missing 2D format ${fmt}`);
  }

  // .aab with valid ZIP signature is accepted cleanly
  const validAab = validatePackageFileHeader(
    'apps',
    'release.aab',
    new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('BundleConfig.pb')])
  );
  assert.equal(validAab.valid, true);
  assert.equal(validAab.format, 'AAB');

  // Disguised .aab renamed to .apk is still caught
  const bundleInApk = validatePackageFileHeader(
    'apps',
    'bundle.apk',
    new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('BundleConfig.pb')])
  );
  assert.equal(bundleInApk.valid, false);

  const spoofedApk = validatePackageFileHeader(
    'apps',
    'fake.apk',
    new TextEncoder().encode('not-a-zip')
  );
  assert.equal(spoofedApk.valid, false);

  const validApk = validatePackageFileHeader(
    'apps',
    'app-release.apk',
    new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('AndroidManifest.xml')])
  );
  assert.equal(validApk.valid, true);

  const validPdf = validatePackageFileHeader(
    'books',
    'manual.pdf',
    new TextEncoder().encode('%PDF-1.7\n')
  );
  assert.equal(validPdf.valid, true);

  const validBlend = validatePackageFileHeader(
    'assets',
    'scene.blend',
    new TextEncoder().encode('BLENDER-v306')
  );
  assert.equal(validBlend.valid, true);

  const unavailableProduct: Product = {
    ...sampleProducts[0],
    downloadAvailable: false,
    uploadStatus: 'missing_binary',
  };
  assert.equal(getProductActionState(unavailableProduct, [], [], false), 'UNAVAILABLE');
});

test('unified email templates enforce automatic light/dark monochrome theme, exact square 8-box OTP display, HEAVEN masthead, and legal/support links', () => {
  const allowedHexes = new Set(
    Object.values(EMAIL_DESIGN_TOKENS).map((hex) => hex.toUpperCase())
  );
  assert.equal(HEAVEN_EMAIL_TEMPLATES.length, 16);

  const dynamicEightDigitCode = generateEightDigitOtp();
  assert.match(dynamicEightDigitCode, /^\d{8}$/);

  for (const tpl of HEAVEN_EMAIL_TEMPLATES) {
    const raw = tpl.buildRawHtml();
    assert.equal(/<img\b/i.test(raw), false, `${tpl.id} must not contain any <img> tags`);
    assert.equal(raw.includes('gradient'), false, `${tpl.id} must not include gradients`);
    assert.equal(raw.includes('heaven-wordmark'), true, `${tpl.id} must render large HEAVEN wordmark`);
    assert.equal(raw.includes('prefers-color-scheme: dark'), true, `${tpl.id} must support automatic dark mode`);
    assert.equal(raw.includes('color-scheme" content="light dark"'), true, `${tpl.id} must declare light/dark color-scheme meta`);
    assert.equal(raw.includes('/terms-service'), true, `${tpl.id} must link to Terms of Service`);
    assert.equal(raw.includes('/privacy-policy'), true, `${tpl.id} must link to Privacy Policy`);
    assert.equal(raw.includes('heaven-legal-link'), true, `${tpl.id} must render plain text legal links`);
    assert.equal(raw.includes('heaven-legal-btn'), false, `${tpl.id} must not render capsule legal buttons`);
    assert.equal(raw.includes('/support'), true, `${tpl.id} must link to Support`);

    // Verify all hex colors strictly belong to the approved light/dark monochrome palette
    const hexMatches = raw.match(/#[0-9a-fA-F]{3,8}\b/g) ?? [];
    for (const hex of hexMatches) {
      assert.equal(
        allowedHexes.has(hex.toUpperCase()),
        true,
        `${tpl.id} contains disallowed color ${hex}`
      );
    }

    if (tpl.supportsOtp) {
      assert.equal(raw.includes('{{ .Token }}'), true, `${tpl.id} must use dynamic {{ .Token }}`);
      assert.equal(raw.includes('{{ slice .Token 0 1 }}'), true, `${tpl.id} must split OTP digits into boxes`);
      assert.equal(raw.includes('width="56" height="56"'), true, `${tpl.id} must render larger equal square OTP boxes`);
      assert.equal(raw.includes('expires in 5 minutes'), true, `${tpl.id} must match real 5-minute backend expiry`);

      const lightPreview = renderEmailTemplateForPreview(tpl.id, {
        otp: dynamicEightDigitCode,
        confirmationUrl: 'https://heaven.cloud/auth/confirm?token=test',
        email: 'user@heaven.cloud',
        newEmail: 'next@heaven.cloud',
        oldEmail: 'user@heaven.cloud',
        phone: '+15550148820',
        oldPhone: '+15550102290',
        factorType: 'TOTP',
        provider: 'Email',
        previewTheme: 'light',
      });
      const boxDigits = [...lightPreview.html.matchAll(/class="heaven-digit-box"[^>]*>(\d)<\/td>/g)].map(
        (m) => m[1]
      );
      assert.equal(
        boxDigits.join(''),
        dynamicEightDigitCode,
        `${tpl.id} preview must render all 8 OTP digits in individual square boxes`
      );

      const darkPreview = renderEmailTemplateForPreview(tpl.id, {
        otp: dynamicEightDigitCode,
        confirmationUrl: 'https://heaven.cloud/auth/confirm?token=test',
        email: 'user@heaven.cloud',
        newEmail: 'next@heaven.cloud',
        oldEmail: 'user@heaven.cloud',
        phone: '+15550148820',
        oldPhone: '+15550102290',
        factorType: 'TOTP',
        provider: 'Email',
        previewTheme: 'dark',
      });
      assert.equal(darkPreview.html.includes('#141414'), true, `${tpl.id} dark preview must apply dark container color`);
    }
  }
});
import {
  ADMIN_NAV_ITEMS,
  getAdminPageTitle,
  isAdminNavActive,
} from '../pages/admin/adminNav';

test('admin panel navigation defines all 12 routes under /security and isolates marketplace chrome', () => {
  assert.equal(ADMIN_NAV_ITEMS.length, 12);

  const expectedPaths = [
    '/security/dashboard',
    '/security/products',
    '/security/categories',
    '/security/collections',
    '/security/files',
    '/security/versions',
    '/security/users',
    '/security/orders',
    '/security/analytics',
    '/security/reports',
    '/security/security',
    '/security/settings',
  ];

  const actualPaths = ADMIN_NAV_ITEMS.map((item) => item.path);
  for (const path of expectedPaths) {
    assert.equal(actualPaths.includes(path), true, `Missing admin route ${path}`);
    assert.equal(shouldShowBottomNav(path, false, false), false, `BottomNav must be hidden on ${path}`);
    assert.equal(shouldShowGlobalHeader(path), false, `GlobalHeader must be hidden on ${path}`);
  }

  assert.equal(shouldShowBottomNav('/security/products/new', false, false), false);
  assert.equal(shouldShowBottomNav('/security/products/demo-id/edit', false, false), false);

  const productsNav = ADMIN_NAV_ITEMS.find((i) => i.id === 'products')!;
  assert.equal(isAdminNavActive(productsNav, '/security/products/new'), true);
  assert.equal(isAdminNavActive(productsNav, '/security/products/demo-id/edit'), true);
  assert.equal(getAdminPageTitle('/security/products/new'), 'New Product');
  assert.equal(getAdminPageTitle('/security/products/demo-id/edit'), 'Edit Product');
  assert.equal(getAdminPageTitle('/security/settings'), 'Settings');
});

import fs from 'node:fs';
import path from 'node:path';
import {
  INDEXABLE_PUBLIC_PATHS,
  resolveRouteSeo,
  SITE_SEO_CONFIG,
} from '../config/siteSeo';

test('SEO metadata resolver provides unique metadata for public/trust routes, isolates /security, and enforces clean robots/sitemap index', () => {
  assert.equal(SITE_SEO_CONFIG.websiteName, 'Cloud Store');
  assert.equal(SITE_SEO_CONFIG.alternateWebsiteName, 'Cloud Store by HEAVEN');
  assert.equal(SITE_SEO_CONFIG.brandName, 'HEAVEN');
  assert.equal(SITE_SEO_CONFIG.siteBaseUrl, 'https://heavencloudstore.web.app');

  const seenTitles = new Set<string>();
  const seenDescriptions = new Set<string>();

  for (const routePath of INDEXABLE_PUBLIC_PATHS) {
    const seo = resolveRouteSeo(routePath, { origin: 'https://heavencloudstore.web.app' });
    assert.equal(seo.robots, 'index, follow', `${routePath} must be indexable`);
    assert.equal(
      Boolean(seo.canonicalUrl),
      true,
      `${routePath} must include canonicalUrl on production origin`
    );
    assert.equal(
      seenTitles.has(seo.title),
      false,
      `Duplicate SEO title detected on ${routePath}: ${seo.title}`
    );
    assert.equal(
      seenDescriptions.has(seo.description),
      false,
      `Duplicate SEO description detected on ${routePath}`
    );
    seenTitles.add(seo.title);
    seenDescriptions.add(seo.description);
    assert.ok(seo.schemaOrg, `${routePath} should include Schema.org structured data`);
    const schemaJson = JSON.stringify(seo.schemaOrg);
    assert.equal(schemaJson.includes('SearchAction'), false, `${routePath} must not emit SearchAction`);
    assert.equal(schemaJson.includes('FAQPage'), false, `${routePath} must not emit FAQPage`);
  }

  // Published product metadata & Schema.org @graph (canonical /{category}/id=[12-char PID])
  const appPath = getProductPath(sampleProducts[0]);
  assert.match(appPath, /^\/apps\/id=[A-Z0-9]{12}$/);
  assert.equal(isValidProductPid(getProductPid(sampleProducts[0])), true);
  assert.equal(parseProductRoute(appPath)?.isCanonicalShape, true);
  assert.equal(parseProductRoute('/apps/cadence-notes')?.isLegacy, true);
  const publishedSeo = resolveRouteSeo(appPath, {
    product: sampleProducts[0],
    origin: 'https://heavencloudstore.web.app',
  });
  assert.equal(publishedSeo.robots, 'index, follow');
  assert.equal(publishedSeo.ogType, 'product');
  assert.equal(publishedSeo.canonicalUrl, `https://heavencloudstore.web.app${appPath}`);
  assert.equal(publishedSeo.title, 'Cadence Notes - Free Download for Android | Cloud Store');
  const appGraph = (publishedSeo.schemaOrg?.['@graph'] ?? []) as Array<Record<string, unknown>>;
  assert.equal(appGraph[0]?.['@type'], 'MobileApplication');

  const assetPath = getProductPath(sampleProducts[1]);
  assert.match(assetPath, /^\/assets\/id=[A-Z0-9]{12}$/);
  const assetSeo = resolveRouteSeo(assetPath, {
    product: sampleProducts[1],
    origin: 'https://heavencloudstore.web.app',
  });
  assert.equal(assetSeo.canonicalUrl, `https://heavencloudstore.web.app${assetPath}`);
  const assetGraph = (assetSeo.schemaOrg?.['@graph'] ?? []) as Array<Record<string, unknown>>;
  assert.equal(assetGraph[0]?.['@type'], 'Product');

  assert.match(
    getProductPath({ id: 'g-1', category: 'games', slug: 'drift', name: 'Drift', productCode: 'AB12CD34EF56' }),
    /^\/games\/id=AB12CD34EF56$/
  );
  assert.match(
    getProductPath({ id: 'b-1', category: 'books', slug: 'guide', name: 'Guide', productCode: 'ZX98CV76BN54' }),
    /^\/books\/id=ZX98CV76BN54$/
  );

  // Preview deployments must NOT be indexed
  const previewSeo = resolveRouteSeo('/apps', { origin: 'https://cloud-store-git-branch.vercel.app' });
  assert.equal(previewSeo.robots, 'noindex, nofollow');

  // Draft and unknown products must NOT be indexed or leak Schema.org data
  const draftSeo = resolveRouteSeo('/books/unpublished-guide', {
    product: sampleProducts[2],
    origin: 'https://heavencloudstore.web.app',
  });
  assert.equal(draftSeo.robots, 'noindex, nofollow');
  assert.equal(draftSeo.canonicalUrl, '');
  assert.equal(draftSeo.schemaOrg, null);

  // Admin (/security), legacy /admin, auth, and private routes must strictly disallow indexing
  const privateRoutes = [
    '/security',
    '/security/dashboard',
    '/security/products',
    '/admin',
    '/admin/dashboard',
    '/auth',
    '/auth/verify',
    '/auth/getting-started',
    '/auth/security',
    '/account',
    '/settings',
    '/downloads',
    '/purchases',
    '/wishlist',
  ];
  for (const route of privateRoutes) {
    const seo = resolveRouteSeo(route, { origin: 'https://heavencloudstore.web.app' });
    assert.equal(seo.robots, 'noindex, nofollow', `${route} must emit noindex, nofollow`);
    assert.equal(seo.canonicalUrl, '', `${route} must omit canonical URL`);
    assert.equal(seo.schemaOrg, null, `${route} must not emit JSON-LD`);
  }

  const secSeo = resolveRouteSeo('/security/dashboard', { origin: 'https://heavencloudstore.web.app' });
  assert.equal(secSeo.isAdmin, true);
  assert.equal(secSeo.noSocialTags, true);

  // Legal, trust, support, and FAQ pages hide marketplace header/bottom bar
  for (const legalPath of [
    '/about',
    '/contact',
    '/refunds',
    '/licensing',
    '/copyright-takedown',
    '/privacy-policy',
    '/terms-service',
    '/support',
    '/faq',
  ]) {
    assert.equal(shouldShowBottomNav(legalPath, false, false), false);
    assert.equal(shouldShowGlobalHeader(legalPath), false);
  }

  // Verify robots.txt does NOT expose /security or /admin and allows search bots
  const robotsTxt = fs.readFileSync(path.resolve(process.cwd(), 'public/robots.txt'), 'utf8');
  assert.equal(robotsTxt.includes('/security'), false);
  assert.equal(robotsTxt.includes('/admin'), false);
  assert.equal(robotsTxt.includes('Googlebot'), true);
  assert.equal(robotsTxt.includes('Bingbot'), true);
  assert.equal(robotsTxt.includes('OAI-SearchBot'), true);
  assert.equal(robotsTxt.includes('PerplexityBot'), true);
  assert.equal(robotsTxt.includes('Disallow: /_static'), false);
  assert.equal(robotsTxt.includes('Disallow: /auth'), false);
  assert.equal(robotsTxt.includes('Disallow: /account'), false);
  assert.equal(robotsTxt.includes('Sitemap: https://heavencloudstore.web.app/sitemap.xml'), true);

  // Verify sitemap.xml is a type-split sitemap index with real XML child files and zero private routes
  const sitemapXml = fs.readFileSync(path.resolve(process.cwd(), 'public/sitemap.xml'), 'utf8');
  assert.equal(sitemapXml.includes('<sitemapindex'), true);
  for (const t of ['pages', 'apps', 'games', 'books', 'assets', 'categories']) {
    assert.equal(
      sitemapXml.includes(`<loc>https://heavencloudstore.web.app/sitemaps/${t}.xml</loc>`),
      true,
      `sitemap index missing ${t}.xml`
    );
    const childXml = fs.readFileSync(
      path.resolve(process.cwd(), `public/sitemaps/${t}.xml`),
      'utf8'
    );
    assert.equal(childXml.startsWith('<?xml version="1.0" encoding="UTF-8"?>'), true);
    assert.equal(childXml.includes('<urlset'), true);
    assert.equal(childXml.includes('/security'), false);
    assert.equal(childXml.includes('/admin'), false);
    assert.equal(childXml.includes('/auth'), false);
    assert.equal(childXml.includes('/product/'), false);
  }
  assert.equal(sitemapXml.includes('/security'), false);
  assert.equal(sitemapXml.includes('/admin'), false);
  assert.equal(sitemapXml.includes('/auth'), false);
});

test('smart in-app back navigation handles direct entries, fallbacks, preferTarget, and auth loops cleanly', () => {
  // 1. Direct entry on deep routes never calls external window.history.back
  assert.equal(parseProductRoute('/product/app-1'), null);
  const directProduct = createInitialHistory('/apps/id=AB12CD34EF56');
  assert.deepEqual(
    resolveBackAction(directProduct, '/apps/id=AB12CD34EF56', { productCategory: 'apps' }),
    { type: 'navigate', target: '/apps', replace: true }
  );

  const directSettings = createInitialHistory('/settings');
  assert.deepEqual(resolveBackAction(directSettings, '/settings'), {
    type: 'navigate',
    target: '/account',
    replace: true,
  });

  const directLegal = createInitialHistory('/privacy-policy');
  assert.deepEqual(resolveBackAction(directLegal, '/privacy-policy'), {
    type: 'navigate',
    target: '/',
    replace: true,
  });

  // 2. Normal in-app navigation uses history-back to exact previous page
  let hist = createInitialHistory('/games');
  hist = pushHistoryEntry(hist, '/games/id=ZX98CV76BN54').state;
  assert.deepEqual(
    resolveBackAction(hist, '/games/id=ZX98CV76BN54', { productCategory: 'games' }),
    { type: 'history-back', target: '/games', replace: false }
  );

  // 3. preferTarget uses history-back when parent matches, otherwise replace-navigates without looping
  let searchHist = createInitialHistory('/search');
  searchHist = pushHistoryEntry(searchHist, '/search/results').state;
  assert.deepEqual(
    resolveBackAction(searchHist, '/search/results', { preferTarget: '/search' }),
    { type: 'history-back', target: '/search', replace: false }
  );
  assert.deepEqual(
    resolveBackAction(createInitialHistory('/search/results'), '/search/results', {
      preferTarget: '/search',
    }),
    { type: 'navigate', target: '/search', replace: true }
  );

  // 4. Leaving /account after signing in skips /auth instead of bouncing back into OTP flow
  let authFlow = createInitialHistory('/');
  authFlow = pushHistoryEntry(authFlow, '/account').state;
  authFlow = pushHistoryEntry(authFlow, '/auth').state;
  authFlow = pushHistoryEntry(authFlow, '/auth/verify').state;
  authFlow = replaceHistoryEntry(authFlow, '/account');
  assert.deepEqual(resolveBackAction(authFlow, '/account'), {
    type: 'navigate',
    target: '/',
    replace: true,
  });

  // 5. Legacy route redirects and safe internal return-path sanitization
  assert.equal(resolveLegacyRedirect('/'), null);
  assert.equal(resolveLegacyRedirect('/auth/login'), '/auth');
  assert.equal(resolveLegacyRedirect('/auth/signup'), '/auth');
  assert.equal(resolveLegacyRedirect('/auth/forgot-password'), '/auth');
  assert.equal(resolveLegacyRedirect('/auth/reset-password'), '/auth');
  assert.equal(resolveLegacyRedirect('/terms-of-service'), '/terms-service');
  assert.equal(resolveLegacyRedirect('/contact'), null);
  assert.equal(resolveLegacyRedirect('/dmca'), '/copyright-takedown');
  assert.equal(resolveLegacyRedirect('/refund-policy'), '/refunds');
  assert.equal(resolveLegacyRedirect('/license'), '/licensing');
  assert.equal(resolveLegacyRedirect('/about-us'), '/about');
  assert.equal(resolveLegacyRedirect('/apps/filter/gaming'), '/apps/category/gaming');
  assert.equal(resolveLegacyRedirect('/faq'), null);

  assert.equal(sanitizeInternalPath('/apps/cadence-notes'), '/apps/cadence-notes');
  assert.equal(sanitizeInternalPath('/'), '/');
  assert.equal(sanitizeInternalPath('https://evil.example'), '/');
  assert.equal(sanitizeInternalPath('//evil.example'), '/');
  assert.equal(sanitizeInternalPath('/auth/verify'), '/');

  // 6. Pop synchronization restores exact stack index
  const popped = syncPopHistoryEntry(searchHist, '/search', 0);
  assert.equal(popped.index, 0);
  assert.equal(getDefaultBackFallback('/security/products/123/edit'), '/security/products');
});

test('supported platforms strictly normalize to Android, Windows, and macOS', () => {
  assert.deepEqual([...SUPPORTED_PLATFORMS], ['Android', 'Windows', 'macOS']);

  assert.deepEqual(
    normalizeSupportedPlatforms(['Android', 'iOS', 'Windows 11', 'macOS', 'Linux', 'Web']),
    ['Android', 'Windows', 'macOS']
  );

  assert.deepEqual(normalizeSupportedPlatforms(['iOS', 'Linux']), []);
  assert.deepEqual(normalizeSupportedPlatforms(['Cross-platform']), ['Android', 'Windows', 'macOS']);
  assert.deepEqual(normalizeSupportedPlatforms(['All devices']), ['Android', 'Windows', 'macOS']);
  assert.deepEqual(normalizeSupportedPlatforms(['apple', 'win', 'android', 'mac']), [
    'Android',
    'Windows',
    'macOS',
  ]);
});

test('root serves directly while preserving explicit deep links and legacy redirects', () => {
  assert.equal(isRestorableActiveRoute('/'), true);
  assert.equal(isRestorableActiveRoute('/games'), true);
  assert.equal(isRestorableActiveRoute('/apps'), true);
  assert.equal(isRestorableActiveRoute('/books'), true);
  assert.equal(isRestorableActiveRoute('/assets'), true);
  assert.equal(isRestorableActiveRoute('/about'), true);
  assert.equal(isRestorableActiveRoute('/contact'), true);
  assert.equal(isRestorableActiveRoute('/refunds'), true);
  assert.equal(isRestorableActiveRoute('/licensing'), true);
  assert.equal(isRestorableActiveRoute('/copyright-takedown'), true);
  assert.equal(isRestorableActiveRoute('/developers/heaven'), true);
  assert.equal(isRestorableActiveRoute('/authors/elena-vance'), true);
  assert.equal(isRestorableActiveRoute('/search'), true);
  assert.equal(isRestorableActiveRoute('/apps/cadence-notes'), true);
  assert.equal(isRestorableActiveRoute('/account'), true);
  assert.equal(isRestorableActiveRoute('/auth'), false);
  assert.equal(isRestorableActiveRoute('/auth/verify'), false);
  assert.equal(isRestorableActiveRoute('/auth/getting-started'), false);
  assert.equal(isRestorableActiveRoute('/security/dashboard'), false);
  assert.equal(isRestorableActiveRoute('/unknown-route'), false);

  assert.equal(resolveInitialActivePath('/', null), '/');
  assert.equal(resolveInitialActivePath('/', '/games'), '/');
  assert.equal(resolveInitialActivePath('/apps', '/games'), '/apps');
  assert.equal(resolveInitialActivePath('/books/my-book', '/games'), '/books/my-book');
  assert.equal(resolveInitialActivePath('/auth/login', null), '/auth');
});

test('multi-word search queries like Adventure Survival return relevant apps, games, books, and assets automatically', () => {
  const mixedCatalog: Product[] = [
    {
      ...sampleProducts[0],
      id: 'game-surv',
      slug: 'alpine-survival',
      name: 'Alpine Drift',
      category: 'games',
      subCategory: 'Adventure',
      shortDescription: 'Open-world wilderness survival expedition.',
      keywords: ['survival', 'expedition'],
      formats: ['APK'],
    },
    {
      ...sampleProducts[0],
      id: 'app-surv',
      slug: 'trail-compass',
      name: 'Trail Survival Compass',
      category: 'apps',
      subCategory: 'Navigation',
      shortDescription: 'Offline adventure map and route planner.',
      keywords: ['adventure', 'outdoor'],
      formats: ['APK'],
    },
    {
      ...sampleProducts[0],
      id: 'book-surv',
      slug: 'wild-handbook',
      name: 'Wilderness Field Handbook',
      category: 'books',
      subCategory: 'Guides',
      shortDescription: 'Complete backcountry survival and adventure guide.',
      keywords: ['survival'],
      formats: ['PDF'],
    },
    {
      ...sampleProducts[1],
      id: 'asset-surv',
      slug: 'forest-kit',
      name: 'Forest Survival Kit',
      category: 'assets',
      subCategory: '3D Models',
      shortDescription: 'Modular camp props.',
      keywords: ['camp'],
      formats: ['GLB'],
    },
  ];

  const matches = searchProducts(mixedCatalog, 'Adventure Survival', {
    category: 'all',
    sortBy: 'relevance',
    pricing: 'all',
    format: 'all',
  });

  assert.equal(matches.length, 4);
  assert.deepEqual(
    new Set(matches.map((m) => m.category)),
    new Set(['games', 'apps', 'books', 'assets'])
  );
  // Asset matching only one token ('survival') should rank after full two-token matches
  assert.equal(matches[3].id, 'asset-surv');
});

test('dynamic search filters automatically adapt to apps, games, books, assets and support rating, network, platform, and pricing filtering', () => {
  const catalog: Product[] = [
    {
      ...sampleProducts[0],
      id: 'g1',
      name: 'Shadow Peaks',
      category: 'games',
      subCategory: 'Adventure',
      platforms: ['Android', 'Windows'],
      features: ['Offline campaign'],
      keywords: ['adventure', 'offline'],
      priceCents: 0,
      formats: ['APK'],
    },
    {
      ...sampleProducts[0],
      id: 'g2',
      name: 'Dead Signal',
      category: 'games',
      subCategory: 'Horror',
      shortDescription: 'Online multiplayer horror survival.',
      about: 'Requires an active internet connection for co-op sessions.',
      platforms: ['Windows', 'macOS'],
      features: ['Online multiplayer co-op'],
      keywords: ['horror', 'multiplayer', 'online'],
      priceCents: 999,
      formats: ['ZIP'],
    },
    {
      ...sampleProducts[0],
      id: 'b1',
      name: 'Field Notes',
      category: 'books',
      subCategory: 'Guides',
      platforms: [],
      features: ['Illustrated chapters'],
      keywords: ['handbook'],
      priceCents: 0,
      formats: ['PDF'],
    },
    {
      ...sampleProducts[1],
      id: 'a1',
      name: 'Rock Pack',
      category: 'assets',
      subCategory: '3D Models',
      platforms: [],
      priceCents: 1500,
      formats: ['GLB'],
    },
  ];

  const ratingsMap = {
    g1: { average: 4.6, count: 10 },
    g2: { average: 3.7, count: 5 },
    b1: { average: 4.2, count: 3 },
  };

  // Games query automatically surfaces Network, Platform, Category, Rating, Pricing, Sort
  const gameMatches = searchProducts(
    catalog,
    'games',
    { category: 'all', sortBy: 'relevance', pricing: 'all', format: 'all' },
    ratingsMap
  );
  const gameFilters = getDynamicSearchFilters(gameMatches, 'games', ratingsMap);
  assert.equal(gameFilters.showNetwork, true);
  assert.equal(gameFilters.showPlatform, true);
  assert.equal(gameFilters.showRating, true);
  assert.equal(gameFilters.showPricing, true);
  assert.deepEqual(gameFilters.categoryOptions, ['Adventure', 'Horror']);

  // Books query hides Network, Platform & Format while showing Rating & Category
  const bookMatches = searchProducts(
    catalog,
    'books',
    { category: 'all', sortBy: 'relevance', pricing: 'all', format: 'all' },
    ratingsMap
  );
  const bookFilters = getDynamicSearchFilters(bookMatches, 'books', ratingsMap);
  assert.equal(bookFilters.showNetwork, false);
  assert.equal(bookFilters.showPlatform, false);
  assert.equal(bookFilters.showFormat, false);
  assert.equal(bookFilters.showRating, true);

  // Rating >= 4.0 excludes Dead Signal (3.7) and unrated Rock Pack
  const highRated = searchProducts(
    catalog,
    '',
    { category: 'all', sortBy: 'rating', pricing: 'all', format: 'all', minRating: 4.0 },
    ratingsMap
  );
  assert.deepEqual(
    highRated.map((p) => p.id),
    ['g1', 'b1']
  );

  // Network Online filter matches Dead Signal
  const onlineOnly = searchProducts(
    catalog,
    'games',
    { category: 'all', sortBy: 'relevance', pricing: 'all', format: 'all', network: 'online' },
    ratingsMap
  );
  assert.deepEqual(
    onlineOnly.map((p) => p.id),
    ['g2']
  );

  // Network Offline filter matches Shadow Peaks
  const offlineOnly = searchProducts(
    catalog,
    'games',
    { category: 'all', sortBy: 'relevance', pricing: 'all', format: 'all', network: 'offline' },
    ratingsMap
  );
  assert.deepEqual(
    offlineOnly.map((p) => p.id),
    ['g1']
  );

  // Platform macOS filter matches Dead Signal
  const macOnly = searchProducts(
    catalog,
    'games',
    { category: 'all', sortBy: 'relevance', pricing: 'all', format: 'all', platform: 'macOS' },
    ratingsMap
  );
  assert.deepEqual(
    macOnly.map((p) => p.id),
    ['g2']
  );
});

test('numeric helpers and price formatting never emit NaN', () => {
  assert.equal(formatPrice(Number.NaN), 'Free');
  assert.equal(formatPrice(Number.POSITIVE_INFINITY), 'Free');
  assert.equal(formatPrice(-500), 'Free');
  assert.equal(formatPrice(0), 'Free');
  assert.equal(formatPrice(499), '$4.99');

  assert.equal(toFiniteNumber(Number.NaN, 12), 12);
  assert.equal(toFiniteNumber('invalid', 7), 7);
  assert.equal(toFiniteNumber('42.5', 0), 42.5);
  assert.equal(toOptionalPositiveInt(Number.NaN), undefined);
  assert.equal(toOptionalPositiveInt(0), undefined);
  assert.equal(toOptionalPositiveInt('210.4'), 210);

  const nanProduct: Product = {
    ...sampleProducts[0],
    priceCents: Number.NaN,
    downloadAvailable: true,
  };
  assert.equal(getProductActionState(nanProduct, [], [], false), 'GET');
});

test('Supabase row mappers sanitize NaN and malformed numeric fields', () => {
  const dirtyProductRow = {
    id: 'prod-nan',
    slug: 'prod-nan',
    name: 'Test Book',
    category: 'books',
    sub_category: 'Manuals',
    developer_or_author: 'Author',
    publisher_info: 'Publisher',
    short_description: 'Short',
    about: 'About',
    whats_new: 'v1',
    features: [],
    requirements: [],
    permissions: null,
    privacy_policy_summary: null,
    license_info: null,
    polygon_count: null,
    page_count: Number.NaN,
    reading_preview: null,
    formats: ['PDF'],
    platforms: ['Android'],
    version: '1.0.0',
    version_history: [],
    download_size: '2 MB',
    file_name: 'book.pdf',
    download_available: true,
    price_cents: 'not-a-number',
    artwork_url: '',
    artwork_variant: 'image',
    screenshots: [],
    keywords: [],
    featured: false,
    popular: false,
    collection_ids: [],
    status: 'published',
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
  } as unknown as ProductRow;

  const mappedProduct = mapRowToProduct(dirtyProductRow);
  assert.equal(mappedProduct.pageCount, undefined);
  assert.equal(mappedProduct.priceCents, 0);

  const dirtyMediaRow = {
    id: 'm-1',
    product_id: 'prod-nan',
    collection_id: null,
    media_type: 'screenshot',
    file_name: 'shot.webp',
    mime_type: 'image/webp',
    file_size_bytes: 'bad',
    drive_folder_id: null,
    drive_file_id: 'drv-1',
    sort_order: Number.NaN,
    created_at: '2026-12-01T00:00:00Z',
  } as unknown as ProductMediaRow;
  const mappedMedia = mapRowToProductMedia(dirtyMediaRow, 'https://example.supabase.co');
  assert.equal(mappedMedia.fileSizeBytes, 0);
  assert.equal(mappedMedia.sortOrder, 0);

  const dirtyCollectionRow = {
    id: 'col-1',
    title: 'Col',
    subtitle: 'Sub',
    description: 'Desc',
    category: 'all',
    hero_image_url: '',
    featured: false,
    display_order: 'invalid',
  } as unknown as CollectionRow;
  assert.equal(mapRowToCollection(dirtyCollectionRow).displayOrder, 0);

  const dirtyPurchaseRow = {
    id: 'pur-1',
    user_id: 'u-1',
    product_id: 'prod-nan',
    product_name: 'Test Book',
    category: 'books',
    price_cents: Number.NaN,
    receipt_code: 'RCP-1',
    purchased_at: '2026-12-01T00:00:00Z',
  } as unknown as PurchaseRow;
  assert.equal(mapRowToPurchase(dirtyPurchaseRow).priceCents, 0);
});

function buildSyntheticAxmlManifest(opts: {
  versionName: string;
  versionCode: number;
  packageName: string;
}): Uint8Array {
  const poolStrings = ['manifest', 'versionCode', 'versionName', 'package', opts.versionName, opts.packageName];
  // Build UTF-8 StringPool entries: [u16len, u8len, ...utf8, 0x00]
  const encodedStrings: number[] = [];
  const offsets: number[] = [];
  for (const s of poolStrings) {
    offsets.push(encodedStrings.length);
    const utf8 = Array.from(new TextEncoder().encode(s));
    encodedStrings.push(s.length & 0x7f, utf8.length & 0x7f, ...utf8, 0);
  }
  while (encodedStrings.length % 4 !== 0) encodedStrings.push(0);

  const poolHeaderSize = 28;
  const offsetsBytes = poolStrings.length * 4;
  const stringsStart = poolHeaderSize + offsetsBytes;
  const poolChunkSize = stringsStart + encodedStrings.length;

  const startElemChunkSize = 36 + 3 * 20;
  const totalSize = 8 + poolChunkSize + startElemChunkSize;

  const buf = new ArrayBuffer(totalSize);
  const view = new DataView(buf);
  const bytes = new Uint8Array(buf);

  // RES_XML_TYPE header
  view.setUint16(0, 0x0003, true);
  view.setUint16(2, 8, true);
  view.setUint32(4, totalSize, true);

  // RES_STRING_POOL_TYPE
  let p = 8;
  view.setUint16(p, 0x0001, true);
  view.setUint16(p + 2, poolHeaderSize, true);
  view.setUint32(p + 4, poolChunkSize, true);
  view.setUint32(p + 8, poolStrings.length, true);
  view.setUint32(p + 12, 0, true);
  view.setUint32(p + 16, 0x00000100, true); // UTF-8 flag
  view.setUint32(p + 20, stringsStart, true);
  view.setUint32(p + 24, 0, true);
  for (let i = 0; i < offsets.length; i++) {
    view.setUint32(p + poolHeaderSize + i * 4, offsets[i], true);
  }
  bytes.set(encodedStrings, p + stringsStart);

  // RES_XML_START_ELEMENT_TYPE
  p += poolChunkSize;
  view.setUint16(p, 0x0102, true);
  view.setUint16(p + 2, 16, true);
  view.setUint32(p + 4, startElemChunkSize, true);
  view.setUint32(p + 8, 1, true); // lineNumber
  view.setInt32(p + 12, -1, true); // comment
  view.setInt32(p + 16, -1, true); // ns
  view.setInt32(p + 20, 0, true); // 'manifest'
  view.setUint16(p + 24, 20, true); // attrStart relative to header (16 + 20 = 36)
  view.setUint16(p + 26, 20, true); // attrSize
  view.setUint16(p + 28, 3, true); // attrCount

  const writeAttr = (idx: number, nameIdx: number, rawValIdx: number, type: number, data: number) => {
    const a = p + 36 + idx * 20;
    view.setInt32(a, -1, true);
    view.setInt32(a + 4, nameIdx, true);
    view.setInt32(a + 8, rawValIdx, true);
    view.setUint16(a + 12, 8, true);
    bytes[a + 14] = 0;
    bytes[a + 15] = type;
    view.setInt32(a + 16, data, true);
  };

  writeAttr(0, 1, -1, 0x10, opts.versionCode); // versionCode (int)
  writeAttr(1, 2, 4, 0x03, 4); // versionName (string)
  writeAttr(2, 3, 5, 0x03, 5); // package (string)

  return bytes;
}

test('automatic build metadata extractor reads Version Name and Version Code from APK AXML, XAPK, AAB, archives, and filenames', () => {
  // 1. APK with Binary AndroidManifest.xml (AXML)
  const axmlBytes = buildSyntheticAxmlManifest({
    versionName: '4.2.7',
    versionCode: 40207,
    packageName: 'cloud.heaven.app',
  });
  const apkZip = zipSync({ 'AndroidManifest.xml': axmlBytes });
  const apkMeta = extractBuildMetadata(apkZip, 'heaven-release.apk');
  assert.equal(apkMeta.versionName, '4.2.7');
  assert.equal(apkMeta.versionCode, 40207);
  assert.equal(apkMeta.packageName, 'cloud.heaven.app');
  assert.equal(apkMeta.source, 'axml');

  // 2. XAPK with manifest.json
  const xapkZip = zipSync({
    'manifest.json': new TextEncoder().encode(
      JSON.stringify({
        package_name: 'cloud.heaven.game',
        name: 'Starlight Drift',
        version_name: '3.1.4',
        version_code: 30104,
      })
    ),
  });
  const xapkMeta = extractBuildMetadata(xapkZip, 'starlight.xapk');
  assert.equal(xapkMeta.versionName, '3.1.4');
  assert.equal(xapkMeta.versionCode, 30104);
  assert.equal(xapkMeta.source, 'manifest');

  // 3. AAB with base/manifest/AndroidManifest.xml
  const aabZip = zipSync({
    'BundleConfig.pb': new Uint8Array([1, 2, 3]),
    'base/manifest/AndroidManifest.xml': new TextEncoder().encode(
      '<manifest package="cloud.heaven.bundle" android:versionCode="510" android:versionName="5.1.0" />'
    ),
  });
  const aabMeta = extractBuildMetadata(aabZip, 'bundle.aab');
  assert.equal(aabMeta.versionName, '5.1.0');
  assert.equal(aabMeta.versionCode, 510);
  assert.equal(aabMeta.source, 'aab');

  // 4. Archive with package.json
  const desktopZip = zipSync({
    'package.json': new TextEncoder().encode(JSON.stringify({ name: 'obsidian', version: '2.8.0' })),
  });
  const zipMeta = extractBuildMetadata(desktopZip, 'obsidian-mac.zip');
  assert.equal(zipMeta.versionName, '2.8.0');
  assert.equal(zipMeta.versionCode, 20800);
  assert.equal(zipMeta.source, 'archive');

  // 5. Filename fallbacks
  const exeMeta = extractBuildMetadata(new Uint8Array([0x4d, 0x5a, 0x90, 0x00]), 'space-drift-v1.9.3-b193.exe');
  assert.equal(exeMeta.versionName, '1.9.3');
  assert.equal(exeMeta.versionCode, 193);
  assert.equal(exeMeta.source, 'filename');

  const dmgMeta = extractBuildMetadata(new Uint8Array([]), 'notes-2.4.1.dmg');
  assert.equal(dmgMeta.versionName, '2.4.1');
  assert.equal(dmgMeta.versionCode, 20401);
  assert.equal(deriveVersionCodeFromSemver('2.4.1'), 20401);
});

test('automatic platform detection resolves Android, Windows, macOS, and preserves fallback platforms cleanly', () => {
  assert.deepEqual(detectPlatformsFromFormat('apk'), ['Android']);
  assert.deepEqual(detectPlatformsFromFormat('.aab'), ['Android']);
  assert.deepEqual(detectPlatformsFromFormat('xapk'), ['Android']);
  assert.deepEqual(detectPlatformsFromFormat('exe'), ['Windows']);
  assert.deepEqual(detectPlatformsFromFormat('msix'), ['Windows']);
  assert.deepEqual(detectPlatformsFromFormat('dmg'), ['macOS']);
  assert.deepEqual(detectPlatformsFromFormat('pkg'), ['macOS']);
  assert.deepEqual(detectPlatformsFromFormat('pdf', ['Android']), ['Android']);
  assert.deepEqual(detectPlatformsFromFormat('zip', []), ['Android', 'Windows', 'macOS']);

  assert.deepEqual(getFormatsForPlatforms('apps', ['Android']), ['APK', 'AAB', 'XAPK', 'APKS', 'APKM', 'OBB']);
  assert.deepEqual(getFormatsForPlatforms('apps', ['Windows']), ['EXE', 'MSI', 'MSIX', 'APPX', 'ZIP']);
  assert.deepEqual(getFormatsForPlatforms('apps', ['macOS']), ['APP', 'DMG', 'PKG', 'ZIP']);
  assert.equal(getFormatsForPlatforms('games', ['Windows']).includes('APPIMAGE'), true);
});

test('large APK validation and metadata extraction succeed when AndroidManifest.xml sits past the first 512 KB', async () => {
  const axmlBytes = buildSyntheticAxmlManifest({
    versionName: '7.5.2',
    versionCode: 70502,
    packageName: 'cloud.heaven.largeapp',
  });
  const bigDex = new Uint8Array(700 * 1024); // > 512 KB header slice
  bigDex.fill(0x41);

  const largeApkZip = zipSync(
    {
      'classes.dex': bigDex,
      'AndroidManifest.xml': axmlBytes,
    },
    { level: 0 }
  );
  const apkFile = new File([new Uint8Array(largeApkZip)], 'large-app.apk', {
    type: 'application/vnd.android.package-archive',
  });

  const check = await validateClientPackageFile('apps', apkFile);
  assert.equal(check.valid, true, check.error);
  assert.equal(check.format, 'APK');

  const tailSlice = await buildZipValidationTailSlice(apkFile);
  assert.ok(tailSlice && tailSlice.length > 0);
  assert.equal(new TextDecoder().decode(tailSlice).includes('AndroidManifest.xml'), true);

  const meta = await extractBuildMetadataFromFile(apkFile);
  assert.equal(meta.versionName, '7.5.2');
  assert.equal(meta.versionCode, 70502);
  assert.equal(meta.packageName, 'cloud.heaven.largeapp');
  assert.equal(meta.source, 'axml');

  // Disguised AAB with > 512 KB prefix is also still caught via Central Directory
  const disguisedAabZip = zipSync(
    {
      'classes.dex': bigDex,
      'BundleConfig.pb': new Uint8Array([1, 2, 3]),
      'base/manifest/AndroidManifest.xml': new TextEncoder().encode('<manifest/>'),
    },
    { level: 0 }
  );
  const fakeApk = new File([new Uint8Array(disguisedAabZip)], 'disguised.apk', {
    type: 'application/vnd.android.package-archive',
  });
  const aabCheck = await validateClientPackageFile('apps', fakeApk);
  assert.equal(aabCheck.valid, false);

  // Server-side init check passes with Central Directory tail, and chunk-0 signature check passes without tail
  const head512 = largeApkZip.slice(0, 512 * 1024);
  const serverInitCheck = validatePackageExtensionAndHeader('apps', 'large-app.apk', head512, tailSlice);
  assert.equal(serverInitCheck.valid, true, serverInitCheck.error);
  const serverChunk0Check = validatePackageChunkSignature('large-app.apk', head512);
  assert.equal(serverChunk0Check.valid, true, serverChunk0Check.error);
  const invalidChunk0Check = validatePackageChunkSignature('bad.apk', new Uint8Array([0, 1, 2, 3, 4]));
  assert.equal(invalidChunk0Check.valid, false);
});

