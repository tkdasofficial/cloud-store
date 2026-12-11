import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { User as SupabaseAuthUser } from '@supabase/supabase-js';
import { SUPABASE_LINK_CONFIG, supabase } from '../../supabase/config/index.ts';
import type {
  AdminActivityLog,
  AdminSecurityChallenge,
  DownloadRecord,
  OtpRecord,
  Product,
  ProductCategory,
  PublishStatus,
  PurchaseRecord,
  SearchFilters,
  StoreCollection,
  StoreSettings,
  ThemePreference,
  UserAccount,
} from '../types/store';
import { SEED_COLLECTIONS, SEED_PRODUCTS } from '../data/seedCatalog';
import { validateEmailFormat, validatePasswordStrength } from '../utils/auth';
import { normalizeSearchHistory } from '../utils/search';
import { normalizePathname } from '../utils/navigation';
import { DEFAULT_CATEGORY_FILTERS, type CategoryFilterConfigMap } from '../utils/catalogFilters';
import {
  mapCollectionToRow,
  mapProductToRow,
  mapRowToAdminLog,
  mapRowToCollection,
  mapRowToDownload,
  mapRowToProduct,
  mapRowToPurchase,
  mapRowToSettings,
  mapRowToUser,
  type AdminLogRow,
  type CollectionRow,
  type DownloadRow,
  type ProductRow,
  type ProfileRow,
  type PurchaseRow,
  type UserSettingsRow,
} from '../utils/supabaseMappers';

const LOCAL_STORAGE_KEYS = {
  guestDownloads: 'heaven_store_guest_downloads_v1',
  recentSearches: 'heaven_store_recent_searches_v1',
  settings: 'heaven_store_settings_v1',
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

interface StoreContextValue {
  pathname: string;
  navigate: (to: string, opts?: { replace?: boolean }) => void;
  goBack: () => void;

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
  triggerDownload: (product: Product) => void;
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

  // Admin
  adminLogs: AdminActivityLog[];
  upsertProduct: (product: Product) => void;
  deleteProduct: (id: string) => void;
  setProductStatus: (id: string, status: PublishStatus) => void;
  bumpProductVersion: (
    id: string,
    version: string,
    releaseNotes: string,
    fileSize: string,
    fileName: string
  ) => void;
  upsertCollection: (collection: StoreCollection) => void;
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

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePathname(window.location.pathname || '/')
  );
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

  // Catalog & Collections (hydrated from Supabase)
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [collections, setCollections] = useState<StoreCollection[]>(SEED_COLLECTIONS);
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

  // User & Auth state (Supabase Auth + public.profiles + Admin 2FA)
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

  // User library state
  const [guestDownloads, setGuestDownloads] = useState<DownloadRecord[]>(() =>
    readJson<DownloadRecord[]>(LOCAL_STORAGE_KEYS.guestDownloads, [])
  );
  const [userDownloads, setUserDownloads] = useState<DownloadRecord[]>([]);
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [wishlistIds, setWishlistIds] = useState<string[]>([]);
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJson<string[]>(LOCAL_STORAGE_KEYS.recentSearches, [
      'Monolith',
      'GLB',
      'Void Horizon',
      'EPUB',
    ])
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

  // Search preserved state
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

  // Auth workflow transient state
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
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

  const loadCatalogFromSupabase = useCallback(async () => {
    setCatalogLoading(true);
    setCatalogError(null);
    try {
      const [prodRes, colRes, cfgRes] = await Promise.all([
        supabase.from('products').select('*').order('updated_at', { ascending: false }),
        supabase.from('collections').select('*'),
        supabase.from('store_config').select('value').eq('key', 'category_filters').maybeSingle(),
      ]);

      if (prodRes.error) {
        setCatalogError(prodRes.error.message);
      } else if (Array.isArray(prodRes.data) && prodRes.data.length > 0) {
        setProducts((prodRes.data as ProductRow[]).map(mapRowToProduct));
      }

      if (!colRes.error && Array.isArray(colRes.data) && colRes.data.length > 0) {
        setCollections((colRes.data as CollectionRow[]).map(mapRowToCollection));
      }

      if (!cfgRes.error && cfgRes.data?.value) {
        setCategoryConfig(cfgRes.data.value as CategoryFilterConfigMap);
      }
    } catch {
      setCatalogError('Unable to reach backend catalog.');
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

        if (userAccount.role === 'admin') {
          const { data: sessionData } = await supabase.auth.getSession();
          const accessToken = sessionData.session?.access_token;
          const statusRes = accessToken
            ? await callAdminOtpEndpoint(accessToken, { action: 'status' })
            : { ok: false, status: 401, isAdmin: false, verified: false };

          if (!statusRes.ok || !statusRes.isAdmin || !statusRes.verified) {
            // Password-only session: withhold Admin privileges until 8-digit 2FA OTP succeeds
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
              expiresAt:
                statusRes.challenge?.expiresAt ?? prev?.expiresAt ?? Date.now() + 5 * 60 * 1000,
              resendAvailableAt:
                statusRes.challenge?.resendAvailableAt ?? prev?.resendAvailableAt ?? 0,
              attemptsRemaining:
                statusRes.challenge?.attemptsRemaining ?? prev?.attemptsRemaining ?? 5,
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

  // Initial Supabase load & auth subscription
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
        window.history.replaceState({}, '', '/auth/reset-password');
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

  // History navigation
  useEffect(() => {
    const onPopState = () => {
      const next = normalizePathname(window.location.pathname || '/');
      setPathname(next);
      setExpandedSearch(false);
      setFullscreenViewer(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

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
        window.history.replaceState({}, '', target);
      } else {
        window.history.pushState({}, '', target);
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

  const goBack = useCallback(() => {
    if (window.history.length > 1) {
      window.history.back();
    } else {
      navigate('/');
    }
  }, [navigate]);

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

  // Real client-side file download generation
  const performClientFileDownload = useCallback((product: Product) => {
    if (product.fileDataUrl) {
      const a = document.createElement('a');
      a.href = product.fileDataUrl;
      a.download = product.fileName || `${product.slug}.zip`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      return;
    }
    const manifestContent = [
      `CLOUD STORE — DIGITAL DISTRIBUTION MANIFEST`,
      `===========================================`,
      `Product: ${product.name}`,
      `Category: ${product.category.toUpperCase()} (${product.subCategory})`,
      `Publisher: ${product.developerOrAuthor}`,
      `Version: ${product.version}`,
      `Package File: ${product.fileName}`,
      `Declared Size: ${product.downloadSize}`,
      `Formats: ${product.formats.join(', ')}`,
      `License: ${product.licenseInfo ?? 'HEAVEN Standard End-User License'}`,
      `Generated At: ${new Date().toISOString()}`,
      ``,
      `Description:`,
      product.about,
    ].join('\n');

    const blob = new Blob([manifestContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${product.slug}-v${product.version}-manifest.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, []);

  const triggerDownload = useCallback(
    (product: Product) => {
      if (product.priceCents > 0) {
        const owned = purchases.some((p) => p.productId === product.id);
        if (!owned) {
          showToast('Purchase verification required before downloading paid products.');
          return;
        }
      }

      if (activeDownloads[product.id] !== undefined) return;
      const uid = currentUser?.id ?? 'guest';

      setActiveDownloads((prev) => ({ ...prev, [product.id]: 15 }));
      let step = 15;
      const timer = window.setInterval(() => {
        step += 28;
        if (step >= 100) {
          window.clearInterval(timer);
          setActiveDownloads((prev) => {
            const copy = { ...prev };
            delete copy[product.id];
            return copy;
          });
          performClientFileDownload(product);
          const record: DownloadRecord = {
            id: `dl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
            productId: product.id,
            productName: product.name,
            category: product.category,
            version: product.version,
            fileSize: product.downloadSize,
            fileName: product.fileName,
            userId: uid,
            status: 'ready',
            downloadedAt: new Date().toISOString(),
          };

          if (currentUser) {
            setUserDownloads((prev) => [record, ...prev]);
            supabase
              .from('downloads')
              .insert({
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
              })
              .then(() => {});
          } else {
            setGuestDownloads((prev) => [record, ...prev]);
          }
          showToast(`${product.name} package download ready.`);
        } else {
          setActiveDownloads((prev) => ({ ...prev, [product.id]: step }));
        }
      }, 180);
    },
    [activeDownloads, currentUser, performClientFileDownload, purchases, showToast]
  );

  const retryDownload = useCallback(
    (record: DownloadRecord) => {
      const product = products.find((p) => p.id === record.productId);
      if (product) {
        triggerDownload(product);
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

  // Supabase Auth flows
  const startEmailAuth = useCallback(
    (email: string): { nextRoute: '/auth/login' | '/auth/signup' } => {
      const clean = email.trim().toLowerCase();
      setPendingAuthEmail(clean);
      // Avoid account enumeration against backend; login screen provides direct signup link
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
              expiresAt: issueRes.expiresAt ?? Date.now() + 5 * 60 * 1000,
              resendAvailableAt: issueRes.resendAvailableAt ?? Date.now() + 30 * 1000,
              attemptsRemaining: issueRes.attemptsRemaining ?? 5,
              initialError: null,
            });
          } else {
            setPendingAdminSecurity((prev) => ({
              email: cleanEmail,
              expiresAt: issueRes.expiresAt ?? prev?.expiresAt ?? Date.now() + 5 * 60 * 1000,
              resendAvailableAt: issueRes.resendAvailableAt ?? prev?.resendAvailableAt ?? 0,
              attemptsRemaining: prev?.attemptsRemaining ?? 5,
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
              expiresAt: res.expiresAt ?? prev.expiresAt,
              resendAvailableAt: res.resendAvailableAt ?? prev.resendAvailableAt,
            }
          : prev
      );
      return { ok: false, error: res.error || 'Unable to send verification code.' };
    }

    setPendingAdminSecurity((prev) => ({
      email: prev?.email || sessionData.session?.user?.email || '',
      expiresAt: res.expiresAt ?? Date.now() + 5 * 60 * 1000,
      resendAvailableAt: res.resendAvailableAt ?? Date.now() + 30 * 1000,
      attemptsRemaining: res.attemptsRemaining ?? 5,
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
        if (typeof res.attemptsRemaining === 'number') {
          setPendingAdminSecurity((prev) =>
            prev
              ? {
                  ...prev,
                  attemptsRemaining: res.attemptsRemaining!,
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
    if (now < activeOtpRecord.resendAvailableAt) {
      const secs = Math.ceil((activeOtpRecord.resendAvailableAt - now) / 1000);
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

  // Admin operations (protected by role + verified 2FA + Supabase RLS)
  const recordAdminLog = useCallback(
    (action: string, targetName: string) => {
      if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) return;
      const entry: AdminActivityLog = {
        id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        actorEmail: currentUser.email,
        action,
        targetName,
        timestamp: new Date().toISOString(),
      };
      setAdminLogs((prev) => [entry, ...prev].slice(0, 50));
      supabase
        .from('admin_logs')
        .insert({
          id: entry.id,
          actor_email: entry.actorEmail,
          action: entry.action,
          target_name: entry.targetName,
          timestamp: entry.timestamp,
        })
        .then(() => {});
    },
    [adminSessionVerified, currentUser]
  );

  const upsertProduct = useCallback(
    (product: Product) => {
      if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) return;
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        return exists
          ? prev.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev];
      });
      supabase
        .from('products')
        .upsert(mapProductToRow(product), { onConflict: 'id' })
        .then(({ error }) => {
          if (error) showToast(error.message);
        });
      recordAdminLog('Saved product', product.name);
    },
    [adminSessionVerified, currentUser, recordAdminLog, showToast]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) return;
      const target = products.find((p) => p.id === id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      supabase
        .from('products')
        .delete()
        .eq('id', id)
        .then(({ error }) => {
          if (error) showToast(error.message);
        });
      if (target) recordAdminLog('Deleted product', target.name);
    },
    [adminSessionVerified, currentUser, products, recordAdminLog, showToast]
  );

  const setProductStatus = useCallback(
    (id: string, status: PublishStatus) => {
      if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) return;
      const target = products.find((p) => p.id === id);
      const updatedAt = new Date().toISOString();
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, status, updatedAt } : p))
      );
      supabase
        .from('products')
        .update({ status, updated_at: updatedAt })
        .eq('id', id)
        .then(({ error }) => {
          if (error) showToast(error.message);
        });
      if (target) recordAdminLog(`Changed status to ${status}`, target.name);
    },
    [adminSessionVerified, currentUser, products, recordAdminLog, showToast]
  );

  const bumpProductVersion = useCallback(
    (
      id: string,
      version: string,
      releaseNotes: string,
      fileSize: string,
      fileName: string
    ) => {
      if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) return;
      const today = new Date().toISOString().slice(0, 10);
      const updatedAt = new Date().toISOString();
      const target = products.find((p) => p.id === id);
      if (!target) return;

      const nextHistory = [
        {
          version,
          releaseDate: today,
          releaseNotes,
          fileSize,
          fileName,
        },
        ...target.versionHistory,
      ];

      setProducts((prev) =>
        prev.map((p) =>
          p.id === id
            ? {
                ...p,
                version,
                whatsNew: releaseNotes,
                downloadSize: fileSize,
                fileName,
                updatedAt,
                versionHistory: nextHistory,
              }
            : p
        )
      );

      supabase
        .from('products')
        .update({
          version,
          whats_new: releaseNotes,
          download_size: fileSize,
          file_name: fileName,
          updated_at: updatedAt,
          version_history: nextHistory,
        })
        .eq('id', id)
        .then(({ error }) => {
          if (error) showToast(error.message);
        });

      recordAdminLog(`Published v${version}`, target.name);
    },
    [adminSessionVerified, currentUser, products, recordAdminLog, showToast]
  );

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
      recordAdminLog('Updated collection', collection.title);
    },
    [adminSessionVerified, currentUser, recordAdminLog, showToast]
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
        upsertProduct,
        deleteProduct,
        setProductStatus,
        bumpProductVersion,
        upsertCollection,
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
