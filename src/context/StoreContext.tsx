'use client';

import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { SUPABASE_LINK_CONFIG, supabase } from '../../supabase/config/index.ts';
import type {
  AdminActivityLog,
  AdminSecurityChallenge,
  DownloadRecord,
  DriveReconcileReport,
  FaqCategory,
  FaqItem,
  LegalDocument,
  PendingIntendedAction,
  Product,
  ProductCategory,
  ProductMediaItem,
  ProductRatingSummary,
  PublishStatus,
  PurchaseRecord,
  SearchFilters,
  StoreCollection,
  StoreSettings,
  StoreSystemConfig,
  ThemePreference,
  UserAccount,
} from '../types/store';
import { validateEmailFormat } from '../utils/auth';
import { toFiniteNumber } from '../utils/catalog';
import { normalizeLegalDocument } from '../utils/legalDocs';
import { normalizeSearchHistory } from '../utils/search';
import {
  DEFAULT_HOME_PATH,
  LAST_ACTIVE_PAGE_STORAGE_KEY,
  createInitialHistory,
  isAuthPath,
  normalizePathname,
  pushHistoryEntry,
  replaceHistoryEntry,
  resolveBackAction,
  resolveInitialActivePath,
  resolveLegacyRedirect,
  sanitizeInternalPath,
  syncPopHistoryEntry,
  type InAppHistoryState,
} from '../utils/navigation';
import { EMPTY_CATEGORY_FILTERS, type CategoryFilterConfigMap } from '../utils/catalogFilters';
import { validateClientMediaFile, validateClientPackageFile, getExtensionUpper } from '../utils/productFormats';
import { buildZipValidationTailSlice } from '../utils/zipInspect';
import { getProductPath, getProductPid, getProductSlug, parseProductRoute } from '../utils/productUrl';
import {
  mapCollectionToRow,
  mapRowToAdminLog,
  mapRowToCollection,
  mapRowToDownload,
  mapRowToProduct,
  mapRowToProductMedia,
  mapRowToPurchase,
  mapRowToSettings,
  mapRowToUser,
  type AdminLogRow,
  type CollectionRow,
  type DownloadRow,
  type ProductMediaRow,
  type ProductRow,
  type ProfileRow,
  type PurchaseRow,
  type UserSettingsRow,
} from '../utils/supabaseMappers';

const LOCAL_STORAGE_KEYS = {
  guestDownloads: 'heaven_store_guest_downloads_v1',
  recentSearches: 'heaven_store_recent_searches_v1',
  settings: 'heaven_store_settings_v1',
  lastActivePage: LAST_ACTIVE_PAGE_STORAGE_KEY,
  oauthPending: 'heaven_store_oauth_pending_v1',
};

const SESSION_STORAGE_KEYS = {
  intendedAction: 'heaven_store_intended_action_v1',
  lastStorefrontPath: 'heaven_store_last_storefront_path_v1',
  pendingAuthEmail: 'heaven_store_pending_auth_email_v1',
  pendingOtpChallenge: 'heaven_store_pending_otp_challenge_v1',
};

const OAUTH_PENDING_MAX_AGE_MS = 15 * 60 * 1000;

// Capture raw OAuth callback indicators before supabase-js (detectSessionInUrl) strips them.
const INITIAL_URL_HAS_OAUTH_PARAMS =
  typeof window !== 'undefined' &&
  (window.location.search.includes('code=') ||
    window.location.hash.includes('access_token=') ||
    window.location.hash.includes('refresh_token='));

export const DEFAULT_STORE_SYSTEM_CONFIG: StoreSystemConfig = {
  storeName: 'Cloud Store',
  storeTagline: 'Curated apps, games, books, and digital assets.',
  logoUrl: '',
  supportEmail: '',
  supportAvailability: '',
  supportInstructions: '',
  supportFormEnabled: true,
  minimumAgeYears: 13,
  allowGuestDownloads: true,
  maintenanceMode: false,
  defaultLicenseType: 'HEAVEN Standard Digital License',
  featuredLimit: 8,
  showFeaturedCollections: true,
  requireSignedInPaidDownloads: true,
};

interface SavedSearchState {
  query: string;
  filters: SearchFilters;
  scrollY: number;
}

export interface UserOtpChallenge {
  email: string;
  flow: 'signin' | 'signup';
  expiresAt: number;
  resendAvailableAt: number;
  attemptsRemaining: number;
}

export interface DriveActionResult {
  ok: boolean;
  error?: string;
  product?: Product;
  mediaUrl?: string;
  mediaId?: string;
  report?: DriveReconcileReport;
  accountEmail?: string | null;
  roots?: DriveReconcileReport['roots'];
}

export interface GoBackOptions {
  fallback?: string;
  preferTarget?: string;
}

export type GoBackArg = GoBackOptions | string | React.SyntheticEvent;

interface StoreContextValue {
  pathname: string;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  goBack: (options?: GoBackArg) => void;

  // Theme & Settings
  settings: StoreSettings;
  resolvedTheme: 'dark' | 'light';
  setTheme: (theme: ThemePreference) => void;
  updateSettings: (partial: Partial<StoreSettings>) => void;

  // Navigation & Overlay states
  isExpandedSearch: boolean;
  setExpandedSearch: (expanded: boolean) => void;
  isFullscreenViewer: boolean;
  setFullscreenViewer: (open: boolean) => void;

  // Catalog
  products: Product[];
  publishedProducts: Product[];
  productRatings: Record<string, ProductRatingSummary>;
  collections: StoreCollection[];
  catalogLoading: boolean;
  catalogError: string | null;
  reloadCatalog: () => void;
  categoryConfig: CategoryFilterConfigMap;
  updateCategoryConfig: (category: ProductCategory, filters: string[]) => void;
  categoryFilters: Record<ProductCategory, string>;
  setCategoryFilter: (category: ProductCategory, filter: string) => void;
  getProductById: (idOrSlug: string) => Product | undefined;

  // Search
  searchState: SavedSearchState;
  setSearchState: React.Dispatch<React.SetStateAction<SavedSearchState>>;
  recentSearches: string[];
  addRecentSearch: (q: string) => void;
  clearRecentSearches: () => void;

  // Downloads, Purchases, Wishlist
  downloads: DownloadRecord[];
  activeDownloads: Record<string, number>;
  triggerDownload: (product: Product, versionOverride?: string) => void;
  cancelDownload: (productId: string) => void;
  retryDownload: (record: DownloadRecord) => void;
  purchases: PurchaseRecord[];
  wishlistIds: string[];
  toggleWishlist: (productId: string) => { requiresAuth?: boolean; added?: boolean };
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Platform Store Config, Legal & FAQ
  storeConfig: StoreSystemConfig;
  legalDocs: Partial<Record<'legal_terms' | 'legal_privacy', LegalDocument>>;
  faqItems: FaqItem[];
  publicConfigLoading: boolean;
  reloadPublicConfig: () => Promise<void>;

  // Auth
  users: UserAccount[];
  currentUser: UserAccount | null;
  authLoading: boolean;
  adminSessionVerified: boolean;
  pendingAdminSecurity: AdminSecurityChallenge | null;
  pendingAuthEmail: string;
  setPendingAuthEmail: (email: string) => void;
  pendingOtpChallenge: UserOtpChallenge | null;
  pendingIntendedAction: PendingIntendedAction | null;
  requestAuthRedirect: (action?: PendingIntendedAction) => void;
  clearPendingIntendedAction: () => void;
  sendUserEmailOtp: (
    email: string,
    termsAccepted?: boolean
  ) => Promise<{
    ok: boolean;
    error?: string;
    requiresConsent?: boolean;
    flow?: 'signin' | 'signup';
    expiresAt?: number;
    resendAvailableAt?: number;
    attemptsRemaining?: number;
  }>;
  verifyUserEmailOtp: (
    email: string,
    code: string
  ) => Promise<{
    ok: boolean;
    error?: string;
    code?: string;
    attemptsRemaining?: number;
    nextRoute?: string;
    requiresAdminSecurity?: boolean;
    requiresGettingStarted?: boolean;
    isNewUser?: boolean;
    isAdmin?: boolean;
  }>;
  completeUserProfile: (
    fullName: string,
    dateOfBirth: string
  ) => Promise<{
    ok: boolean;
    error?: string;
    nextRoute?: string;
  }>;
  signInWithGoogle: () => Promise<{ ok: boolean; error?: string; oauthUrl?: string }>;
  issueAdminOtp: () => Promise<{ ok: boolean; error?: string }>;
  verifyAdminOtp: (code: string) => Promise<{ ok: boolean; error?: string }>;
  cancelAdminSecurity: () => Promise<void>;
  signOut: () => void;
  deleteCurrentAccount: () => void;

  // Admin + Google Drive Backend Controls
  adminLogs: AdminActivityLog[];
  verifyDriveConnection: () => Promise<DriveActionResult>;
  createCategoryWithDrive: (
    productType: ProductCategory,
    name: string
  ) => Promise<DriveActionResult>;
  upsertProduct: (product: Partial<Product>) => Promise<DriveActionResult>;
  deleteProduct: (id: string) => Promise<DriveActionResult>;
  setProductStatus: (id: string, status: PublishStatus) => Promise<DriveActionResult>;
  uploadProductMedia: (
    productId: string,
    mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional',
    file: File
  ) => Promise<DriveActionResult>;
  deleteProductMedia: (mediaId: string, productId: string) => Promise<DriveActionResult>;
  fetchProductMedia: (productId: string) => Promise<ProductMediaItem[]>;
  uploadProductPackage: (
    productId: string,
    version: string,
    releaseNotes: string,
    file: File,
    onProgress?: (pct: number) => void
  ) => Promise<DriveActionResult>;
  syncProductJson: (productId: string) => Promise<DriveActionResult>;
  reconcileDrive: () => Promise<DriveActionResult>;
  upsertCollection: (collection: StoreCollection) => void;
  refreshAdminLogs: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T | null): void {
  try {
    if (value === null) {
      localStorage.removeItem(key);
    } else {
      localStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
}

function readSessionJson<T>(key: string, fallback: T): T {
  try {
    const raw = sessionStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeSessionJson<T>(key: string, value: T | null): void {
  try {
    if (value === null) {
      sessionStorage.removeItem(key);
    } else {
      sessionStorage.setItem(key, JSON.stringify(value));
    }
  } catch {
    // Ignore storage errors cleanly
  }
}

function normalizeStoreConfig(raw: Record<string, unknown> | null | undefined): StoreSystemConfig {
  const src = raw ?? {};
  const parsedAge = Number(src.minimumAgeYears ?? DEFAULT_STORE_SYSTEM_CONFIG.minimumAgeYears);
  const minimumAgeYears = Number.isFinite(parsedAge)
    ? Math.min(21, Math.max(13, Math.round(parsedAge)))
    : DEFAULT_STORE_SYSTEM_CONFIG.minimumAgeYears;
  const parsedLimit = Number(src.featuredLimit ?? DEFAULT_STORE_SYSTEM_CONFIG.featuredLimit);
  const featuredLimit = Number.isFinite(parsedLimit)
    ? Math.min(24, Math.max(1, Math.round(parsedLimit)))
    : DEFAULT_STORE_SYSTEM_CONFIG.featuredLimit;

  return {
    storeName:
      typeof src.storeName === 'string' && src.storeName.trim()
        ? src.storeName.trim()
        : DEFAULT_STORE_SYSTEM_CONFIG.storeName,
    storeTagline: typeof src.storeTagline === 'string' ? src.storeTagline.trim() : DEFAULT_STORE_SYSTEM_CONFIG.storeTagline,
    logoUrl: typeof src.logoUrl === 'string' ? src.logoUrl.trim() : '',
    supportEmail: typeof src.supportEmail === 'string' ? src.supportEmail.trim() : '',
    supportAvailability: typeof src.supportAvailability === 'string' ? src.supportAvailability.trim() : '',
    supportInstructions: typeof src.supportInstructions === 'string' ? src.supportInstructions.trim() : '',
    supportFormEnabled: src.supportFormEnabled !== false,
    minimumAgeYears,
    allowGuestDownloads: src.allowGuestDownloads !== false,
    maintenanceMode: Boolean(src.maintenanceMode),
    defaultLicenseType:
      typeof src.defaultLicenseType === 'string' && src.defaultLicenseType.trim()
        ? src.defaultLicenseType.trim()
        : DEFAULT_STORE_SYSTEM_CONFIG.defaultLicenseType,
    featuredLimit,
    showFeaturedCollections: src.showFeaturedCollections !== false,
    requireSignedInPaidDownloads: src.requireSignedInPaidDownloads !== false,
  };
}

function buildFallbackUser(authUser: SupabaseAuthUser): UserAccount {
  const email = authUser.email ?? '';
  const metaName =
    typeof authUser.user_metadata?.full_name === 'string'
      ? authUser.user_metadata.full_name
      : '';
  return {
    id: authUser.id,
    fullName: metaName.trim() || email.split('@')[0] || 'Member',
    email,
    passwordHash: '',
    role: 'user',
    verified: Boolean(authUser.email_confirmed_at),
    profileCompleted: Boolean(metaName.trim()),
    createdAt: authUser.created_at ?? new Date().toISOString(),
  };
}

async function callUserOtpEndpoint<T extends Record<string, unknown>>(
  body: Record<string, unknown>,
  accessToken?: string | null
): Promise<{ ok: boolean; status: number; data: T & { error?: string; code?: string } }> {
  try {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      apikey: SUPABASE_LINK_CONFIG.anonKey,
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }
    const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/user-auth-otp`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    });
    const parsed = (await res.json().catch(() => ({}))) as T & {
      ok?: boolean;
      error?: string;
      code?: string;
    };
    return {
      ok: Boolean(res.ok && parsed.ok !== false),
      status: res.status,
      data: parsed,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: { error: 'Unable to reach verification service. Please try again.' } as T & {
        error?: string;
        code?: string;
      },
    };
  }
}

interface AdminOtpApiResponse {
  ok: boolean;
  status: number;
  error?: string;
  isAdmin?: boolean;
  verified?: boolean;
  expiresAt?: number;
  resendAvailableAt?: number;
  attemptsRemaining?: number;
  challenge?: {
    expiresAt: number;
    resendAvailableAt: number;
    attemptsRemaining: number;
  } | null;
}

async function callAdminOtpEndpoint(
  accessToken: string,
  body: Record<string, unknown>
): Promise<AdminOtpApiResponse> {
  try {
    const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/admin-auth-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_LINK_CONFIG.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(body),
    });
    const parsed = (await res.json().catch(() => ({}))) as Partial<AdminOtpApiResponse>;
    return {
      ok: Boolean(res.ok && parsed.ok !== false),
      status: res.status,
      ...parsed,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      error: 'Unable to reach Admin security verification service.',
    };
  }
}

async function callDriveAdminJson<T extends Record<string, unknown>>(
  accessToken: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/drive-admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_LINK_CONFIG.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify(payload),
    });
    const parsed = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
    return {
      ok: Boolean(res.ok && parsed.ok !== false),
      status: res.status,
      data: parsed,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: { error: 'Unable to reach Google Drive backend service.' } as T & { error?: string },
    };
  }
}

async function callDriveAdminMultipart<T extends Record<string, unknown>>(
  accessToken: string,
  formData: FormData
): Promise<{ ok: boolean; status: number; data: T & { error?: string } }> {
  try {
    const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/drive-admin`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_LINK_CONFIG.anonKey,
        Authorization: `Bearer ${accessToken}`,
      },
      body: formData,
    });
    const parsed = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
    return {
      ok: Boolean(res.ok && parsed.ok !== false),
      status: res.status,
      data: parsed,
    };
  } catch {
    return {
      ok: false,
      status: 0,
      data: { error: 'Network interruption while uploading to backend storage.' } as T & {
        error?: string;
      },
    };
  }
}

async function computeFileSha256(file: File): Promise<string | undefined> {
  try {
    // Keep in-memory hashing capped at 40 MB so mobile browsers never run out of RAM on large APKs.
    if (file.size > 40 * 1024 * 1024 || !crypto?.subtle) return undefined;
    const buf = await file.arrayBuffer();
    const digest = await crypto.subtle.digest('SHA-256', buf);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  } catch {
    return undefined;
  }
}

function uint8ToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function parseFilenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const utf8Match = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf8Match?.[1]) {
    try {
      return decodeURIComponent(utf8Match[1].trim());
    } catch {
      return utf8Match[1].trim();
    }
  }
  const simpleMatch = header.match(/filename="?([^"]+)"?/i);
  return simpleMatch?.[1]?.trim() || null;
}

export interface StoreInitialSnapshot {
  products?: Product[];
  categoryConfig?: CategoryFilterConfigMap;
  storeConfig?: StoreSystemConfig;
  faqItems?: FaqItem[];
  legalDocs?: Partial<Record<'legal_terms' | 'legal_privacy', LegalDocument>>;
}

export const StoreProvider: React.FC<{
  children: React.ReactNode;
  initialPathname?: string;
  initialSnapshot?: StoreInitialSnapshot;
}> = ({ children, initialPathname, initialSnapshot }) => {
  const startupPathRef = useRef<string | null>(null);
  if (startupPathRef.current === null) {
    if (typeof initialPathname === 'string' && initialPathname.length > 0) {
      const resolvedInitial = resolveInitialActivePath(initialPathname);
      const legacyTarget = resolveLegacyRedirect(resolvedInitial);
      startupPathRef.current = legacyTarget ?? resolvedInitial;
    } else if (typeof window !== 'undefined') {
      try {
        localStorage.removeItem(LOCAL_STORAGE_KEYS.lastActivePage);
      } catch {
        // Ignore storage access errors
      }
      const resolvedInitial = resolveInitialActivePath(window.location.pathname || '/');
      const legacyTarget = resolveLegacyRedirect(resolvedInitial);
      startupPathRef.current = legacyTarget ?? resolvedInitial;
    } else {
      startupPathRef.current = DEFAULT_HOME_PATH;
    }
  }
  const [pathname, setPathname] = useState<string>(startupPathRef.current);
  const historyRef = useRef<InAppHistoryState>(createInitialHistory(startupPathRef.current));
  const activatingAdminRef = useRef(false);
  const [isExpandedSearch, setExpandedSearch] = useState(false);
  const [isFullscreenViewer, setFullscreenViewer] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  // Initialize deterministic defaults for SSR, then hydrate persisted browser preferences in useEffect
  const [settings, setSettings] = useState<StoreSettings>({
    theme: 'system',
    wifiOnlyHint: false,
    autoCheckUpdates: true,
  });
  const [storageHydrated, setStorageHydrated] = useState(false);
  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(false);

  useEffect(() => {
    try {
      localStorage.removeItem(LOCAL_STORAGE_KEYS.lastActivePage);
    } catch {
      // Ignore storage access errors
    }
    const storedSettings = readJson<StoreSettings>(LOCAL_STORAGE_KEYS.settings, {
      theme: 'system',
      wifiOnlyHint: false,
      autoCheckUpdates: true,
    });
    setSettings(storedSettings);
    setGuestDownloads(readJson<DownloadRecord[]>(LOCAL_STORAGE_KEYS.guestDownloads, []));
    setRecentSearches(readJson<string[]>(LOCAL_STORAGE_KEYS.recentSearches, []));
    setPendingAuthEmailState(readSessionJson<string>(SESSION_STORAGE_KEYS.pendingAuthEmail, ''));
    setPendingOtpChallengeState(
      readSessionJson<UserOtpChallenge | null>(SESSION_STORAGE_KEYS.pendingOtpChallenge, null)
    );
    setPendingIntendedActionState(
      readSessionJson<PendingIntendedAction | null>(SESSION_STORAGE_KEYS.intendedAction, null)
    );
    lastStorefrontPathRef.current = sanitizeInternalPath(
      readSessionJson<string>(SESSION_STORAGE_KEYS.lastStorefrontPath, DEFAULT_HOME_PATH),
      DEFAULT_HOME_PATH
    );
    if (typeof window !== 'undefined' && window.matchMedia) {
      setSystemPrefersDark(window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    setStorageHydrated(true);
  }, []);

  useEffect(() => {
    if (!window.matchMedia) return;
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = (e: MediaQueryListEvent) => setSystemPrefersDark(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  const resolvedTheme: 'dark' | 'light' =
    settings.theme === 'system' ? (systemPrefersDark ? 'dark' : 'light') : settings.theme;

  useEffect(() => {
    if (!storageHydrated) return;
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    writeJson(LOCAL_STORAGE_KEYS.settings, settings);
  }, [settings, storageHydrated]);

  const hasInitialProducts = Boolean(initialSnapshot?.products);
  const hasInitialConfig = Boolean(initialSnapshot?.storeConfig);

  // Real Supabase-backed Catalog & Collections (seeded from Next.js SSR snapshot when available)
  const [products, setProducts] = useState<Product[]>(() => initialSnapshot?.products ?? []);
  const productsRef = useRef<Product[]>(initialSnapshot?.products ?? []);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);
  const [productRatings, setProductRatings] = useState<Record<string, ProductRatingSummary>>({});
  const [collections, setCollections] = useState<StoreCollection[]>([]);
  const [categoryConfig, setCategoryConfig] = useState<CategoryFilterConfigMap>(
    () => initialSnapshot?.categoryConfig ?? EMPTY_CATEGORY_FILTERS
  );
  const [categoryFilters, setCategoryFilters] = useState<Record<ProductCategory, string>>({
    apps: 'For You',
    games: 'For You',
    books: 'For You',
    assets: 'For You',
  });
  const [catalogLoading, setCatalogLoading] = useState(!hasInitialProducts);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // Platform config, Legal docs & FAQ
  const [storeConfig, setStoreConfig] = useState<StoreSystemConfig>(
    () => initialSnapshot?.storeConfig ?? DEFAULT_STORE_SYSTEM_CONFIG
  );
  const [legalDocs, setLegalDocs] = useState<
    Partial<Record<'legal_terms' | 'legal_privacy', LegalDocument>>
  >(() => initialSnapshot?.legalDocs ?? {});
  const [faqItems, setFaqItems] = useState<FaqItem[]>(() => initialSnapshot?.faqItems ?? []);
  const [publicConfigLoading, setPublicConfigLoading] = useState(!hasInitialConfig);

  // User & Auth state
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminSessionVerified, setAdminSessionVerified] = useState(false);
  const [pendingAdminSecurity, setPendingAdminSecurity] = useState<AdminSecurityChallenge | null>(
    null
  );
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminActivityLog[]>([]);

  // User library state (no hardcoded fake search terms)
  const [guestDownloads, setGuestDownloads] = useState<DownloadRecord[]>([]);
  const [userDownloads, setUserDownloads] = useState<DownloadRecord[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [activeDownloads, setActiveDownloads] = useState<Record<string, number>>({});
  const downloadControllersRef = useRef<Record<string, AbortController>>({});
  const canceledDownloadsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!storageHydrated) return;
    writeJson(LOCAL_STORAGE_KEYS.guestDownloads, guestDownloads);
  }, [guestDownloads, storageHydrated]);

  useEffect(() => {
    if (!storageHydrated) return;
    writeJson(LOCAL_STORAGE_KEYS.recentSearches, recentSearches);
  }, [recentSearches, storageHydrated]);

  const downloads = useMemo(
    () => (currentUser ? userDownloads : guestDownloads),
    [currentUser, userDownloads, guestDownloads]
  );

  const [searchState, setSearchState] = useState<SavedSearchState>({
    query: '',
    filters: {
      category: 'all',
      sortBy: 'relevance',
      pricing: 'all',
      format: 'all',
    },
    scrollY: 0,
  });

  const [pendingAuthEmail, setPendingAuthEmailState] = useState<string>('');
  const [pendingOtpChallenge, setPendingOtpChallengeState] = useState<UserOtpChallenge | null>(null);
  const [pendingIntendedAction, setPendingIntendedActionState] =
    useState<PendingIntendedAction | null>(null);
  const lastStorefrontPathRef = useRef<string>(DEFAULT_HOME_PATH);

  const setPendingAuthEmail = useCallback((email: string) => {
    const clean = email.trim().toLowerCase();
    setPendingAuthEmailState(clean);
    writeSessionJson(SESSION_STORAGE_KEYS.pendingAuthEmail, clean || null);
  }, []);

  const setPendingOtpChallenge = useCallback((challenge: UserOtpChallenge | null) => {
    setPendingOtpChallengeState(challenge);
    writeSessionJson(SESSION_STORAGE_KEYS.pendingOtpChallenge, challenge);
  }, []);

  const setPendingIntendedAction = useCallback((action: PendingIntendedAction | null) => {
    if (!action) {
      setPendingIntendedActionState(null);
      writeSessionJson(SESSION_STORAGE_KEYS.intendedAction, null);
      return;
    }
    const sanitized: PendingIntendedAction = {
      ...action,
      returnPath: sanitizeInternalPath(action.returnPath, DEFAULT_HOME_PATH),
    };
    setPendingIntendedActionState(sanitized);
    writeSessionJson(SESSION_STORAGE_KEYS.intendedAction, sanitized);
  }, []);

  const clearPendingIntendedAction = useCallback(() => {
    setPendingIntendedAction(null);
  }, [setPendingIntendedAction]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const reloadPublicConfig = useCallback(async () => {
    setPublicConfigLoading(true);
    try {
      const [cfgRowsRes, faqRes] = await Promise.all([
        supabase
          .from('store_config')
          .select('key, value')
          .in('key', ['store_settings', 'legal_terms', 'legal_privacy']),
        supabase
          .from('faq_items')
          .select('id, category, question, answer, display_order, is_published, created_at, updated_at')
          .order('display_order', { ascending: true })
          .order('created_at', { ascending: true }),
      ]);

      if (!cfgRowsRes.error && Array.isArray(cfgRowsRes.data)) {
        const nextDocs: Partial<Record<'legal_terms' | 'legal_privacy', LegalDocument>> = {};
        for (const row of cfgRowsRes.data as Array<{ key: string; value: unknown }>) {
          if (row.key === 'store_settings') {
            setStoreConfig(normalizeStoreConfig(row.value as Record<string, unknown>));
          } else if (row.key === 'legal_terms' || row.key === 'legal_privacy') {
            const normalized = normalizeLegalDocument(row.key, row.value);
            if (normalized) {
              nextDocs[row.key] = normalized;
            }
          }
        }
        setLegalDocs(nextDocs);
      }

      if (!faqRes.error && Array.isArray(faqRes.data)) {
        setFaqItems(
          (faqRes.data as Array<{
            id: string;
            category: string;
            question: string;
            answer: string;
            display_order: number;
            is_published: boolean;
            created_at?: string;
            updated_at?: string;
          }>).map((r) => ({
            id: r.id,
            category: r.category as FaqCategory,
            question: r.question,
            answer: r.answer,
            sortOrder: toFiniteNumber(r.display_order, 0),
            isPublished: r.is_published !== false,
            createdAt: r.created_at,
            updatedAt: r.updated_at,
          }))
        );
      }
    } catch {
      // Keep current safe defaults if temporarily unreachable
    } finally {
      setPublicConfigLoading(false);
    }
  }, []);

  const loadCatalogFromSupabase = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [prodRes, colRes, cfgRes, catRes, revRes] = await Promise.all([
        supabase.from('products').select('*').order('updated_at', { ascending: false }),
        supabase
          .from('collections')
          .select('*')
          .order('display_order', { ascending: true }),
        supabase.from('store_config').select('value').eq('key', 'category_filters').maybeSingle(),
        supabase
          .from('product_categories')
          .select('product_type, name, is_visible, status')
          .order('display_order', { ascending: true }),
        supabase
          .from('product_reviews')
          .select('product_id, rating')
          .eq('status', 'published'),
      ]);

      if (prodRes.error) {
        setCatalogError(prodRes.error.message);
        setProducts([]);
      } else {
        setProducts(((prodRes.data ?? []) as ProductRow[]).map(mapRowToProduct));
      }

      if (!revRes.error && Array.isArray(revRes.data)) {
        const totals: Record<string, { sum: number; count: number }> = {};
        for (const row of revRes.data as Array<{ product_id: string; rating: number }>) {
          if (!row.product_id) continue;
          const val = toFiniteNumber(row.rating, Number.NaN);
          if (!Number.isFinite(val) || val <= 0) continue;
          if (!totals[row.product_id]) {
            totals[row.product_id] = { sum: 0, count: 0 };
          }
          totals[row.product_id].sum += val;
          totals[row.product_id].count += 1;
        }
        const computed: Record<string, ProductRatingSummary> = {};
        Object.entries(totals).forEach(([pid, entry]) => {
          computed[pid] = {
            average: entry.count > 0 ? entry.sum / entry.count : 0,
            count: entry.count,
          };
        });
        setProductRatings(computed);
      }

      if (!colRes.error && Array.isArray(colRes.data)) {
        setCollections((colRes.data as CollectionRow[]).map(mapRowToCollection));
      } else if (colRes.error) {
        setCollections([]);
      }

      const hiddenByType: Record<ProductCategory, Set<string>> = {
        apps: new Set(),
        games: new Set(),
        books: new Set(),
        assets: new Set(),
      };

      const categoryRows =
        !catRes.error && Array.isArray(catRes.data)
          ? (catRes.data as Array<{
              product_type: ProductCategory;
              name: string;
              is_visible?: boolean;
              status?: string;
            }>)
          : [];

      for (const row of categoryRows) {
        if (row.is_visible === false || row.status === 'hidden') {
          hiddenByType[row.product_type]?.add(row.name.trim().toLowerCase());
        }
      }

      const mergedFilters: CategoryFilterConfigMap = {
        apps: [],
        games: [],
        books: [],
        assets: [],
      };

      if (!cfgRes.error && cfgRes.data?.value) {
        const stored = cfgRes.data.value as Partial<CategoryFilterConfigMap>;
        (['apps', 'games', 'books', 'assets'] as const).forEach((type) => {
          if (Array.isArray(stored[type])) {
            const seen = new Set<string>();
            const cleaned: string[] = [];
            for (const raw of stored[type]!) {
              const name = typeof raw === 'string' ? raw.trim() : '';
              const key = name.toLowerCase();
              if (!name || seen.has(key) || hiddenByType[type].has(key)) continue;
              seen.add(key);
              cleaned.push(name);
            }
            mergedFilters[type] = cleaned;
          }
        });
      }

      for (const row of categoryRows) {
        if (row.is_visible === false || row.status === 'hidden') continue;
        const name = row.name?.trim();
        const list = mergedFilters[row.product_type];
        if (name && list && !list.some((item) => item.toLowerCase() === name.toLowerCase())) {
          list.push(name);
        }
      }

      setCategoryConfig(mergedFilters);
    } catch {
      setCatalogError('Unable to reach Cloud Store catalog.');
      setProducts([]);
      setCollections([]);
      setCategoryConfig(EMPTY_CATEGORY_FILTERS);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const syncUserSessionData = useCallback(
    async (
      authUser: SupabaseAuthUser | null,
      accessTokenOverride?: string
    ): Promise<{ isAdmin: boolean; verified: boolean; profileCompleted: boolean }> => {
      if (!authUser) {
        setCurrentUser(null);
        setAdminSessionVerified(false);
        setPendingAdminSecurity(null);
        setUsers([]);
        setUserDownloads([]);
        setPurchases([]);
        setWishlistIds([]);
        setAdminLogs([]);
        return { isAdmin: false, verified: false, profileCompleted: false };
      }

      try {
        const { data: profileRow } = await supabase
          .from('profiles')
          .select('*')
          .eq('id', authUser.id)
          .maybeSingle();

        const userAccount = profileRow
          ? mapRowToUser(profileRow as ProfileRow)
          : buildFallbackUser(authUser);

        if (userAccount.role !== 'admin' && userAccount.status === 'suspended') {
          await supabase.auth.signOut();
          setCurrentUser(null);
          setAdminSessionVerified(false);
          setPendingAdminSecurity(null);
          showToast(
            userAccount.statusReason
              ? `Account suspended: ${userAccount.statusReason}`
              : 'This account has been suspended by an administrator.'
          );
          return { isAdmin: false, verified: false, profileCompleted: false };
        }

        if (userAccount.role === 'admin') {
          const accessToken =
            accessTokenOverride ?? (await supabase.auth.getSession()).data.session?.access_token;
          const statusRes = accessToken
            ? await callAdminOtpEndpoint(accessToken, { action: 'status' })
            : { ok: false, status: 401, isAdmin: false, verified: false };

          if (!statusRes.ok || !statusRes.isAdmin || !statusRes.verified) {
            setCurrentUser(null);
            setAdminSessionVerified(false);
            setUsers([]);
            setUserDownloads([]);
            setPurchases([]);
            setWishlistIds([]);
            setAdminLogs([]);
            setPendingAdminSecurity(null);
            return { isAdmin: true, verified: false, profileCompleted: true };
          }

          setAdminSessionVerified(true);
          setPendingAdminSecurity(null);
          setCurrentUser(userAccount);
        } else {
          setAdminSessionVerified(false);
          setPendingAdminSecurity(null);
          setCurrentUser(userAccount);
        }

        const [dlRes, purRes, wishRes, settingsRes] = await Promise.all([
          supabase
            .from('downloads')
            .select('*')
            .eq('user_id', authUser.id)
            .order('downloaded_at', { ascending: false }),
          supabase
            .from('purchases')
            .select('*')
            .eq('user_id', authUser.id)
            .order('purchased_at', { ascending: false }),
          supabase.from('wishlists').select('product_id').eq('user_id', authUser.id),
          supabase
            .from('user_settings')
            .select('*')
            .eq('user_id', authUser.id)
            .maybeSingle(),
        ]);

        if (!dlRes.error && Array.isArray(dlRes.data)) {
          setUserDownloads((dlRes.data as DownloadRow[]).map(mapRowToDownload));
        }
        if (!purRes.error && Array.isArray(purRes.data)) {
          setPurchases((purRes.data as PurchaseRow[]).map(mapRowToPurchase));
        }
        if (!wishRes.error && Array.isArray(wishRes.data)) {
          setWishlistIds(
            (wishRes.data as Array<{ product_id: string }>).map((w) => w.product_id)
          );
        }
        if (!settingsRes.error && settingsRes.data) {
          const row = settingsRes.data as UserSettingsRow;
          setSettings(mapRowToSettings(row));
          if (Array.isArray(row.recent_searches) && row.recent_searches.length > 0) {
            setRecentSearches(row.recent_searches);
          }
        }

        if (userAccount.role === 'admin') {
          const [allProfilesRes, logsRes] = await Promise.all([
            supabase.from('profiles').select('*').order('created_at', { ascending: false }),
            supabase
              .from('admin_logs')
              .select('*')
              .order('timestamp', { ascending: false })
              .limit(50),
          ]);
          if (!allProfilesRes.error && Array.isArray(allProfilesRes.data)) {
            setUsers((allProfilesRes.data as ProfileRow[]).map(mapRowToUser));
          } else {
            setUsers([userAccount]);
          }
          if (!logsRes.error && Array.isArray(logsRes.data)) {
            setAdminLogs((logsRes.data as AdminLogRow[]).map(mapRowToAdminLog));
          }
          await Promise.all([loadCatalogFromSupabase(), reloadPublicConfig()]);
          return { isAdmin: true, verified: true, profileCompleted: true };
        } else {
          setUsers([userAccount]);
          setAdminLogs([]);
          return {
            isAdmin: false,
            verified: true,
            profileCompleted: Boolean(userAccount.profileCompleted),
          };
        }
      } catch {
        setCurrentUser(null);
        setAdminSessionVerified(false);
        return { isAdmin: false, verified: false, profileCompleted: false };
      }
    },
    [loadCatalogFromSupabase, reloadPublicConfig, setPendingAuthEmail, showToast]
  );

  const finalizingOAuthRef = useRef(false);
  const consumedInitialOAuthRef = useRef(false);
  const handledOAuthUserIdRef = useRef<string | null>(null);

  const startAdminSecurityChallenge = useCallback(
    async (session: { access_token: string; user: SupabaseAuthUser }) => {
      const otpRes = await callAdminOtpEndpoint(session.access_token, { action: 'issue' });
      setPendingAdminSecurity({
        email: session.user.email ?? '',
        expiresAt: toFiniteNumber(otpRes.expiresAt, Date.now() + 5 * 60 * 1000),
        resendAvailableAt: toFiniteNumber(otpRes.resendAvailableAt, Date.now() + 30 * 1000),
        attemptsRemaining: Math.max(0, Math.round(toFiniteNumber(otpRes.attemptsRemaining, 5))),
        initialError: otpRes.ok ? null : otpRes.error || null,
      });
      historyRef.current = replaceHistoryEntry(historyRef.current, '/auth/security');
      window.history.replaceState({ heavenIdx: historyRef.current.index }, '', '/auth/security');
      setPathname('/auth/security');
      if (otpRes.ok) {
        showToast('8-digit Admin security code sent to your email.');
      }
    },
    [showToast]
  );

  const finalizeOAuthReturn = useCallback(
    async (session: { access_token: string; user: SupabaseAuthUser } | null) => {
      if (!session) return false;
      if (finalizingOAuthRef.current) return true;
      const rawPending = readJson<{ startedAt?: number; termsAccepted?: boolean } | null>(
        LOCAL_STORAGE_KEYS.oauthPending,
        null
      );
      const pendingIsFresh =
        Boolean(rawPending) &&
        typeof rawPending?.startedAt === 'number' &&
        Date.now() - rawPending.startedAt <= OAUTH_PENDING_MAX_AGE_MS;
      const pending = pendingIsFresh ? rawPending : null;
      if (rawPending && !pendingIsFresh) {
        writeJson(LOCAL_STORAGE_KEYS.oauthPending, null);
      }

      const hasInitialUrlOAuth = INITIAL_URL_HAS_OAUTH_PARAMS && !consumedInitialOAuthRef.current;
      const liveUrlHasOAuthParams =
        typeof window !== 'undefined' &&
        (window.location.search.includes('code=') ||
          window.location.hash.includes('access_token=') ||
          window.location.hash.includes('refresh_token='));
      const onAuthEntry =
        typeof window !== 'undefined' &&
        normalizePathname(window.location.pathname || '/') === '/auth';
      const hasGoogleProvider =
        session.user.app_metadata?.provider === 'google' ||
        (Array.isArray(session.user.app_metadata?.providers) &&
          session.user.app_metadata.providers.includes('google')) ||
        (Array.isArray(session.user.identities) &&
          session.user.identities.some((identity) => identity.provider === 'google'));
      const isReturningOnAuthEntry =
        onAuthEntry && hasGoogleProvider && handledOAuthUserIdRef.current !== session.user.id;

      if (!pending && !hasInitialUrlOAuth && !liveUrlHasOAuthParams && !isReturningOnAuthEntry) {
        return false;
      }

      finalizingOAuthRef.current = true;
      consumedInitialOAuthRef.current = true;
      handledOAuthUserIdRef.current = session.user.id;
      writeJson(LOCAL_STORAGE_KEYS.oauthPending, null);

      try {
        const ensureRes = await callUserOtpEndpoint<{
          profileCompleted?: boolean;
          isAdmin?: boolean;
          email?: string;
          code?: string;
        }>(
          {
            action: 'ensure_oauth_profile',
            termsAccepted: pending?.termsAccepted !== false,
          },
          session.access_token
        );

        // Strip OAuth callback parameters (?code= / #access_token=) from URL bar cleanly
        if (typeof window !== 'undefined' && (window.location.search || window.location.hash)) {
          const cleanPath = normalizePathname(window.location.pathname || '/auth');
          window.history.replaceState(window.history.state, '', cleanPath);
        }

        if (!ensureRes.ok) {
          handledOAuthUserIdRef.current = null;
          await supabase.auth.signOut();
          setCurrentUser(null);
          setAdminSessionVerified(false);
          setPendingAdminSecurity(null);
          showToast(ensureRes.data.error || 'Could not complete Google sign-in.');
          return true;
        }

        const savedAction = readSessionJson<PendingIntendedAction | null>(
          SESSION_STORAGE_KEYS.intendedAction,
          null
        );
        const nextRoute = sanitizeInternalPath(savedAction?.returnPath, DEFAULT_HOME_PATH);

        const syncRes = await syncUserSessionData(session.user, session.access_token);

        // Authorized admins who sign in via Google must still pass Admin 2FA email OTP
        if (syncRes.isAdmin && !syncRes.verified) {
          await startAdminSecurityChallenge(session);
          return true;
        }

        if (!syncRes.isAdmin && !syncRes.profileCompleted && !ensureRes.data.profileCompleted) {
          historyRef.current = replaceHistoryEntry(historyRef.current, '/auth/getting-started');
          window.history.replaceState(
            { heavenIdx: historyRef.current.index },
            '',
            '/auth/getting-started'
          );
          setPathname('/auth/getting-started');
          return true;
        }

        if (savedAction) {
          clearPendingIntendedAction();
        }
        historyRef.current = replaceHistoryEntry(historyRef.current, nextRoute);
        window.history.replaceState({ heavenIdx: historyRef.current.index }, '', nextRoute);
        setPathname(nextRoute);
        showToast('Signed in with Google.');
        return true;
      } finally {
        finalizingOAuthRef.current = false;
      }
    },
    [clearPendingIntendedAction, showToast, startAdminSecurityChallenge, syncUserSessionData]
  );

  useEffect(() => {
    let active = true;
    const deferredTimers: number[] = [];
    const schedule = (fn: () => void) => {
      const id = window.setTimeout(() => {
        if (active) fn();
      }, 0);
      deferredTimers.push(id);
    };

    if (hasInitialProducts && hasInitialConfig) {
      const refreshTimer = window.setTimeout(() => {
        if (!active) return;
        loadCatalogFromSupabase();
        reloadPublicConfig();
      }, 4000);
      deferredTimers.push(refreshTimer);
    } else {
      loadCatalogFromSupabase();
      reloadPublicConfig();
    }

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const session = data.session ?? null;
        const handledOAuth = await finalizeOAuthReturn(session);
        if (!handledOAuth) {
          const syncRes = await syncUserSessionData(
            session?.user ?? null,
            session?.access_token
          );
          if (
            active &&
            session &&
            syncRes.isAdmin &&
            !syncRes.verified &&
            normalizePathname(window.location.pathname || '/') === '/auth'
          ) {
            await startAdminSecurityChallenge(session);
          }
        }
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        historyRef.current = replaceHistoryEntry(historyRef.current, '/auth');
        window.history.replaceState({ heavenIdx: historyRef.current.index }, '', '/auth');
        setPathname('/auth');
        return;
      }
      if (event === 'SIGNED_OUT') {
        handledOAuthUserIdRef.current = null;
        schedule(() => {
          void syncUserSessionData(null);
        });
        return;
      }
      if (activatingAdminRef.current) {
        return;
      }
      // Defer async Supabase work outside the auth callback to prevent GoTrueClient lock deadlocks.
      if ((event === 'SIGNED_IN' || event === 'INITIAL_SESSION') && session) {
        schedule(() => {
          void finalizeOAuthReturn(session).then(async (handled) => {
            if (!handled && active) {
              const syncRes = await syncUserSessionData(session.user, session.access_token);
              if (
                active &&
                syncRes.isAdmin &&
                !syncRes.verified &&
                normalizePathname(window.location.pathname || '/') === '/auth'
              ) {
                await startAdminSecurityChallenge(session);
              }
            }
          });
        });
        return;
      }
      schedule(() => {
        void syncUserSessionData(session?.user ?? null, session?.access_token);
      });
    });

    return () => {
      active = false;
      for (const id of deferredTimers) {
        window.clearTimeout(id);
      }
      authListener.subscription.unsubscribe();
    };
  }, [
    finalizeOAuthReturn,
    loadCatalogFromSupabase,
    reloadPublicConfig,
    startAdminSecurityChallenge,
    syncUserSessionData,
  ]);

  useEffect(() => {
    const initialPath = startupPathRef.current ?? DEFAULT_HOME_PATH;
    const browserPath = normalizePathname(window.location.pathname || '/');
    const currentState = window.history.state as { heavenIdx?: number } | null;

    if (
      initialPath === browserPath &&
      typeof currentState?.heavenIdx === 'number' &&
      currentState.heavenIdx > 0
    ) {
      const idx = currentState.heavenIdx;
      const seededEntries = Array.from({ length: idx + 1 }, (_, i) =>
        i === idx ? initialPath : DEFAULT_HOME_PATH
      );
      historyRef.current = { entries: seededEntries, index: idx };
    } else {
      historyRef.current = createInitialHistory(initialPath);
      const nextUrl =
        initialPath !== browserPath
          ? initialPath
          : window.location.pathname + window.location.search + window.location.hash;
      window.history.replaceState({ ...(currentState ?? {}), heavenIdx: 0 }, '', nextUrl);
    }

    const onPopState = (event: PopStateEvent) => {
      const rawNext = normalizePathname(window.location.pathname || '/');
      const next = rawNext === '/' ? DEFAULT_HOME_PATH : rawNext;
      const popState = event.state as { heavenIdx?: number } | null;
      historyRef.current = syncPopHistoryEntry(
        historyRef.current,
        next,
        typeof popState?.heavenIdx === 'number' ? popState.heavenIdx : undefined
      );
      setPathname(next);
      setExpandedSearch(false);
      setFullscreenViewer(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    if (!isAuthPath(pathname) && !pathname.startsWith('/security')) {
      const safe = sanitizeInternalPath(pathname, DEFAULT_HOME_PATH);
      lastStorefrontPathRef.current = safe;
      writeSessionJson(SESSION_STORAGE_KEYS.lastStorefrontPath, safe);
    }
  }, [pathname]);

  const navigate = useCallback(
    (to: string, opts?: { replace?: boolean }) => {
      const rawTarget = normalizePathname(to);
      const target = rawTarget === '/' ? DEFAULT_HOME_PATH : rawTarget;
      if (target === pathname) {
        if (target !== '/search/results') {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
        return;
      }
      if (opts?.replace) {
        historyRef.current = replaceHistoryEntry(historyRef.current, target);
        window.history.replaceState({ heavenIdx: historyRef.current.index }, '', target);
      } else {
        const pushed = pushHistoryEntry(historyRef.current, target);
        if (pushed.changed) {
          historyRef.current = pushed.state;
          window.history.pushState({ heavenIdx: pushed.state.index }, '', target);
        }
      }
      setPathname(target);
      setExpandedSearch(false);
      setFullscreenViewer(false);
      if (target === '/search/results') {
        window.requestAnimationFrame(() => {
          window.scrollTo({ top: searchState.scrollY, behavior: 'auto' });
        });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    },
    [pathname, searchState.scrollY]
  );

  const requestAuthRedirect = useCallback(
    (action?: PendingIntendedAction) => {
      const returnPath = sanitizeInternalPath(action?.returnPath ?? pathname, DEFAULT_HOME_PATH);
      setPendingIntendedAction({
        returnPath,
        actionType: action?.actionType ?? 'navigate',
        productId: action?.productId,
      });
      navigate('/auth');
    },
    [navigate, pathname, setPendingIntendedAction]
  );

  const goBack = useCallback(
    (arg?: GoBackArg) => {
      const opts: GoBackOptions | undefined =
        typeof arg === 'string'
          ? { fallback: arg }
          : arg &&
            typeof arg === 'object' &&
            !('nativeEvent' in arg) &&
            ('fallback' in arg || 'preferTarget' in arg)
          ? arg
          : undefined;

      // Deterministic auth back behavior so repeated Back taps never loop
      if (pathname === '/auth') {
        const target = sanitizeInternalPath(
          opts?.preferTarget ?? opts?.fallback ?? pendingIntendedAction?.returnPath ?? lastStorefrontPathRef.current,
          DEFAULT_HOME_PATH
        );
        navigate(target, { replace: true });
        return;
      }
      if (pathname === '/auth/verify') {
        navigate('/auth', { replace: true });
        return;
      }
      if (pathname === '/auth/getting-started') {
        navigate('/auth/verify', { replace: true });
        return;
      }
      if (pathname === '/auth/security') {
        navigate('/auth', { replace: true });
        return;
      }

      let productCategory: string | undefined;
      const parsedRoute = parseProductRoute(pathname);
      if (parsedRoute) {
        const needle = parsedRoute.identifier.trim().toUpperCase();
        productCategory = products.find(
          (p) =>
            p.id === parsedRoute.identifier ||
            p.slug === parsedRoute.identifier ||
            (p.productCode && p.productCode.trim().toUpperCase() === needle) ||
            getProductPid(p) === needle
        )?.category;
      }

      const action = resolveBackAction(historyRef.current, pathname, {
        fallback: opts?.fallback,
        preferTarget: opts?.preferTarget,
        productCategory,
      });

      if (action.type === 'history-back') {
        const prevIndex = Math.max(0, historyRef.current.index - 1);
        const prevPath = normalizePathname(
          historyRef.current.entries[prevIndex] ?? action.target
        );
        historyRef.current = {
          entries: historyRef.current.entries.slice(0, prevIndex + 1),
          index: prevIndex,
        };
        window.history.replaceState({ heavenIdx: prevIndex }, '', prevPath);
        setPathname(prevPath);
        setExpandedSearch(false);
        setFullscreenViewer(false);
        if (prevPath === '/search/results') {
          window.requestAnimationFrame(() => {
            window.scrollTo({ top: searchState.scrollY, behavior: 'auto' });
          });
        } else {
          window.scrollTo({ top: 0, behavior: 'auto' });
        }
        return;
      }

      navigate(action.target, { replace: action.replace });
    },
    [navigate, pathname, pendingIntendedAction?.returnPath, products, searchState.scrollY]
  );

  const persistUserSettings = useCallback(
    (nextSettings: StoreSettings, nextSearches: string[]) => {
      if (!currentUser) return;
      supabase
        .from('user_settings')
        .upsert(
          {
            user_id: currentUser.id,
            theme: nextSettings.theme,
            wifi_only_hint: nextSettings.wifiOnlyHint,
            auto_check_updates: nextSettings.autoCheckUpdates,
            recent_searches: nextSearches,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'user_id' }
        )
        .then(() => {});
    },
    [currentUser]
  );

  const setTheme = useCallback(
    (theme: ThemePreference) => {
      setSettings((prev) => {
        const next = { ...prev, theme };
        persistUserSettings(next, recentSearches);
        return next;
      });
    },
    [persistUserSettings, recentSearches]
  );

  const updateSettings = useCallback(
    (partial: Partial<StoreSettings>) => {
      setSettings((prev) => {
        const next = { ...prev, ...partial };
        persistUserSettings(next, recentSearches);
        return next;
      });
    },
    [persistUserSettings, recentSearches]
  );

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === 'published'),
    [products]
  );

  const reloadCatalog = useCallback(() => {
    loadCatalogFromSupabase();
  }, [loadCatalogFromSupabase]);

  const setCategoryFilter = useCallback((category: ProductCategory, filter: string) => {
    setCategoryFilters((prev) => ({ ...prev, [category]: filter }));
  }, []);

  const updateCategoryConfig = useCallback(
    (category: ProductCategory, filters: string[]) => {
      setCategoryConfig((prev) => {
        const next = {
          ...prev,
          [category]: filters,
        };
        if (currentUser?.role === 'admin' && adminSessionVerified) {
          supabase
            .from('store_config')
            .upsert(
              {
                key: 'category_filters',
                value: next,
                updated_at: new Date().toISOString(),
              },
              { onConflict: 'key' }
            )
            .then(() => {});
        }
        return next;
      });
    },
    [adminSessionVerified, currentUser]
  );

  const getProductById = useCallback(
    (idOrSlug: string) => {
      const trimmed = idOrSlug.trim();
      const lower = trimmed.toLowerCase();
      const upper = trimmed.toUpperCase();
      return products.find(
        (p) =>
          p.id === trimmed ||
          p.slug.toLowerCase() === lower ||
          getProductSlug(p) === lower ||
          (p.productCode && p.productCode.trim().toUpperCase() === upper) ||
          getProductPid(p) === upper
      );
    },
    [products]
  );

  const addRecentSearch = useCallback(
    (q: string) => {
      setRecentSearches((prev) => {
        const next = normalizeSearchHistory(prev, q);
        persistUserSettings(settings, next);
        return next;
      });
    },
    [persistUserSettings, settings]
  );

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
    persistUserSettings(settings, []);
  }, [persistUserSettings, settings]);

  // Real direct-in-app streaming download via Supabase Edge Function -> Google Drive
  const triggerDownload = useCallback(
    async (product: Product, versionOverride?: string) => {
      if (storeConfig.maintenanceMode && !adminSessionVerified) {
        showToast('Cloud Store is temporarily undergoing maintenance.');
        return;
      }

      if (product.priceCents > 0) {
        if (!currentUser && !adminSessionVerified) {
          showToast('Sign in to access paid products.');
          requestAuthRedirect({
            returnPath: getProductPath(product),
            actionType: 'purchase',
            productId: product.id,
          });
          return;
        }
        const owned = purchases.some((p) => p.productId === product.id);
        if (!owned && !adminSessionVerified) {
          showToast('Purchase verification required before downloading paid products.');
          return;
        }
      } else if (!storeConfig.allowGuestDownloads && !currentUser && !adminSessionVerified) {
        showToast('Sign in to download this product.');
        requestAuthRedirect({
          returnPath: getProductPath(product),
          actionType: 'download',
          productId: product.id,
        });
        return;
      }

      if (!product.downloadAvailable) {
        showToast('Download package has not been uploaded yet for this product.');
        return;
      }

      if (activeDownloads[product.id] !== undefined || downloadControllersRef.current[product.id]) {
        return;
      }
      const uid = currentUser?.id ?? 'guest';
      const controller = new AbortController();
      downloadControllersRef.current[product.id] = controller;
      canceledDownloadsRef.current.delete(product.id);

      setActiveDownloads((prev) => ({ ...prev, [product.id]: 0 }));
      let completedCleanly = false;

      try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (controller.signal.aborted) {
          throw new DOMException('Download canceled', 'AbortError');
        }
        const accessToken = sessionData.session?.access_token;
        const headers: Record<string, string> = {
          apikey: SUPABASE_LINK_CONFIG.anonKey,
        };
        if (accessToken) {
          headers.Authorization = `Bearer ${accessToken}`;
        }

        const qs = new URLSearchParams({ productId: product.id });
        if (versionOverride) qs.set('version', versionOverride);

        const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/drive-download?${qs.toString()}`, {
          method: 'GET',
          headers,
          signal: controller.signal,
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Download unavailable (HTTP ${res.status}).`);
        }

        const rawTotalBytes = Number(res.headers.get('content-length') || '0');
        const totalBytes = Number.isFinite(rawTotalBytes) && rawTotalBytes > 0 ? rawTotalBytes : 0;
        const resolvedFileName =
          res.headers.get('x-heaven-filename') ||
          parseFilenameFromDisposition(res.headers.get('content-disposition')) ||
          product.fileName ||
          `${product.slug}-${product.version}`;
        const resolvedVersion = res.headers.get('x-heaven-version') || versionOverride || product.version;
        const mimeType = res.headers.get('content-type') || 'application/octet-stream';

        let rawChunks: Uint8Array[] = [];
        let received = 0;

        if (res.body) {
          const reader = res.body.getReader();
          let lastReportedPct = 0;
          while (true) {
            if (controller.signal.aborted) {
              await reader.cancel().catch(() => {});
              throw new DOMException('Download canceled', 'AbortError');
            }
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              rawChunks.push(value);
              received += value.length;
              const pct =
                totalBytes > 0
                  ? Math.min(99, Math.max(0, Math.round((received / totalBytes) * 100)))
                  : Math.min(95, Math.round(rawChunks.length * 4));
              if (pct !== lastReportedPct) {
                lastReportedPct = pct;
                setActiveDownloads((prev) =>
                  prev[product.id] === undefined
                    ? prev
                    : { ...prev, [product.id]: Number.isFinite(pct) ? pct : lastReportedPct }
                );
              }
            }
          }
        } else {
          const buf = new Uint8Array(await res.arrayBuffer());
          rawChunks = [buf];
          received = buf.byteLength;
        }

        if (controller.signal.aborted) {
          throw new DOMException('Download canceled', 'AbortError');
        }

        const blob = new Blob(rawChunks as BlobPart[], { type: mimeType });
        completedCleanly = true;

        setActiveDownloads((prev) => ({ ...prev, [product.id]: 100 }));

        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = resolvedFileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 2500);

        const record: DownloadRecord = {
          id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          productName: product.name,
          category: product.category,
          version: resolvedVersion,
          fileSize: product.downloadSize,
          fileName: resolvedFileName,
          userId: uid,
          status: 'ready',
          downloadedAt: new Date().toISOString(),
        };

        if (currentUser) {
          setUserDownloads((prev) => [record, ...prev]);
          await supabase.from('downloads').insert({
            id: record.id,
            user_id: currentUser.id,
            product_id: record.productId,
            product_name: record.productName,
            category: record.category,
            version: record.version,
            file_size: record.fileSize,
            file_name: record.fileName,
            status: record.status,
            downloaded_at: record.downloadedAt,
          });
        } else {
          setGuestDownloads((prev) => [record, ...prev]);
        }

        showToast(`${product.name} downloaded.`);
      } catch (err) {
        const wasCanceled =
          canceledDownloadsRef.current.has(product.id) ||
          controller.signal.aborted ||
          (err instanceof DOMException && err.name === 'AbortError');

        if (wasCanceled) {
          showToast('Download canceled.');
          return;
        }

        const message = err instanceof Error ? err.message : 'Download failed.';
        const failedRecord: DownloadRecord = {
          id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          productId: product.id,
          productName: product.name,
          category: product.category,
          version: versionOverride || product.version,
          fileSize: product.downloadSize,
          fileName: product.fileName,
          userId: uid,
          status: 'failed',
          downloadedAt: new Date().toISOString(),
        };
        if (currentUser) {
          setUserDownloads((prev) => [failedRecord, ...prev]);
          await supabase.from('downloads').insert({
            id: failedRecord.id,
            user_id: currentUser.id,
            product_id: failedRecord.productId,
            product_name: failedRecord.productName,
            category: failedRecord.category,
            version: failedRecord.version,
            file_size: failedRecord.fileSize,
            file_name: failedRecord.fileName,
            status: 'failed',
            downloaded_at: failedRecord.downloadedAt,
          });
        } else {
          setGuestDownloads((prev) => [failedRecord, ...prev]);
        }
        showToast(message);
      } finally {
        const isStillCurrent = downloadControllersRef.current[product.id] === controller;
        if (isStillCurrent) {
          delete downloadControllersRef.current[product.id];
          canceledDownloadsRef.current.delete(product.id);
        }
        const clear = () => {
          if (downloadControllersRef.current[product.id]) return;
          setActiveDownloads((prev) => {
            if (prev[product.id] === undefined) return prev;
            const copy = { ...prev };
            delete copy[product.id];
            return copy;
          });
        };
        if (completedCleanly) {
          window.setTimeout(clear, 420);
        } else if (!downloadControllersRef.current[product.id]) {
          clear();
        }
      }
    },
    [
      activeDownloads,
      adminSessionVerified,
      currentUser,
      purchases,
      requestAuthRedirect,
      showToast,
      storeConfig.allowGuestDownloads,
      storeConfig.maintenanceMode,
    ]
  );

  const cancelDownload = useCallback((productId: string) => {
    const controller = downloadControllersRef.current[productId];
    canceledDownloadsRef.current.add(productId);
    if (controller) {
      controller.abort();
      delete downloadControllersRef.current[productId];
    }
    setActiveDownloads((prev) => {
      if (prev[productId] === undefined) return prev;
      const copy = { ...prev };
      delete copy[productId];
      return copy;
    });
  }, []);

  const retryDownload = useCallback(
    (record: DownloadRecord) => {
      const product = products.find((p) => p.id === record.productId);
      if (product) {
        triggerDownload(product, record.version);
      }
    },
    [products, triggerDownload]
  );

  const toggleWishlist = useCallback(
    (productId: string) => {
      if (!currentUser) {
        showToast('Sign in to sync your wishlist.');
        return { requiresAuth: true };
      }
      const isAdded = wishlistIds.includes(productId);
      const next = isAdded
        ? wishlistIds.filter((id) => id !== productId)
        : [productId, ...wishlistIds];
      setWishlistIds(next);

      if (isAdded) {
        supabase
          .from('wishlists')
          .delete()
          .eq('user_id', currentUser.id)
          .eq('product_id', productId)
          .then(() => {});
      } else {
        supabase
          .from('wishlists')
          .insert({
            user_id: currentUser.id,
            product_id: productId,
          })
          .then(() => {});
      }

      showToast(isAdded ? 'Removed from Wishlist.' : 'Saved to Wishlist.');
      return { added: !isAdded };
    },
    [currentUser, showToast, wishlistIds]
  );

  // Universal 8-digit Email OTP Auth (server-generated, hashed, single-use)
  const sendUserEmailOtp = useCallback(
    async (email: string, termsAccepted = true) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!validateEmailFormat(cleanEmail)) {
        return { ok: false, error: 'Enter a valid email address.' };
      }

      const res = await callUserOtpEndpoint<{
        requiresConsent?: boolean;
        flow?: 'signin' | 'signup';
        expiresAt?: number;
        resendAvailableAt?: number;
        attemptsRemaining?: number;
      }>({
        action: 'send_otp',
        email: cleanEmail,
        termsAccepted,
      });

      if (!res.ok) {
        if (typeof res.data.resendAvailableAt === 'number') {
          setPendingOtpChallenge({
            email: cleanEmail,
            flow: pendingOtpChallenge?.flow ?? 'signin',
            expiresAt: pendingOtpChallenge?.expiresAt ?? Date.now() + 5 * 60 * 1000,
            resendAvailableAt: res.data.resendAvailableAt,
            attemptsRemaining: pendingOtpChallenge?.attemptsRemaining ?? 5,
          });
        }
        return {
          ok: false,
          error: res.data.error || 'Could not send verification code.',
          resendAvailableAt: res.data.resendAvailableAt,
        };
      }

      setPendingAuthEmail(cleanEmail);

      if (res.data.requiresConsent) {
        return {
          ok: true,
          requiresConsent: true,
          flow: 'signup' as const,
        };
      }

      const flow: 'signin' | 'signup' = res.data.flow === 'signup' ? 'signup' : 'signin';
      const expiresAt = toFiniteNumber(res.data.expiresAt, Date.now() + 5 * 60 * 1000);
      const resendAvailableAt = toFiniteNumber(res.data.resendAvailableAt, Date.now() + 30 * 1000);
      const attemptsRemaining = Math.max(0, Math.round(toFiniteNumber(res.data.attemptsRemaining, 5)));

      setPendingOtpChallenge({
        email: cleanEmail,
        flow,
        expiresAt,
        resendAvailableAt,
        attemptsRemaining,
      });

      return {
        ok: true,
        requiresConsent: false,
        flow,
        expiresAt,
        resendAvailableAt,
        attemptsRemaining,
      };
    },
    [pendingOtpChallenge?.attemptsRemaining, pendingOtpChallenge?.expiresAt, pendingOtpChallenge?.flow, setPendingAuthEmail, setPendingOtpChallenge]
  );

  const verifyUserEmailOtp = useCallback(
    async (email: string, code: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const cleanCode = code.replace(/\D/g, '');
      if (!validateEmailFormat(cleanEmail)) {
        return { ok: false, error: 'Enter a valid email address.' };
      }
      if (!/^\d{8}$/.test(cleanCode)) {
        return { ok: false, error: 'Enter the complete 8-digit verification code.' };
      }

      const res = await callUserOtpEndpoint<{
        hashedToken?: string;
        verificationType?: 'magiclink';
        isNewUser?: boolean;
        profileCompleted?: boolean;
        isAdmin?: boolean;
        adminProofId?: string;
        attemptsRemaining?: number;
      }>({
        action: 'verify_otp',
        email: cleanEmail,
        code: cleanCode,
      });

      if (!res.ok || !res.data.hashedToken) {
        if (typeof res.data.attemptsRemaining === 'number') {
          setPendingOtpChallenge(
            pendingOtpChallenge
              ? { ...pendingOtpChallenge, attemptsRemaining: res.data.attemptsRemaining }
              : null
          );
        }
        return {
          ok: false,
          error: res.data.error || 'Verification failed.',
          code: res.data.code,
          attemptsRemaining: res.data.attemptsRemaining,
        };
      }

      // Single-OTP login for authorized admins: guard onAuthStateChange while establishing
      // the Supabase session and activating admin_verified_sessions in one step.
      const shouldActivateAdmin = Boolean(res.data.isAdmin && res.data.adminProofId);
      if (shouldActivateAdmin) {
        activatingAdminRef.current = true;
      }

      try {
        // Establish a real Supabase Auth session via one-time hashed token
        const { data: otpData, error: otpErr } = await supabase.auth.verifyOtp({
          token_hash: res.data.hashedToken,
          type: 'magiclink',
        });

        if (otpErr || !otpData.user) {
          return {
            ok: false,
            error: otpErr?.message || 'Could not establish a signed-in session. Please try again.',
          };
        }

        if (shouldActivateAdmin && res.data.adminProofId) {
          const accessToken =
            otpData.session?.access_token ??
            (await supabase.auth.getSession()).data.session?.access_token;

          if (!accessToken) {
            await supabase.auth.signOut();
            return {
              ok: false,
              error: 'Could not initialize administrator session. Please try again.',
            };
          }

          const activateRes = await callUserOtpEndpoint<{
            verified?: boolean;
            expiresAt?: number;
          }>(
            {
              action: 'activate_admin_session',
              adminProofId: res.data.adminProofId,
            },
            accessToken
          );

          if (!activateRes.ok || !activateRes.data.verified) {
            await supabase.auth.signOut();
            setCurrentUser(null);
            setAdminSessionVerified(false);
            setPendingAdminSecurity(null);
            return {
              ok: false,
              error:
                activateRes.data.error ||
                'Could not verify administrator session. Please try again.',
            };
          }

          setPendingOtpChallenge(null);
          setPendingAdminSecurity(null);
          setAdminSessionVerified(true);
          activatingAdminRef.current = false;
          await syncUserSessionData(otpData.user);
          clearPendingIntendedAction();
          showToast('Signed in as Administrator.');
          return {
            ok: true,
            isAdmin: true,
            nextRoute: '/security/dashboard',
          };
        }

        setPendingOtpChallenge(null);
        const syncRes = await syncUserSessionData(otpData.user);

        // Fail-closed: if an account has admin role without a verified session, do not enter store as admin
        if (syncRes.isAdmin && !syncRes.verified) {
          await supabase.auth.signOut();
          setCurrentUser(null);
          setAdminSessionVerified(false);
          setPendingAdminSecurity(null);
          return {
            ok: false,
            error: 'Administrator session verification failed. Please request a new code.',
          };
        }

        // Only send newly created or genuinely incomplete non-admin profiles to Getting Started
        if (!syncRes.isAdmin && !res.data.profileCompleted && !syncRes.profileCompleted) {
          return {
            ok: true,
            requiresGettingStarted: true,
            isNewUser: Boolean(res.data.isNewUser),
            nextRoute: '/auth/getting-started',
          };
        }

      const intended = pendingIntendedAction?.returnPath;
      const nextRoute = sanitizeInternalPath(intended, DEFAULT_HOME_PATH);
      if (intended) {
        clearPendingIntendedAction();
      }
      showToast('Signed in to Cloud Store.');
      return {
        ok: true,
        isNewUser: Boolean(res.data.isNewUser),
        nextRoute,
      };
      } finally {
        activatingAdminRef.current = false;
      }
    },
    [
      clearPendingIntendedAction,
      pendingIntendedAction?.returnPath,
      pendingOtpChallenge,
      setPendingOtpChallenge,
      showToast,
      syncUserSessionData,
    ]
  );

  const completeUserProfile = useCallback(
    async (fullName: string, dateOfBirth: string) => {
      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        return { ok: false, error: 'Your session expired. Please verify your email again.' };
      }

      const res = await callUserOtpEndpoint<{
        fullName?: string;
        dateOfBirth?: string;
        profileCompleted?: boolean;
      }>(
        {
          action: 'complete_profile',
          fullName: fullName.trim(),
          dateOfBirth: dateOfBirth.trim(),
        },
        accessToken
      );

      if (!res.ok) {
        return { ok: false, error: res.data.error || 'Could not save your profile.' };
      }

      const { data: userData } = await supabase.auth.getUser();
      await syncUserSessionData(userData.user ?? null);

      const intended = pendingIntendedAction?.returnPath;
      const nextRoute = sanitizeInternalPath(intended, DEFAULT_HOME_PATH);
      if (intended) {
        clearPendingIntendedAction();
      }
      showToast('Welcome to Cloud Store.');
      return { ok: true, nextRoute };
    },
    [clearPendingIntendedAction, pendingIntendedAction?.returnPath, showToast, syncUserSessionData]
  );

  const signInWithGoogle = useCallback(async () => {
    if (typeof window === 'undefined') {
      return { ok: false, error: 'Google sign-in is only available in the browser.' };
    }
    let inIframe = false;
    try {
      inIframe = window.self !== window.top;
    } catch {
      inIframe = true;
    }
    writeJson(LOCAL_STORAGE_KEYS.oauthPending, {
      startedAt: Date.now(),
      termsAccepted: true,
    });
    const redirectTo = `${window.location.origin}/auth`;
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo,
        skipBrowserRedirect: inIframe,
        queryParams: {
          prompt: 'select_account',
        },
      },
    });
    if (error) {
      writeJson(LOCAL_STORAGE_KEYS.oauthPending, null);
      return {
        ok: false,
        error: error.message || 'Could not start Google sign-in. Please try again.',
      };
    }
    if (inIframe) {
      const safeUrl =
        typeof data?.url === 'string' && data.url.startsWith('https://') ? data.url : undefined;
      if (!safeUrl) {
        writeJson(LOCAL_STORAGE_KEYS.oauthPending, null);
        return {
          ok: false,
          error: 'Could not generate Google sign-in link. Please open this site directly.',
        };
      }
      return {
        ok: false,
        oauthUrl: safeUrl,
        error: 'Google sign-in must open in a new browser tab outside this preview frame.',
      };
    }
    return { ok: true };
  }, []);

  const issueAdminOtp = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) {
      return { ok: false, error: 'Sign in with your Administrator account first.' };
    }

    const res = await callAdminOtpEndpoint(accessToken, { action: 'issue' });
    if (!res.ok) {
      setPendingAdminSecurity((prev) =>
        prev
          ? {
              ...prev,
              expiresAt: toFiniteNumber(res.expiresAt, prev.expiresAt),
              resendAvailableAt: toFiniteNumber(res.resendAvailableAt, prev.resendAvailableAt),
            }
          : prev
      );
      return { ok: false, error: res.error || 'Unable to send verification code.' };
    }

    setPendingAdminSecurity((prev) => ({
      email: prev?.email || sessionData.session?.user?.email || '',
      expiresAt: toFiniteNumber(res.expiresAt, Date.now() + 5 * 60 * 1000),
      resendAvailableAt: toFiniteNumber(res.resendAvailableAt, Date.now() + 30 * 1000),
      attemptsRemaining: Math.max(0, Math.round(toFiniteNumber(res.attemptsRemaining, 5))),
      initialError: null,
    }));
    showToast('8-digit Admin security code sent to your email.');
    return { ok: true };
  }, [showToast]);

  const verifyAdminOtp = useCallback(
    async (code: string) => {
      const cleanCode = code.replace(/\D/g, '');
      if (!/^\d{8}$/.test(cleanCode)) {
        return { ok: false, error: 'Enter the 8-digit verification code.' };
      }

      const { data: sessionData } = await supabase.auth.getSession();
      const accessToken = sessionData.session?.access_token;
      if (!accessToken) {
        return { ok: false, error: 'Session expired. Please sign in again.' };
      }

      const res = await callAdminOtpEndpoint(accessToken, {
        action: 'verify',
        code: cleanCode,
      });

      if (!res.ok) {
        if (typeof res.attemptsRemaining === 'number' && Number.isFinite(res.attemptsRemaining)) {
          const nextAttempts = Math.max(0, Math.round(res.attemptsRemaining));
          setPendingAdminSecurity((prev) =>
            prev
              ? {
                  ...prev,
                  attemptsRemaining: nextAttempts,
                }
              : prev
          );
        }
        return { ok: false, error: res.error || 'Verification failed.' };
      }

      const { data: userData } = await supabase.auth.getUser();
      await syncUserSessionData(userData.user ?? null);
      showToast('Administrator 2FA verified.');
      return { ok: true };
    },
    [showToast, syncUserSessionData]
  );

  const cancelAdminSecurity = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (accessToken) {
      await callAdminOtpEndpoint(accessToken, { action: 'revoke' });
    }
    await supabase.auth.signOut();
    await syncUserSessionData(null);
  }, [syncUserSessionData]);

  const signOut = useCallback(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const accessToken = data.session?.access_token;
      if (accessToken && (currentUser?.role === 'admin' || pendingAdminSecurity)) {
        await callAdminOtpEndpoint(accessToken, { action: 'revoke' });
      }
      await supabase.auth.signOut();
      setPendingOtpChallenge(null);
      setPendingAuthEmail('');
      await syncUserSessionData(null);
      showToast('Signed out.');
    });
  }, [currentUser?.role, pendingAdminSecurity, setPendingAuthEmail, setPendingOtpChallenge, showToast, syncUserSessionData]);

  const deleteCurrentAccount = useCallback(() => {
    if (!currentUser) return;
    supabase.rpc('delete_own_account').then(async ({ error }) => {
      if (error) {
        showToast(error.message || 'Could not remove account.');
        return;
      }
      await supabase.auth.signOut();
      await syncUserSessionData(null);
      showToast('Account removed.');
      navigate(DEFAULT_HOME_PATH);
    });
  }, [currentUser, navigate, showToast, syncUserSessionData]);

  const getVerifiedAdminAccessToken = useCallback(async (): Promise<string | null> => {
    if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) {
      return null;
    }
    const { data } = await supabase.auth.getSession();
    return data.session?.access_token ?? null;
  }, [adminSessionVerified, currentUser]);

  const refreshAdminLogs = useCallback(async () => {
    const { data } = await supabase
      .from('admin_logs')
      .select('*')
      .order('timestamp', { ascending: false })
      .limit(50);
    if (Array.isArray(data)) {
      setAdminLogs((data as AdminLogRow[]).map(mapRowToAdminLog));
    }
  }, []);

  const verifyDriveConnection = useCallback(async (): Promise<DriveActionResult> => {
    const token = await getVerifiedAdminAccessToken();
    if (!token) return { ok: false, error: 'Admin 2FA verification required.' };
    const res = await callDriveAdminJson<{
      accountEmail?: string | null;
      roots?: DriveReconcileReport['roots'];
    }>(token, { action: 'verify_connection' });
    if (!res.ok) {
      return { ok: false, error: res.data.error || 'Failed to verify Drive connection.' };
    }
    return {
      ok: true,
      accountEmail: res.data.accountEmail ?? null,
      roots: res.data.roots,
    };
  }, [getVerifiedAdminAccessToken]);

  const createCategoryWithDrive = useCallback(
    async (productType: ProductCategory, name: string): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };
      const res = await callDriveAdminJson<{ normalizedName?: string }>(token, {
        action: 'ensure_category',
        productType,
        name,
      });
      if (!res.ok) {
        return { ok: false, error: res.data.error || 'Failed to create category folder.' };
      }
      await Promise.all([loadCatalogFromSupabase(), refreshAdminLogs()]);
      return { ok: true };
    },
    [getVerifiedAdminAccessToken, loadCatalogFromSupabase, refreshAdminLogs]
  );

  const upsertProduct = useCallback(
    async (productPayload: Partial<Product>): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };

      const res = await callDriveAdminJson<{ product?: ProductRow }>(token, {
        action: 'save_product',
        product: productPayload,
      });
      if (!res.ok || !res.data.product) {
        return { ok: false, error: res.data.error || 'Failed to save product to Drive backend.' };
      }

      const mapped = mapRowToProduct(res.data.product);
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === mapped.id);
        const next = exists ? prev.map((p) => (p.id === mapped.id ? mapped : p)) : [mapped, ...prev];
        productsRef.current = next;
        return next;
      });
      await refreshAdminLogs();
      return { ok: true, product: mapped };
    },
    [getVerifiedAdminAccessToken, refreshAdminLogs]
  );

  const deleteProduct = useCallback(
    async (id: string): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };

      const res = await callDriveAdminJson(token, {
        action: 'delete_product',
        productId: id,
        deleteDriveFolder: true,
      });
      if (!res.ok) {
        return { ok: false, error: res.data.error || 'Failed to delete product.' };
      }
      setProducts((prev) => prev.filter((p) => p.id !== id));
      await refreshAdminLogs();
      return { ok: true };
    },
    [getVerifiedAdminAccessToken, refreshAdminLogs]
  );

  const setProductStatus = useCallback(
    async (id: string, status: PublishStatus): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };

      const res = await callDriveAdminJson(token, {
        action: 'set_status',
        productId: id,
        status,
      });
      if (!res.ok) {
        return { ok: false, error: res.data.error || 'Failed to update product status.' };
      }
      const updatedAt = new Date().toISOString();
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, status, updatedAt } : p)));
      await refreshAdminLogs();
      return { ok: true };
    },
    [getVerifiedAdminAccessToken, refreshAdminLogs]
  );

  const uploadProductMedia = useCallback(
    async (
      productId: string,
      mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional',
      file: File
    ): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };

      const check = await validateClientMediaFile(mediaType, file);
      if (!check.valid) {
        return { ok: false, error: check.error || 'Invalid artwork format.' };
      }

      const fd = new FormData();
      fd.append('action', 'upload_media');
      fd.append('productId', productId);
      fd.append('mediaType', mediaType);
      fd.append('file', file);

      const res = await callDriveAdminMultipart<{ mediaUrl?: string; mediaId?: string }>(token, fd);
      if (!res.ok) {
        return { ok: false, error: res.data.error || 'Media upload failed.' };
      }
      await loadCatalogFromSupabase();
      return {
        ok: true,
        mediaUrl: res.data.mediaUrl,
        mediaId: res.data.mediaId,
      };
    },
    [getVerifiedAdminAccessToken, loadCatalogFromSupabase]
  );

  const deleteProductMedia = useCallback(
    async (mediaId: string): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };

      const res = await callDriveAdminJson(token, {
        action: 'delete_media',
        mediaId,
      });
      if (!res.ok) {
        return { ok: false, error: res.data.error || 'Failed to remove media.' };
      }
      await loadCatalogFromSupabase();
      return { ok: true };
    },
    [getVerifiedAdminAccessToken, loadCatalogFromSupabase]
  );

  const fetchProductMedia = useCallback(async (productId: string): Promise<ProductMediaItem[]> => {
    const { data, error } = await supabase
      .from('product_media')
      .select('*')
      .eq('product_id', productId)
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true });
    if (error || !Array.isArray(data)) return [];
    return (data as ProductMediaRow[]).map((row) =>
      mapRowToProductMedia(row, SUPABASE_LINK_CONFIG.url)
    );
  }, []);

  const uploadProductPackage = useCallback(
    async (
      productId: string,
      version: string,
      releaseNotes: string,
      file: File,
      onProgress?: (pct: number) => void
    ): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };

      let targetCategory = productsRef.current.find((p) => p.id === productId)?.category;
      if (!targetCategory) {
        const { data: freshRow } = await supabase
          .from('products')
          .select('id, category')
          .eq('id', productId)
          .maybeSingle();
        if (freshRow?.category) {
          targetCategory = freshRow.category as ProductCategory;
        }
      }
      if (!targetCategory) {
        return { ok: false, error: 'Save the product draft first before uploading its package.' };
      }

      if (file.size <= 0) {
        return { ok: false, error: 'The selected package file is empty.' };
      }

      const validation = await validateClientPackageFile(targetCategory, file);
      if (!validation.valid) {
        return { ok: false, error: validation.error || 'Invalid package file.' };
      }

      onProgress?.(2);
      const headerSlice = new Uint8Array(
        await file.slice(0, Math.min(file.size, 64 * 1024)).arrayBuffer()
      );
      const tailSlice = await buildZipValidationTailSlice(file);
      const sha256Checksum = await computeFileSha256(file);

      let activeToken = token;
      const initRes = await callDriveAdminJson<{
        sessionId?: string;
        chunkSize?: number;
      }>(activeToken, {
        action: 'init_package_upload',
        productId,
        version,
        releaseNotes,
        fileName: file.name,
        fileSizeBytes: file.size,
        sha256Checksum,
        headerBase64: uint8ToBase64(headerSlice),
        tailBase64: tailSlice ? uint8ToBase64(tailSlice) : '',
      });

      if (!initRes.ok || !initRes.data.sessionId) {
        return {
          ok: false,
          error: initRes.data.error || 'Could not initialize resumable Drive upload.',
        };
      }

      const sessionId = initRes.data.sessionId;
      const chunkSize = initRes.data.chunkSize ?? 2 * 1024 * 1024;
      let offset = 0;

      try {
        while (offset < file.size) {
          const end = Math.min(file.size, offset + chunkSize);
          const slice = file.slice(offset, end);

          let chunkSucceeded = false;
          let lastErr = 'Chunk upload failed.';

          for (let attempt = 0; attempt < 3; attempt++) {
            const fd = new FormData();
            fd.append('action', 'upload_package_chunk');
            fd.append('sessionId', sessionId);
            fd.append('startByte', String(offset));
            fd.append('releaseNotes', releaseNotes);
            fd.append('chunk', slice, file.name);

            const chunkRes = await callDriveAdminMultipart<{
              completed?: boolean;
              uploadedBytes?: number;
            }>(activeToken, fd);

            if (chunkRes.ok) {
              const completed = Boolean(chunkRes.data.completed);
              const uploaded = completed
                ? file.size
                : toFiniteNumber(chunkRes.data.uploadedBytes, end);

              if (!completed && uploaded <= offset) {
                lastErr = 'Upload paused before advancing byte offset. Retrying...';
                await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
                continue;
              }

              chunkSucceeded = true;
              offset = uploaded;
              const pct =
                file.size > 0
                  ? Math.min(100, Math.max(0, Math.round((uploaded / file.size) * 100)))
                  : 100;
              onProgress?.(Number.isFinite(pct) ? pct : 100);
              break;
            }
            lastErr = chunkRes.data.error || lastErr;
            if (chunkRes.status === 401 && attempt < 2) {
              const refreshed = await getVerifiedAdminAccessToken();
              if (refreshed) {
                activeToken = refreshed;
                continue;
              }
            }
            if (chunkRes.status >= 400 && chunkRes.status < 500 && chunkRes.status !== 429) {
              break;
            }
            await new Promise((r) => setTimeout(r, 500 * (attempt + 1)));
          }

          if (!chunkSucceeded) {
            throw new Error(lastErr);
          }
        }

        await Promise.all([loadCatalogFromSupabase(), refreshAdminLogs()]);
        return { ok: true };
      } catch (err) {
        const message = err instanceof Error ? err.message : 'Package upload failed.';
        try {
          await callDriveAdminJson(activeToken, {
            action: 'fail_package_upload',
            sessionId,
            error: message,
          });
        } catch {
          // Preserve original upload error even if session cleanup request fails
        }
        await loadCatalogFromSupabase();
        return { ok: false, error: message };
      }
    },
    [getVerifiedAdminAccessToken, loadCatalogFromSupabase, refreshAdminLogs]
  );

  const syncProductJson = useCallback(
    async (productId: string): Promise<DriveActionResult> => {
      const token = await getVerifiedAdminAccessToken();
      if (!token) return { ok: false, error: 'Admin 2FA verification required.' };
      const res = await callDriveAdminJson(token, {
        action: 'sync_product_json',
        productId,
      });
      if (!res.ok) {
        return { ok: false, error: res.data.error || 'Failed to sync product.json.' };
      }
      await loadCatalogFromSupabase();
      return { ok: true };
    },
    [getVerifiedAdminAccessToken, loadCatalogFromSupabase]
  );

  const reconcileDrive = useCallback(async (): Promise<DriveActionResult> => {
    const token = await getVerifiedAdminAccessToken();
    if (!token) return { ok: false, error: 'Admin 2FA verification required.' };
    const res = await callDriveAdminJson<{ report?: DriveReconcileReport }>(token, {
      action: 'reconcile',
    });
    if (!res.ok) {
      return { ok: false, error: res.data.error || 'Drive reconciliation failed.' };
    }
    await Promise.all([loadCatalogFromSupabase(), refreshAdminLogs()]);
    return { ok: true, report: res.data.report };
  }, [getVerifiedAdminAccessToken, loadCatalogFromSupabase, refreshAdminLogs]);

  const upsertCollection = useCallback(
    (collection: StoreCollection) => {
      if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) return;
      setCollections((prev) => {
        const exists = prev.some((c) => c.id === collection.id);
        return exists
          ? prev.map((c) => (c.id === collection.id ? collection : c))
          : [collection, ...prev];
      });
      supabase
        .from('collections')
        .upsert(mapCollectionToRow(collection), { onConflict: 'id' })
        .then(({ error }) => {
          if (error) showToast(error.message);
        });
    },
    [adminSessionVerified, currentUser, showToast]
  );

  return (
    <StoreContext.Provider
      value={{
        pathname,
        navigate,
        goBack,
        settings,
        resolvedTheme,
        setTheme,
        updateSettings,
        isExpandedSearch,
        setExpandedSearch,
        isFullscreenViewer,
        setFullscreenViewer,
        products,
        publishedProducts,
        productRatings,
        collections,
        catalogLoading,
        catalogError,
        reloadCatalog,
        categoryConfig,
        updateCategoryConfig,
        categoryFilters,
        setCategoryFilter,
        getProductById,
        searchState,
        setSearchState,
        recentSearches,
        addRecentSearch,
        clearRecentSearches,
        downloads,
        activeDownloads,
        triggerDownload,
        cancelDownload,
        retryDownload,
        purchases,
        wishlistIds,
        toggleWishlist,
        toastMessage,
        showToast,
        storeConfig,
        legalDocs,
        faqItems,
        publicConfigLoading,
        reloadPublicConfig,
        users,
        currentUser,
        authLoading,
        adminSessionVerified,
        pendingAdminSecurity,
        pendingAuthEmail,
        setPendingAuthEmail,
        pendingOtpChallenge,
        pendingIntendedAction,
        requestAuthRedirect,
        clearPendingIntendedAction,
        sendUserEmailOtp,
        verifyUserEmailOtp,
        completeUserProfile,
        signInWithGoogle,
        issueAdminOtp,
        verifyAdminOtp,
        cancelAdminSecurity,
        signOut,
        deleteCurrentAccount,
        adminLogs,
        verifyDriveConnection,
        createCategoryWithDrive,
        upsertProduct,
        deleteProduct,
        setProductStatus,
        uploadProductMedia,
        deleteProductMedia,
        fetchProductMedia,
        uploadProductPackage,
        syncProductJson,
        reconcileDrive,
        upsertCollection,
        refreshAdminLogs,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
