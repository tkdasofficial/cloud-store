import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getActiveNavTab,
  shouldShowBottomNav,
  shouldShowGlobalHeader,
} from './navigation';
import {
  getAvailableSubCategories,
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
  chunkIntoTriples,
  compareSemver,
  formatPrice,
  getProductActionState,
  validatePublishReadiness,
} from './catalog';
import {
  getAllowedFormatsForProduct,
  validatePackageFileHeader,
} from './productFormats';
import {
  EMAIL_DESIGN_TOKENS,
  HEAVEN_EMAIL_TEMPLATES,
  HEAVEN_OFFICIAL_LOGO_URL,
  renderEmailTemplateForPreview,
} from './emailTemplates';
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
  assert.equal(shouldShowBottomNav('/', false, true), false);
  assert.equal(shouldShowBottomNav('/search/results', false, false), false);
  assert.equal(shouldShowBottomNav('/product/app-1', false, false), false);
  assert.equal(shouldShowBottomNav('/account', false, false), false);
  assert.equal(shouldShowBottomNav('/settings', false, false), false);
  assert.equal(shouldShowBottomNav('/auth/verify', false, false), false);
  assert.equal(shouldShowBottomNav('/admin', false, false), false);

  assert.equal(shouldShowGlobalHeader('/'), true);
  assert.equal(shouldShowGlobalHeader('/search'), false);
  assert.equal(getActiveNavTab('/games'), 'games');
  assert.equal(getActiveNavTab('/'), null);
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

  // App options include configured/dynamic subcategories without duplicating Tools vs Design Tools
  const appOptions = getCategoryFilterOptions('apps', testCatalog, ['AI Workflows']);
  assert.equal(appOptions.includes('Productivity'), true);
  assert.equal(appOptions.includes('Tools'), true);
  assert.equal(appOptions.includes('AI Workflows'), true);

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

test('product format rules reject .aab for Apps, validate headers, and mark missing binaries UNAVAILABLE', () => {
  assert.deepEqual(getAllowedFormatsForProduct('apps'), ['APK']);
  assert.equal(getAllowedFormatsForProduct('games').includes('EXE'), true);
  assert.equal(getAllowedFormatsForProduct('books').includes('EPUB'), true);
  assert.equal(getAllowedFormatsForProduct('assets', '3D Models').includes('GLB'), true);

  const aabReject = validatePackageFileHeader('apps', 'release.aab');
  assert.equal(aabReject.valid, false);

  const spoofedApk = validatePackageFileHeader(
    'apps',
    'fake.apk',
    new TextEncoder().encode('not-a-zip')
  );
  assert.equal(spoofedApk.valid, false);

  const bundleInApk = validatePackageFileHeader(
    'apps',
    'bundle.apk',
    new Uint8Array([0x50, 0x4b, 0x03, 0x04, ...new TextEncoder().encode('BundleConfig.pb')])
  );
  assert.equal(bundleInApk.valid, false);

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

  const unavailableProduct: Product = {
    ...sampleProducts[0],
    downloadAvailable: false,
    uploadStatus: 'missing_binary',
  };
  assert.equal(getProductActionState(unavailableProduct, [], [], false), 'UNAVAILABLE');
});

test('unified email templates enforce official logo, strict monochrome palette, and 8-digit OTP display', () => {
  const allowedHexes = new Set(
    Object.values(EMAIL_DESIGN_TOKENS).map((hex) => hex.toUpperCase())
  );
  assert.equal(
    HEAVEN_OFFICIAL_LOGO_URL,
    'https://dmefngokavfhliyzxqjm.supabase.co/functions/v1/drive-media?brand=heaven-logo'
  );
  assert.equal(HEAVEN_EMAIL_TEMPLATES.length >= 14, true);

  const dynamicEightDigitCode = generateEightDigitOtp();
  assert.match(dynamicEightDigitCode, /^\d{8}$/);

  for (const tpl of HEAVEN_EMAIL_TEMPLATES) {
    const raw = tpl.buildRawHtml();
    assert.equal(raw.includes(HEAVEN_OFFICIAL_LOGO_URL), true, `${tpl.id} must include official logo`);
    assert.equal(raw.includes('width="48" height="48"'), true, `${tpl.id} must preserve logo 1:1 dimensions`);
    assert.equal(raw.includes('gradient'), false, `${tpl.id} must not include gradients`);

    // Verify all hex colors in generated HTML strictly match #FFFFFF, #000000, #666666, or #E5E5E5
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
      const preview = renderEmailTemplateForPreview(tpl.id, {
        otp: dynamicEightDigitCode,
        confirmationUrl: 'https://heaven.cloud/auth/confirm?token=test',
        email: 'user@heaven.cloud',
        newEmail: 'next@heaven.cloud',
        oldEmail: 'user@heaven.cloud',
        phone: '+15550148820',
        oldPhone: '+15550102290',
        factorType: 'TOTP',
        provider: 'Email',
      });
      assert.equal(
        preview.html.includes(dynamicEightDigitCode),
        true,
        `${tpl.id} preview must render full 8-digit OTP without truncation`
      );
    }
  }
});
import {
  ADMIN_NAV_ITEMS,
  getAdminPageTitle,
  isAdminNavActive,
} from '../pages/admin/adminNav';

test('admin panel navigation defines all 12 routes and isolates marketplace chrome', () => {
  assert.equal(ADMIN_NAV_ITEMS.length, 12);

  const expectedPaths = [
    '/admin/dashboard',
    '/admin/products',
    '/admin/categories',
    '/admin/collections',
    '/admin/files',
    '/admin/versions',
    '/admin/users',
    '/admin/orders',
    '/admin/analytics',
    '/admin/reports',
    '/admin/security',
    '/admin/settings',
  ];

  const actualPaths = ADMIN_NAV_ITEMS.map((item) => item.path);
  for (const path of expectedPaths) {
    assert.equal(actualPaths.includes(path), true, `Missing admin route ${path}`);
    assert.equal(shouldShowBottomNav(path, false, false), false, `BottomNav must be hidden on ${path}`);
    assert.equal(shouldShowGlobalHeader(path), false, `GlobalHeader must be hidden on ${path}`);
  }

  assert.equal(shouldShowBottomNav('/admin/products/new', false, false), false);
  assert.equal(shouldShowBottomNav('/admin/products/demo-id/edit', false, false), false);

  const productsNav = ADMIN_NAV_ITEMS.find((i) => i.id === 'products')!;
  assert.equal(isAdminNavActive(productsNav, '/admin/products/new'), true);
  assert.equal(isAdminNavActive(productsNav, '/admin/products/demo-id/edit'), true);
  assert.equal(getAdminPageTitle('/admin/products/new'), 'New Product');
  assert.equal(getAdminPageTitle('/admin/products/demo-id/edit'), 'Edit Product');
  assert.equal(getAdminPageTitle('/admin/settings'), 'Settings');
});

