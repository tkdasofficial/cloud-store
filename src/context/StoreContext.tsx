import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { SUPABASE_LINK_CONFIG, supabase } from '../../supabase/config/index.ts';
import type {
  AdminActivityLog,
  AdminSecurityChallenge,
  DownloadRecord,
  DriveReconcileReport,
  OtpRecord,
  Product,
  ProductCategory,
  ProductMediaItem,
  ProductRatingSummary,
  PublishStatus,
  PurchaseRecord,
  SearchFilters,
  StoreCollection,
  StoreSettings,
  ThemePreference,
  UserAccount,
} from '../types/store';
import { validateEmailFormat, validatePasswordStrength } from '../utils/auth';
import { toFiniteNumber } from '../utils/catalog';
import { normalizeSearchHistory } from '../utils/search';
import {
  LAST_ACTIVE_PAGE_STORAGE_KEY,
  createInitialHistory,
  isRestorableActiveRoute,
  normalizePathname,
  pushHistoryEntry,
  replaceHistoryEntry,
  resolveBackAction,
  resolveInitialActivePath,
  syncPopHistoryEntry,
  type InAppHistoryState,
} from '../utils/navigation';
import { DEFAULT_CATEGORY_FILTERS, type CategoryFilterConfigMap } from '../utils/catalogFilters';
import { validateClientMediaFile, validateClientPackageFile, getExtensionUpper } from '../utils/productFormats';
import { buildZipValidationTailSlice } from '../utils/zipInspect';
import { compilePackageFormat } from '../utils/formatCompiler';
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
};

interface SavedSearchState {
  query: string;
  filters: SearchFilters;
  scrollY: number;
}

interface PendingSignupPayload {
  fullName: string;
  email: string;
  password: string;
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
  triggerDownload: (product: Product, versionOverride?: string, targetFormat?: string) => void;
  retryDownload: (record: DownloadRecord) => void;
  purchases: PurchaseRecord[];
  wishlistIds: string[];
  toggleWishlist: (productId: string) => { requiresAuth?: boolean; added?: boolean };
  toastMessage: string | null;
  showToast: (msg: string) => void;

  // Auth
  users: UserAccount[];
  currentUser: UserAccount | null;
  authLoading: boolean;
  adminSessionVerified: boolean;
  pendingAdminSecurity: AdminSecurityChallenge | null;
  recoverySessionReady: boolean;
  pendingAuthEmail: string;
  setPendingAuthEmail: (email: string) => void;
  pendingSignup: PendingSignupPayload | null;
  otpPurpose: 'signup' | 'reset';
  activeOtpRecord: OtpRecord | null;
  simulatedInboxOtp: string | null;
  startEmailAuth: (email: string) => { nextRoute: '/auth/login' | '/auth/signup' };
  beginSignup: (
    payload: PendingSignupPayload
  ) => Promise<{ ok: boolean; error?: string; autoSignedIn?: boolean }>;
  loginWithPassword: (
    email: string,
    password: string
  ) => Promise<{
    ok: boolean;
    error?: string;
    requiresAdminSecurity?: boolean;
    nextRoute?: string;
  }>;
  issueAdminOtp: () => Promise<{ ok: boolean; error?: string }>;
  verifyAdminOtp: (code: string) => Promise<{ ok: boolean; error?: string }>;
  cancelAdminSecurity: () => Promise<void>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  completePasswordRecoverySession: (
    newPassword: string
  ) => Promise<{ ok: boolean; error?: string }>;
  resendOtp: () => Promise<{ ok: boolean; error?: string }>;
  verifyOtpAndComplete: (
    code: string,
    newPassword?: string,
    emailOverride?: string
  ) => Promise<{ ok: boolean; error?: string }>;
  signOut: () => void;
  changePassword: (currentPwd: string, nextPwd: string) => Promise<{ ok: boolean; error?: string }>;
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

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors cleanly
  }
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
    createdAt: authUser.created_at ?? new Date().toISOString(),
  };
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
    if (file.size > 120 * 1024 * 1024 || !crypto?.subtle) return undefined;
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

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const startupPathRef = useRef<string | null>(null);
  if (startupPathRef.current === null) {
    let savedLastPath: string | null = null;
    try {
      savedLastPath = localStorage.getItem(LOCAL_STORAGE_KEYS.lastActivePage);
    } catch {
      savedLastPath = null;
    }
    startupPathRef.current = resolveInitialActivePath(
      window.location.pathname || '/',
      savedLastPath,
      window.location.hash
    );
  }
  const [pathname, setPathname] = useState<string>(startupPathRef.current);
  const historyRef = useRef<InAppHistoryState>(createInitialHistory(startupPathRef.current));
  const [isExpandedSearch, setExpandedSearch] = useState(false);
  const [isFullscreenViewer, setFullscreenViewer] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [settings, setSettings] = useState<StoreSettings>(() =>
    readJson<StoreSettings>(LOCAL_STORAGE_KEYS.settings, {
      theme: 'system',
      wifiOnlyHint: false,
      autoCheckUpdates: true,
    })
  );

  const [systemPrefersDark, setSystemPrefersDark] = useState<boolean>(() => {
    if (typeof window !== 'undefined' && window.matchMedia) {
      return window.matchMedia('(prefers-color-scheme: dark)').matches;
    }
    return false;
  });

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
    const root = document.documentElement;
    if (resolvedTheme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [resolvedTheme]);

  useEffect(() => {
    writeJson(LOCAL_STORAGE_KEYS.settings, settings);
  }, [settings]);

  // Real Supabase-backed Catalog & Collections (zero hardcoded mock items)
  const [products, setProducts] = useState<Product[]>([]);
  const productsRef = useRef<Product[]>([]);
  useEffect(() => {
    productsRef.current = products;
  }, [products]);
  const [productRatings, setProductRatings] = useState<Record<string, ProductRatingSummary>>({});
  const [collections, setCollections] = useState<StoreCollection[]>([]);
  const [categoryConfig, setCategoryConfig] =
    useState<CategoryFilterConfigMap>(DEFAULT_CATEGORY_FILTERS);
  const [categoryFilters, setCategoryFilters] = useState<Record<ProductCategory, string>>({
    apps: 'For You',
    games: 'For You',
    books: 'For You',
    assets: 'For You',
  });
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState<string | null>(null);

  // User & Auth state
  const [currentUser, setCurrentUser] = useState<UserAccount | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [adminSessionVerified, setAdminSessionVerified] = useState(false);
  const [pendingAdminSecurity, setPendingAdminSecurity] = useState<AdminSecurityChallenge | null>(
    null
  );
  const [recoverySessionReady, setRecoverySessionReady] = useState(false);
  const recoveryModeRef = useRef(false);
  const [users, setUsers] = useState<UserAccount[]>([]);
  const [adminLogs, setAdminLogs] = useState<AdminActivityLog[]>([]);

  // User library state (no hardcoded fake search terms)
  const [guestDownloads, setGuestDownloads] = useState<DownloadRecord[]>(() =>
    readJson<DownloadRecord[]>(LOCAL_STORAGE_KEYS.guestDownloads, [])
  );
  const [userDownloads, setUserDownloads] = useState<DownloadRecord[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJson<string[]>(LOCAL_STORAGE_KEYS.recentSearches, [])
  );
  const [activeDownloads, setActiveDownloads] = useState<Record<string, number>>({});

  useEffect(() => {
    writeJson(LOCAL_STORAGE_KEYS.guestDownloads, guestDownloads);
  }, [guestDownloads]);

  useEffect(() => {
    writeJson(LOCAL_STORAGE_KEYS.recentSearches, recentSearches);
  }, [recentSearches]);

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

  const [pendingAuthEmail, setPendingAuthEmail] = useState('');
  const [pendingSignup, setPendingSignup] = useState<PendingSignupPayload | null>(null);
  const [otpPurpose, setOtpPurpose] = useState<'signup' | 'reset'>('signup');
  const [activeOtpRecord, setActiveOtpRecord] = useState<OtpRecord | null>(null);
  const [simulatedInboxOtp] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3600);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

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
          .select('product_type, name, is_visible')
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

      const mergedFilters: CategoryFilterConfigMap = {
        apps: [...DEFAULT_CATEGORY_FILTERS.apps],
        games: [...DEFAULT_CATEGORY_FILTERS.games],
        books: [...DEFAULT_CATEGORY_FILTERS.books],
        assets: [...DEFAULT_CATEGORY_FILTERS.assets],
      };

      if (!cfgRes.error && cfgRes.data?.value) {
        const stored = cfgRes.data.value as Partial<CategoryFilterConfigMap>;
        (['apps', 'games', 'books', 'assets'] as const).forEach((type) => {
          if (Array.isArray(stored[type]) && stored[type]!.length > 0) {
            mergedFilters[type] = [...stored[type]!];
          }
        });
      }

      if (!catRes.error && Array.isArray(catRes.data)) {
        for (const row of catRes.data as Array<{
          product_type: ProductCategory;
          name: string;
          is_visible?: boolean;
        }>) {
          if (row.is_visible === false) continue;
          const list = mergedFilters[row.product_type];
          if (list && !list.some((item) => item.toLowerCase() === row.name.toLowerCase())) {
            list.push(row.name);
          }
        }
      }

      setCategoryConfig(mergedFilters);
    } catch {
      setCatalogError('Unable to reach Cloud Store catalog.');
      setProducts([]);
      setCollections([]);
    } finally {
      setCatalogLoading(false);
    }
  }, []);

  const syncUserSessionData = useCallback(
    async (
      authUser: SupabaseAuthUser | null,
      options?: { isRecovery?: boolean }
    ): Promise<{ isAdmin: boolean; verified: boolean; isRecovery?: boolean }> => {
      if (!authUser) {
        setCurrentUser(null);
        setAdminSessionVerified(false);
        setPendingAdminSecurity(null);
        setUsers([]);
        setUserDownloads([]);
        setPurchases([]);
        setWishlistIds([]);
        setAdminLogs([]);
        return { isAdmin: false, verified: false };
      }

      if (options?.isRecovery || recoveryModeRef.current) {
        setCurrentUser(null);
        setAdminSessionVerified(false);
        setPendingAdminSecurity(null);
        setRecoverySessionReady(true);
        return { isAdmin: false, verified: false, isRecovery: true };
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
          return { isAdmin: false, verified: false };
        }

        if (userAccount.role === 'admin') {
          const { data: sessionData } = await supabase.auth.getSession();
          const accessToken = sessionData.session?.access_token;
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
            setPendingAuthEmail(userAccount.email);
            setPendingAdminSecurity((prev) => ({
              email: userAccount.email,
              expiresAt: toFiniteNumber(
                statusRes.challenge?.expiresAt,
                toFiniteNumber(prev?.expiresAt, Date.now() + 5 * 60 * 1000)
              ),
              resendAvailableAt: toFiniteNumber(
                statusRes.challenge?.resendAvailableAt,
                toFiniteNumber(prev?.resendAvailableAt, 0)
              ),
              attemptsRemaining: Math.max(
                0,
                Math.round(
                  toFiniteNumber(
                    statusRes.challenge?.attemptsRemaining,
                    toFiniteNumber(prev?.attemptsRemaining, 5)
                  )
                )
              ),
              initialError: prev?.initialError ?? null,
            }));
            return { isAdmin: true, verified: false };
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
          await loadCatalogFromSupabase();
          return { isAdmin: true, verified: true };
        } else {
          setUsers([userAccount]);
          setAdminLogs([]);
          return { isAdmin: false, verified: true };
        }
      } catch {
        setCurrentUser(null);
        setAdminSessionVerified(false);
        return { isAdmin: false, verified: false };
      }
    },
    [loadCatalogFromSupabase]
  );

  useEffect(() => {
    let active = true;
    loadCatalogFromSupabase();

    supabase.auth
      .getSession()
      .then(async ({ data }) => {
        if (!active) return;
        const hash = window.location.hash || '';
        const isRecoveryHash = hash.includes('type=recovery');
        if (isRecoveryHash) {
          recoveryModeRef.current = true;
        }
        await syncUserSessionData(data.session?.user ?? null, { isRecovery: isRecoveryHash });
      })
      .finally(() => {
        if (active) setAuthLoading(false);
      });

    const { data: authListener } = supabase.auth.onAuthStateChange((event, session) => {
      if (!active) return;
      if (event === 'PASSWORD_RECOVERY') {
        recoveryModeRef.current = true;
        setRecoverySessionReady(true);
        syncUserSessionData(session?.user ?? null, { isRecovery: true });
        historyRef.current = replaceHistoryEntry(historyRef.current, '/auth/reset-password');
        window.history.replaceState(
          { heavenIdx: historyRef.current.index },
          '',
          '/auth/reset-password'
        );
        setPathname('/auth/reset-password');
        return;
      }
      if (event === 'SIGNED_OUT') {
        recoveryModeRef.current = false;
        setRecoverySessionReady(false);
        syncUserSessionData(null);
        return;
      }
      syncUserSessionData(session?.user ?? null);
    });

    return () => {
      active = false;
      authListener.subscription.unsubscribe();
    };
  }, [loadCatalogFromSupabase, syncUserSessionData]);

  useEffect(() => {
    const initialPath = startupPathRef.current ?? normalizePathname(window.location.pathname || '/');
    const browserPath = normalizePathname(window.location.pathname || '/');
    const currentState = window.history.state as { heavenIdx?: number } | null;

    if (
      initialPath === browserPath &&
      typeof currentState?.heavenIdx === 'number' &&
      currentState.heavenIdx > 0
    ) {
      const idx = currentState.heavenIdx;
      const seededEntries = Array.from({ length: idx + 1 }, (_, i) =>
        i === idx ? initialPath : '/'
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
      const next = normalizePathname(window.location.pathname || '/');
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
    if (!isRestorableActiveRoute(pathname)) return;
    try {
      localStorage.setItem(LOCAL_STORAGE_KEYS.lastActivePage, pathname);
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [pathname]);

  const navigate = useCallback(
    (to: string, opts?: { replace?: boolean }) => {
      const target = normalizePathname(to);
      if (target === pathname) {
        if (target !== '/search/results') {
          window.scrollTo({ top: 0, behavior: 'smooth' });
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
          window.scrollTo({ top: searchState.scrollY });
        });
      } else {
        window.scrollTo({ top: 0 });
      }
    },
    [pathname, searchState.scrollY]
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

      let productCategory: string | undefined;
      if (pathname.startsWith('/product/')) {
        const idOrSlug = pathname.replace('/product/', '');
        productCategory = products.find(
          (p) => p.id === idOrSlug || p.slug === idOrSlug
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
            window.scrollTo({ top: searchState.scrollY });
          });
        } else {
          window.scrollTo({ top: 0 });
        }
        return;
      }

      navigate(action.target, { replace: action.replace });
    },
    [navigate, pathname, products, searchState.scrollY]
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
    (idOrSlug: string) => products.find((p) => p.id === idOrSlug || p.slug === idOrSlug),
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

  // Real direct-in-app streaming download via Supabase Edge Function -> Google Drive (with optional live format compilation)
  const triggerDownload = useCallback(
    async (product: Product, versionOverride?: string, targetFormat?: string) => {
      if (product.priceCents > 0) {
        const owned = purchases.some((p) => p.productId === product.id);
        if (!owned && !adminSessionVerified) {
          showToast('Purchase verification required before downloading paid products.');
          return;
        }
      }

      if (!product.downloadAvailable) {
        showToast('Download package has not been uploaded yet for this product.');
        return;
      }

      if (activeDownloads[product.id] !== undefined) return;
      const uid = currentUser?.id ?? 'guest';

      setActiveDownloads((prev) => ({ ...prev, [product.id]: 5 }));

      try {
        const { data: sessionData } = await supabase.auth.getSession();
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
        });

        if (!res.ok) {
          const errData = (await res.json().catch(() => ({}))) as { error?: string };
          throw new Error(errData.error || `Download unavailable (HTTP ${res.status}).`);
        }

        const rawTotalBytes = Number(res.headers.get('content-length') || '0');
        const totalBytes = Number.isFinite(rawTotalBytes) && rawTotalBytes > 0 ? rawTotalBytes : 0;
        let resolvedFileName =
          res.headers.get('x-heaven-filename') ||
          parseFilenameFromDisposition(res.headers.get('content-disposition')) ||
          product.fileName ||
          `${product.slug}-${product.version}`;
        const resolvedVersion = res.headers.get('x-heaven-version') || versionOverride || product.version;
        let mimeType = res.headers.get('content-type') || 'application/octet-stream';

        let rawChunks: Uint8Array[] = [];
        let received = 0;

        if (res.body) {
          const reader = res.body.getReader();
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            if (value) {
              rawChunks.push(value);
              received += value.length;
              const pct =
                totalBytes > 0
                  ? Math.min(95, Math.max(8, Math.round((received / totalBytes) * 95)))
                  : Math.min(92, 15 + Math.round(rawChunks.length * 8));
              setActiveDownloads((prev) => ({
                ...prev,
                [product.id]: Number.isFinite(pct) ? pct : 20,
              }));
            }
          }
        } else {
          const buf = new Uint8Array(await res.arrayBuffer());
          rawChunks = [buf];
          received = buf.byteLength;
        }

        const sourceExt = getExtensionUpper(resolvedFileName) || product.formats[0]?.toUpperCase() || '';
        const normalizedTarget = targetFormat?.trim().toUpperCase();
        let blob: Blob;
        let compiledToastNote: string | null = null;

        if (normalizedTarget && sourceExt && normalizedTarget !== sourceExt) {
          if (received > 150 * 1024 * 1024) {
            throw new Error('Package exceeds 150 MB live browser compilation limit.');
          }
          setActiveDownloads((prev) => ({ ...prev, [product.id]: 97 }));
          const mergedBytes = new Uint8Array(received);
          let cursor = 0;
          for (const chunk of rawChunks) {
            mergedBytes.set(chunk, cursor);
            cursor += chunk.byteLength;
          }
          const compiled = await compilePackageFormat({
            bytes: mergedBytes,
            fileName: resolvedFileName,
            sourceFormat: sourceExt,
            targetFormat: normalizedTarget,
            productName: product.name,
            author: product.developerOrAuthor,
          });
          const outCopy = new Uint8Array(compiled.bytes.byteLength);
          outCopy.set(compiled.bytes);
          blob = new Blob([outCopy], { type: compiled.mimeType });
          resolvedFileName = compiled.fileName;
          mimeType = compiled.mimeType;
          compiledToastNote = `${product.name} compiled to .${compiled.targetFormat.toLowerCase()}.`;
        } else {
          blob = new Blob(rawChunks as BlobPart[], { type: mimeType });
        }

        setActiveDownloads((prev) => ({ ...prev, [product.id]: 100 }));

        const objectUrl = URL.createObjectURL(blob);
        const anchor = document.createElement('a');
        anchor.href = objectUrl;
        anchor.download = resolvedFileName;
        document.body.appendChild(anchor);
        anchor.click();
        anchor.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);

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

        showToast(compiledToastNote || `${product.name} downloaded.`);
      } catch (err) {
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
        setActiveDownloads((prev) => {
          const copy = { ...prev };
          delete copy[product.id];
          return copy;
        });
      }
    },
    [activeDownloads, adminSessionVerified, currentUser, purchases, showToast]
  );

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

  // Supabase Auth flows (preserved intact)
  const startEmailAuth = useCallback(
    (email: string): { nextRoute: '/auth/login' | '/auth/signup' } => {
      const clean = email.trim().toLowerCase();
      setPendingAuthEmail(clean);
      return { nextRoute: '/auth/login' };
    },
    []
  );

  const beginSignup = useCallback(
    async (payload: PendingSignupPayload) => {
      const cleanEmail = payload.email.trim().toLowerCase();
      if (!payload.fullName.trim()) {
        return { ok: false, error: 'Full name is required.' };
      }
      if (!validateEmailFormat(cleanEmail)) {
        return { ok: false, error: 'Enter a valid email address.' };
      }
      const pwdCheck = validatePasswordStrength(payload.password);
      if (!pwdCheck.valid) {
        return { ok: false, error: pwdCheck.message };
      }

      const { data, error } = await supabase.auth.signUp({
        email: cleanEmail,
        password: payload.password,
        options: {
          data: {
            full_name: payload.fullName.trim(),
          },
        },
      });

      if (error) {
        return { ok: false, error: error.message };
      }

      setPendingAuthEmail(cleanEmail);
      setPendingSignup({ ...payload, email: cleanEmail });

      if (data.session?.user) {
        await syncUserSessionData(data.session.user);
        showToast('Welcome to Cloud Store.');
        return { ok: true, autoSignedIn: true };
      }

      const now = Date.now();
      setOtpPurpose('signup');
      setActiveOtpRecord({
        email: cleanEmail,
        purpose: 'signup',
        codeHash: '',
        expiresAt: now + 60 * 60 * 1000,
        resendAvailableAt: now + 60 * 1000,
        attempts: 0,
        maxAttempts: 5,
        used: false,
      });
      return { ok: true, autoSignedIn: false };
    },
    [showToast, syncUserSessionData]
  );

  const loginWithPassword = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const { data, error } = await supabase.auth.signInWithPassword({
        email: cleanEmail,
        password,
      });
      if (error || !data.user) {
        return { ok: false, error: error?.message || 'Invalid email or password.' };
      }

      recoveryModeRef.current = false;
      setRecoverySessionReady(false);
      setPendingAuthEmail(cleanEmail);

      const syncRes = await syncUserSessionData(data.user);
      if (syncRes.isAdmin && !syncRes.verified) {
        const accessToken =
          data.session?.access_token ??
          (await supabase.auth.getSession()).data.session?.access_token;

        if (accessToken) {
          const issueRes = await callAdminOtpEndpoint(accessToken, { action: 'issue' });
          if (issueRes.ok) {
            setPendingAdminSecurity({
              email: cleanEmail,
              expiresAt: toFiniteNumber(issueRes.expiresAt, Date.now() + 5 * 60 * 1000),
              resendAvailableAt: toFiniteNumber(issueRes.resendAvailableAt, Date.now() + 30 * 1000),
              attemptsRemaining: Math.max(0, Math.round(toFiniteNumber(issueRes.attemptsRemaining, 5))),
              initialError: null,
            });
          } else {
            setPendingAdminSecurity((prev) => ({
              email: cleanEmail,
              expiresAt: toFiniteNumber(
                issueRes.expiresAt,
                toFiniteNumber(prev?.expiresAt, Date.now() + 5 * 60 * 1000)
              ),
              resendAvailableAt: toFiniteNumber(
                issueRes.resendAvailableAt,
                toFiniteNumber(prev?.resendAvailableAt, 0)
              ),
              attemptsRemaining: Math.max(
                0,
                Math.round(toFiniteNumber(prev?.attemptsRemaining, 5))
              ),
              initialError: issueRes.error ?? 'Failed to dispatch 8-digit verification code.',
            }));
          }
        }

        return {
          ok: true,
          requiresAdminSecurity: true,
          nextRoute: '/auth/security',
        };
      }

      const displayName =
        typeof data.user.user_metadata?.full_name === 'string' &&
        data.user.user_metadata.full_name.trim()
          ? data.user.user_metadata.full_name.trim()
          : cleanEmail;
      showToast(`Signed in as ${displayName}.`);
      return {
        ok: true,
        requiresAdminSecurity: false,
        nextRoute: syncRes.isAdmin ? '/admin/dashboard' : '/account',
      };
    },
    [showToast, syncUserSessionData]
  );

  const issueAdminOtp = useCallback(async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData.session?.access_token;
    if (!accessToken) {
      return { ok: false, error: 'Sign in with your Administrator password first.' };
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

  const requestPasswordReset = useCallback(async (email: string) => {
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmailFormat(cleanEmail)) {
      return { ok: false, error: 'Enter a valid email address.' };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(cleanEmail, {
      redirectTo: `${window.location.origin}/auth/reset-password`,
    });
    if (error) {
      return { ok: false, error: error.message };
    }
    const now = Date.now();
    setPendingAuthEmail(cleanEmail);
    setOtpPurpose('reset');
    setActiveOtpRecord({
      email: cleanEmail,
      purpose: 'reset',
      codeHash: '',
      expiresAt: now + 60 * 60 * 1000,
      resendAvailableAt: now + 60 * 1000,
      attempts: 0,
      maxAttempts: 5,
      used: false,
    });
    return { ok: true };
  }, []);

  const completePasswordRecoverySession = useCallback(
    async (newPassword: string) => {
      const check = validatePasswordStrength(newPassword);
      if (!check.valid) {
        return { ok: false, error: check.message };
      }
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) {
        return { ok: false, error: error.message };
      }
      recoveryModeRef.current = false;
      setRecoverySessionReady(false);
      await supabase.auth.signOut();
      await syncUserSessionData(null);
      showToast('Password updated. Sign in to continue.');
      return { ok: true };
    },
    [showToast, syncUserSessionData]
  );

  const resendOtp = useCallback(async () => {
    if (!activeOtpRecord) {
      return { ok: false, error: 'No active verification session.' };
    }
    const now = Date.now();
    const resendAt = toFiniteNumber(activeOtpRecord.resendAvailableAt, 0);
    if (now < resendAt) {
      const secs = Math.max(1, Math.ceil((resendAt - now) / 1000));
      return { ok: false, error: `Please wait ${secs}s before requesting another code.` };
    }

    if (otpPurpose === 'signup') {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: activeOtpRecord.email,
      });
      if (error) return { ok: false, error: error.message };
    } else {
      const { error } = await supabase.auth.resetPasswordForEmail(activeOtpRecord.email, {
        redirectTo: `${window.location.origin}/auth/reset-password`,
      });
      if (error) return { ok: false, error: error.message };
    }

    setActiveOtpRecord((prev) =>
      prev
        ? {
            ...prev,
            resendAvailableAt: now + 60 * 1000,
          }
        : null
    );
    return { ok: true };
  }, [activeOtpRecord, otpPurpose]);

  const verifyOtpAndComplete = useCallback(
    async (code: string, newPassword?: string, emailOverride?: string) => {
      const cleanOverride = emailOverride?.trim().toLowerCase() ?? '';
      const targetEmail = cleanOverride || activeOtpRecord?.email || '';
      const effectivePurpose = cleanOverride && !activeOtpRecord ? 'reset' : otpPurpose;

      if (!targetEmail) {
        return { ok: false, error: 'Verification session expired. Request a new code.' };
      }
      const token = code.trim();
      if (!/^\d{6,8}$/.test(token)) {
        return { ok: false, error: 'Enter the 6 to 8-digit verification code from your email.' };
      }

      if (effectivePurpose === 'signup') {
        const { data, error } = await supabase.auth.verifyOtp({
          email: targetEmail,
          token,
          type: 'signup',
        });
        if (error) {
          return { ok: false, error: error.message };
        }
        if (data.user) {
          await syncUserSessionData(data.user);
        }
        setPendingSignup(null);
        setActiveOtpRecord(null);
        showToast('Email verified. Welcome to Cloud Store.');
        return { ok: true };
      }

      if (effectivePurpose === 'reset') {
        if (!newPassword) {
          return { ok: false, error: 'Enter a new password.' };
        }
        const pwdCheck = validatePasswordStrength(newPassword);
        if (!pwdCheck.valid) {
          return { ok: false, error: pwdCheck.message };
        }
        const { error: verifyErr } = await supabase.auth.verifyOtp({
          email: targetEmail,
          token,
          type: 'recovery',
        });
        if (verifyErr) {
          return { ok: false, error: verifyErr.message };
        }
        const { error: updateErr } = await supabase.auth.updateUser({ password: newPassword });
        if (updateErr) {
          return { ok: false, error: updateErr.message };
        }
        recoveryModeRef.current = false;
        setRecoverySessionReady(false);
        await supabase.auth.signOut();
        setActiveOtpRecord(null);
        showToast('Password updated. You can now sign in.');
        return { ok: true };
      }

      return { ok: false, error: 'Unable to complete verification.' };
    },
    [activeOtpRecord, otpPurpose, showToast, syncUserSessionData]
  );

  const signOut = useCallback(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      const accessToken = data.session?.access_token;
      if (accessToken && (currentUser?.role === 'admin' || pendingAdminSecurity)) {
        await callAdminOtpEndpoint(accessToken, { action: 'revoke' });
      }
      await supabase.auth.signOut();
      await syncUserSessionData(null);
      showToast('Signed out.');
    });
  }, [currentUser?.role, pendingAdminSecurity, showToast, syncUserSessionData]);

  const changePassword = useCallback(
    async (currentPwd: string, nextPwd: string) => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      const check = validatePasswordStrength(nextPwd);
      if (!check.valid) return { ok: false, error: check.message };

      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: currentUser.email,
        password: currentPwd,
      });
      if (reauthError) {
        return { ok: false, error: 'Current password is incorrect.' };
      }

      const { error: updateError } = await supabase.auth.updateUser({ password: nextPwd });
      if (updateError) {
        return { ok: false, error: updateError.message };
      }

      showToast('Password changed.');
      return { ok: true };
    },
    [currentUser, showToast]
  );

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
      navigate('/');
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

      const initRes = await callDriveAdminJson<{
        sessionId?: string;
        chunkSize?: number;
      }>(token, {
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
            }>(token, fd);

            if (chunkRes.ok) {
              chunkSucceeded = true;
              const uploaded = chunkRes.data.completed
                ? file.size
                : toFiniteNumber(chunkRes.data.uploadedBytes, end);
              offset = Math.max(offset + 1, uploaded);
              const pct =
                file.size > 0
                  ? Math.min(100, Math.max(0, Math.round((uploaded / file.size) * 100)))
                  : 100;
              onProgress?.(Number.isFinite(pct) ? pct : 100);
              break;
            }
            lastErr = chunkRes.data.error || lastErr;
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
        await callDriveAdminJson(token, {
          action: 'fail_package_upload',
          sessionId,
          error: message,
        });
        await loadCatalogFromSupabase();
        return { ok: false, error: message };
      }
    },
    [getVerifiedAdminAccessToken, loadCatalogFromSupabase, products, refreshAdminLogs]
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
        retryDownload,
        purchases,
        wishlistIds,
        toggleWishlist,
        toastMessage,
        showToast,
        users,
        currentUser,
        authLoading,
        adminSessionVerified,
        pendingAdminSecurity,
        recoverySessionReady,
        pendingAuthEmail,
        setPendingAuthEmail,
        pendingSignup,
        otpPurpose,
        activeOtpRecord,
        simulatedInboxOtp,
        startEmailAuth,
        beginSignup,
        loginWithPassword,
        issueAdminOtp,
        verifyAdminOtp,
        cancelAdminSecurity,
        requestPasswordReset,
        completePasswordRecoverySession,
        resendOtp,
        verifyOtpAndComplete,
        signOut,
        changePassword,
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
