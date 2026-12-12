import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createInitialHistory,
  getActiveNavTab,
  getDefaultBackFallback,
  isRestorableActiveRoute,
  pushHistoryEntry,
  replaceHistoryEntry,
  resolveBackAction,
  resolveInitialActivePath,
  shouldShowBottomNav,
  shouldShowGlobalHeader,
  syncPopHistoryEntry,
} from './navigation';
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

import fs from 'node:fs';
import path from 'node:path';
import {
  INDEXABLE_PUBLIC_PATHS,
  resolveRouteSeo,
  SITE_SEO_CONFIG,
} from '../config/siteSeo';

test('SEO metadata resolver provides unique metadata for public/legal routes and blocks indexing of private/admin/draft routes', () => {
  assert.equal(SITE_SEO_CONFIG.websiteName, 'HEAVEN Cloud Store');
  assert.equal(SITE_SEO_CONFIG.brandName, 'HEAVEN');

  const seenTitles = new Set<string>();
  const seenDescriptions = new Set<string>();

  for (const routePath of INDEXABLE_PUBLIC_PATHS) {
    const seo = resolveRouteSeo(routePath, { origin: 'https://preview.local' });
    assert.equal(seo.robots, 'index, follow', `${routePath} must be indexable`);
    assert.equal(
      Boolean(seo.canonicalUrl),
      true,
      `${routePath} must include canonicalUrl when origin is active`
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
  }

  // Published product metadata & Schema.org
  const publishedSeo = resolveRouteSeo('/product/app-1', {
    product: sampleProducts[0],
    origin: 'https://preview.local',
  });
  assert.equal(publishedSeo.robots, 'index, follow');
  assert.equal(publishedSeo.ogType, 'product');
  assert.equal(publishedSeo.title.includes('Cadence Notes'), true);
  assert.equal(publishedSeo.schemaOrg?.['@type'], 'SoftwareApplication');

  const assetSeo = resolveRouteSeo('/product/asset-1', {
    product: sampleProducts[1],
    origin: 'https://preview.local',
  });
  assert.equal(assetSeo.schemaOrg?.['@type'], 'CreativeWork');

  // Draft and unknown products must NOT be indexed or leak Schema.org data
  const draftSeo = resolveRouteSeo('/product/book-draft', {
    product: sampleProducts[2],
    origin: 'https://preview.local',
  });
  assert.equal(draftSeo.robots, 'noindex, nofollow');
  assert.equal(draftSeo.canonicalUrl, '');
  assert.equal(draftSeo.schemaOrg, null);

  // Admin, auth, and private routes must strictly disallow indexing
  const privateRoutes = [
    '/admin',
    '/admin/dashboard',
    '/admin/products',
    '/auth',
    '/auth/login',
    '/auth/security',
    '/account',
    '/settings',
    '/downloads',
    '/purchases',
    '/wishlist',
  ];
  for (const route of privateRoutes) {
    const seo = resolveRouteSeo(route, { origin: 'https://preview.local' });
    assert.equal(seo.robots, 'noindex, nofollow', `${route} must emit noindex, nofollow`);
    assert.equal(seo.canonicalUrl, '', `${route} must omit canonical URL`);
    assert.equal(seo.schemaOrg, null, `${route} must not emit JSON-LD`);
  }

  // Legal pages hide marketplace header/bottom bar
  for (const legalPath of ['/privacy-policy', '/terms-of-service', '/contact']) {
    assert.equal(shouldShowBottomNav(legalPath, false, false), false);
    assert.equal(shouldShowGlobalHeader(legalPath), false);
  }

  // Verify robots.txt and sitemap.xml rules
  const robotsTxt = fs.readFileSync(path.resolve(process.cwd(), 'public/robots.txt'), 'utf8');
  assert.equal(robotsTxt.includes('Disallow: /admin'), true);
  assert.equal(robotsTxt.includes('Disallow: /auth'), true);
  assert.equal(robotsTxt.includes('Disallow: /account'), true);

  const sitemapXml = fs.readFileSync(path.resolve(process.cwd(), 'public/sitemap.xml'), 'utf8');
  for (const pub of INDEXABLE_PUBLIC_PATHS) {
    assert.equal(sitemapXml.includes(`<loc>${pub}</loc>`), true, `sitemap.xml missing ${pub}`);
  }
  assert.equal(sitemapXml.includes('/admin'), false);
  assert.equal(sitemapXml.includes('/auth'), false);
  assert.equal(sitemapXml.includes('/account'), false);
  assert.equal(sitemapXml.includes('/settings'), false);
  assert.equal(sitemapXml.includes('/downloads'), false);
  assert.equal(sitemapXml.includes('/purchases'), false);
  assert.equal(sitemapXml.includes('/wishlist'), false);
});

test('smart in-app back navigation handles direct entries, fallbacks, preferTarget, and auth loops cleanly', () => {
  // 1. Direct entry on deep routes never calls external window.history.back
  const directProduct = createInitialHistory('/product/app-1');
  assert.deepEqual(
    resolveBackAction(directProduct, '/product/app-1', { productCategory: 'apps' }),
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
  hist = pushHistoryEntry(hist, '/product/game-1').state;
  assert.deepEqual(
    resolveBackAction(hist, '/product/game-1', { productCategory: 'games' }),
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

  // 4. Leaving /account after signing in skips /auth instead of bouncing back into login form
  let authFlow = createInitialHistory('/apps');
  authFlow = pushHistoryEntry(authFlow, '/account').state;
  authFlow = pushHistoryEntry(authFlow, '/auth').state;
  authFlow = pushHistoryEntry(authFlow, '/auth/login').state;
  authFlow = replaceHistoryEntry(authFlow, '/account');
  assert.deepEqual(resolveBackAction(authFlow, '/account'), {
    type: 'navigate',
    target: '/apps',
    replace: true,
  });

  // 5. Pop synchronization restores exact stack index
  const popped = syncPopHistoryEntry(searchHist, '/search', 0);
  assert.equal(popped.index, 0);
  assert.equal(getDefaultBackFallback('/admin/products/123/edit'), '/admin/products');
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

test('last active page persistence restores storefront routes cleanly without overriding deep links or auth/admin routes', () => {
  assert.equal(isRestorableActiveRoute('/'), true);
  assert.equal(isRestorableActiveRoute('/games'), true);
  assert.equal(isRestorableActiveRoute('/apps'), true);
  assert.equal(isRestorableActiveRoute('/books'), true);
  assert.equal(isRestorableActiveRoute('/assets'), true);
  assert.equal(isRestorableActiveRoute('/search'), true);
  assert.equal(isRestorableActiveRoute('/product/game-1'), true);
  assert.equal(isRestorableActiveRoute('/account'), true);
  assert.equal(isRestorableActiveRoute('/auth'), false);
  assert.equal(isRestorableActiveRoute('/auth/login'), false);
  assert.equal(isRestorableActiveRoute('/admin/dashboard'), false);
  assert.equal(isRestorableActiveRoute('/unknown-route'), false);

  // Opening root '/' restores last saved active page
  assert.equal(resolveInitialActivePath('/', '/games'), '/games');
  assert.equal(resolveInitialActivePath('/', '/books'), '/books');
  assert.equal(resolveInitialActivePath('/', '/product/app-1'), '/product/app-1');

  // Invalid or excluded saved routes safely fall back to '/'
  assert.equal(resolveInitialActivePath('/', '/auth/login'), '/');
  assert.equal(resolveInitialActivePath('/', '/admin/dashboard'), '/');
  assert.equal(resolveInitialActivePath('/', null), '/');

  // Explicit deep links and password recovery hashes are never overridden
  assert.equal(resolveInitialActivePath('/apps', '/games'), '/apps');
  assert.equal(resolveInitialActivePath('/product/book-1', '/games'), '/product/book-1');
  assert.equal(
    resolveInitialActivePath('/', '/games', '#access_token=abc&type=recovery'),
    '/'
  );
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





