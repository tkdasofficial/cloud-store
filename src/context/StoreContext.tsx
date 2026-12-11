import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AdminActivityLog,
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
import { SEED_COLLECTIONS, SEED_PRODUCTS, SEED_USERS_RAW } from '../data/seedCatalog';
import {
  createOtpRecord,
  hashValue,
  validateEmailFormat,
  validatePasswordStrength,
  verifyOtpAttempt,
} from '../utils/auth';
import { normalizeSearchHistory } from '../utils/search';
import { normalizePathname } from '../utils/navigation';

import { DEFAULT_CATEGORY_FILTERS, type CategoryFilterConfigMap } from '../utils/catalogFilters';

const STORAGE_KEYS = {
  products: 'heaven_store_products_v1',
  collections: 'heaven_store_collections_v1',
  categoryConfig: 'heaven_store_category_config_v1',
  users: 'heaven_store_users_v1',
  sessionUserId: 'heaven_store_session_uid_v1',
  downloads: 'heaven_store_downloads_v1',
  purchases: 'heaven_store_purchases_v1',
  wishlist: 'heaven_store_wishlist_v1',
  recentSearches: 'heaven_store_recent_searches_v1',
  settings: 'heaven_store_settings_v1',
  adminLogs: 'heaven_store_admin_logs_v1',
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
  pendingAuthEmail: string;
  setPendingAuthEmail: (email: string) => void;
  pendingSignup: PendingSignupPayload | null;
  otpPurpose: 'signup' | 'reset';
  activeOtpRecord: OtpRecord | null;
  simulatedInboxOtp: string | null;
  startEmailAuth: (email: string) => { nextRoute: '/auth/login' | '/auth/signup' };
  beginSignup: (payload: PendingSignupPayload) => Promise<{ ok: boolean; error?: string }>;
  loginWithPassword: (email: string, password: string) => Promise<{ ok: boolean; error?: string }>;
  requestPasswordReset: (email: string) => Promise<{ ok: boolean; error?: string }>;
  resendOtp: () => Promise<{ ok: boolean; error?: string }>;
  verifyOtpAndComplete: (
    code: string,
    newPassword?: string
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

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [pathname, setPathname] = useState<string>(() =>
    normalizePathname(window.location.pathname || '/')
  );
  const [isExpandedSearch, setExpandedSearch] = useState(false);
  const [isFullscreenViewer, setFullscreenViewer] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const [settings, setSettings] = useState<StoreSettings>(() =>
    readJson<StoreSettings>(STORAGE_KEYS.settings, {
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
    writeJson(STORAGE_KEYS.settings, settings);
  }, [settings]);

  // Catalog & Collections
  const [products, setProducts] = useState<Product[]>(() =>
    readJson<Product[]>(STORAGE_KEYS.products, SEED_PRODUCTS)
  );
  const [collections, setCollections] = useState<StoreCollection[]>(() =>
    readJson<StoreCollection[]>(STORAGE_KEYS.collections, SEED_COLLECTIONS)
  );
  const [categoryConfig, setCategoryConfig] = useState<CategoryFilterConfigMap>(() =>
    readJson<CategoryFilterConfigMap>(STORAGE_KEYS.categoryConfig, DEFAULT_CATEGORY_FILTERS)
  );
  const [categoryFilters, setCategoryFilters] = useState<Record<ProductCategory, string>>({
    apps: 'For You',
    games: 'For You',
    books: 'For You',
    assets: 'For You',
  });
  const [catalogLoading, setCatalogLoading] = useState(false);
  const [catalogError, setCatalogError] = useState<string | null>(null);
  const [adminLogs, setAdminLogs] = useState<AdminActivityLog[]>(() =>
    readJson<AdminActivityLog[]>(STORAGE_KEYS.adminLogs, [])
  );

  useEffect(() => {
    writeJson(STORAGE_KEYS.products, products);
  }, [products]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.collections, collections);
  }, [collections]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.categoryConfig, categoryConfig);
  }, [categoryConfig]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.adminLogs, adminLogs);
  }, [adminLogs]);

  // Users initialization (async password hashing on first boot if empty)
  const [users, setUsers] = useState<UserAccount[]>(() =>
    readJson<UserAccount[]>(STORAGE_KEYS.users, [])
  );
  const [sessionUserId, setSessionUserId] = useState<string | null>(() =>
    readJson<string | null>(STORAGE_KEYS.sessionUserId, null)
  );

  useEffect(() => {
    if (users.length === 0) {
      Promise.all(
        SEED_USERS_RAW.map(async (u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          passwordHash: await hashValue(u.plainPassword),
          role: u.role,
          verified: u.verified,
          createdAt: u.createdAt,
        }))
      ).then((seeded) => {
        setUsers(seeded);
        writeJson(STORAGE_KEYS.users, seeded);
      });
    } else {
      writeJson(STORAGE_KEYS.users, users);
    }
  }, [users]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.sessionUserId, sessionUserId);
  }, [sessionUserId]);

  const currentUser = useMemo(
    () => users.find((u) => u.id === sessionUserId) ?? null,
    [users, sessionUserId]
  );

  // User library state
  const [allDownloads, setAllDownloads] = useState<DownloadRecord[]>(() =>
    readJson<DownloadRecord[]>(STORAGE_KEYS.downloads, [])
  );
  const [allPurchases, setAllPurchases] = useState<PurchaseRecord[]>(() =>
    readJson<PurchaseRecord[]>(STORAGE_KEYS.purchases, [])
  );
  const [wishlistByUser, setWishlistByUser] = useState<Record<string, string[]>>(() =>
    readJson<Record<string, string[]>>(STORAGE_KEYS.wishlist, {})
  );
  const [recentSearches, setRecentSearches] = useState<string[]>(() =>
    readJson<string[]>(STORAGE_KEYS.recentSearches, [
      'Monolith',
      'GLB',
      'Void Horizon',
      'EPUB',
    ])
  );
  const [activeDownloads, setActiveDownloads] = useState<Record<string, number>>({});

  useEffect(() => {
    writeJson(STORAGE_KEYS.downloads, allDownloads);
  }, [allDownloads]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.purchases, allPurchases);
  }, [allPurchases]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.wishlist, wishlistByUser);
  }, [wishlistByUser]);

  useEffect(() => {
    writeJson(STORAGE_KEYS.recentSearches, recentSearches);
  }, [recentSearches]);

  const downloads = useMemo(() => {
    const uid = currentUser?.id ?? 'guest';
    return allDownloads.filter((d) => d.userId === uid);
  }, [allDownloads, currentUser]);

  const purchases = useMemo(() => {
    if (!currentUser) return [];
    return allPurchases.filter((p) => p.userId === currentUser.id);
  }, [allPurchases, currentUser]);

  const wishlistIds = useMemo(() => {
    if (!currentUser) return [];
    return wishlistByUser[currentUser.id] ?? [];
  }, [wishlistByUser, currentUser]);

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
  const [simulatedInboxOtp, setSimulatedInboxOtp] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 3200);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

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

  const setTheme = useCallback((theme: ThemePreference) => {
    setSettings((prev) => ({ ...prev, theme }));
  }, []);

  const updateSettings = useCallback((partial: Partial<StoreSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const publishedProducts = useMemo(
    () => products.filter((p) => p.status === 'published'),
    [products]
  );

  const reloadCatalog = useCallback(() => {
    setCatalogLoading(true);
    setCatalogError(null);
    window.setTimeout(() => {
      try {
        const storedProducts = readJson<Product[]>(STORAGE_KEYS.products, SEED_PRODUCTS);
        setProducts(Array.isArray(storedProducts) ? storedProducts : SEED_PRODUCTS);
        setCatalogLoading(false);
      } catch {
        setCatalogError('Unable to refresh catalog records.');
        setCatalogLoading(false);
      }
    }, 120);
  }, []);

  const setCategoryFilter = useCallback((category: ProductCategory, filter: string) => {
    setCategoryFilters((prev) => ({ ...prev, [category]: filter }));
  }, []);

  const updateCategoryConfig = useCallback(
    (category: ProductCategory, filters: string[]) => {
      setCategoryConfig((prev) => ({
        ...prev,
        [category]: filters,
      }));
    },
    []
  );

  const getProductById = useCallback(
    (idOrSlug: string) => products.find((p) => p.id === idOrSlug || p.slug === idOrSlug),
    [products]
  );

  const addRecentSearch = useCallback((q: string) => {
    setRecentSearches((prev) => normalizeSearchHistory(prev, q));
  }, []);

  const clearRecentSearches = useCallback(() => {
    setRecentSearches([]);
  }, []);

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
          setAllDownloads((prev) => [record, ...prev]);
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
      const existing = wishlistByUser[currentUser.id] ?? [];
      const isAdded = existing.includes(productId);
      const next = isAdded
        ? existing.filter((id) => id !== productId)
        : [productId, ...existing];
      setWishlistByUser((prev) => ({
        ...prev,
        [currentUser.id]: next,
      }));
      showToast(isAdded ? 'Removed from Wishlist.' : 'Saved to Wishlist.');
      return { added: !isAdded };
    },
    [currentUser, showToast, wishlistByUser]
  );

  // Email-only auth flows (anti-enumeration at /auth entry, OTP verification for signup & recovery)
  const startEmailAuth = useCallback(
    (email: string): { nextRoute: '/auth/login' | '/auth/signup' } => {
      const clean = email.trim().toLowerCase();
      setPendingAuthEmail(clean);
      const exists = users.some((u) => u.email.toLowerCase() === clean);
      return {
        nextRoute: exists ? '/auth/login' : '/auth/signup',
      };
    },
    [users]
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
      if (users.some((u) => u.email.toLowerCase() === cleanEmail)) {
        return { ok: false, error: 'Unable to register with this email. Try signing in instead.' };
      }

      const { record, plainCode } = await createOtpRecord(cleanEmail, 'signup');
      setPendingAuthEmail(cleanEmail);
      setPendingSignup({ ...payload, email: cleanEmail });
      setOtpPurpose('signup');
      setActiveOtpRecord(record);
      setSimulatedInboxOtp(plainCode);
      return { ok: true };
    },
    [users]
  );

  const loginWithPassword = useCallback(
    async (email: string, password: string) => {
      const cleanEmail = email.trim().toLowerCase();
      const user = users.find((u) => u.email.toLowerCase() === cleanEmail);
      const candidateHash = await hashValue(password);
      if (!user || user.passwordHash !== candidateHash) {
        return { ok: false, error: 'Invalid email or password.' };
      }
      setSessionUserId(user.id);
      showToast(`Signed in as ${user.fullName}.`);
      return { ok: true };
    },
    [showToast, users]
  );

  const requestPasswordReset = useCallback(
    async (email: string) => {
      const cleanEmail = email.trim().toLowerCase();
      if (!validateEmailFormat(cleanEmail)) {
        return { ok: false, error: 'Enter a valid email address.' };
      }
      const { record, plainCode } = await createOtpRecord(cleanEmail, 'reset');
      setPendingAuthEmail(cleanEmail);
      setOtpPurpose('reset');
      setActiveOtpRecord(record);
      // Only show simulated delivery code if matching user exists locally
      const exists = users.some((u) => u.email.toLowerCase() === cleanEmail);
      setSimulatedInboxOtp(exists ? plainCode : null);
      return { ok: true };
    },
    [users]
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
    const { record, plainCode } = await createOtpRecord(activeOtpRecord.email, otpPurpose, now);
    setActiveOtpRecord(record);
    setSimulatedInboxOtp(plainCode);
    return { ok: true };
  }, [activeOtpRecord, otpPurpose]);

  const verifyOtpAndComplete = useCallback(
    async (code: string, newPassword?: string) => {
      if (!activeOtpRecord) {
        return { ok: false, error: 'Verification session expired. Request a new code.' };
      }
      const result = await verifyOtpAttempt(activeOtpRecord, code);
      setActiveOtpRecord(result.updatedRecord);
      if (!result.valid) {
        if (result.reason === 'expired') {
          return { ok: false, error: 'Verification code expired after 5 minutes. Resend a new code.' };
        }
        if (result.reason === 'locked') {
          return { ok: false, error: 'Too many failed attempts. Please request a new code.' };
        }
        if (result.reason === 'used') {
          return { ok: false, error: 'This code has already been used.' };
        }
        return {
          ok: false,
          error: `Incorrect 8-digit code. ${
            result.updatedRecord.maxAttempts - result.updatedRecord.attempts
          } attempts remaining.`,
        };
      }

      if (otpPurpose === 'signup' && pendingSignup) {
        const passwordHash = await hashValue(pendingSignup.password);
        const newUser: UserAccount = {
          id: `usr-${Date.now()}`,
          fullName: pendingSignup.fullName.trim(),
          email: pendingSignup.email,
          passwordHash,
          role: 'user',
          verified: true,
          createdAt: new Date().toISOString(),
        };
        setUsers((prev) => [...prev, newUser]);
        setSessionUserId(newUser.id);
        setPendingSignup(null);
        setActiveOtpRecord(null);
        setSimulatedInboxOtp(null);
        showToast('Email verified. Welcome to Cloud Store.');
        return { ok: true };
      }

      if (otpPurpose === 'reset') {
        if (!newPassword) {
          return { ok: false, error: 'Enter a new password.' };
        }
        const pwdCheck = validatePasswordStrength(newPassword);
        if (!pwdCheck.valid) {
          return { ok: false, error: pwdCheck.message };
        }
        const newHash = await hashValue(newPassword);
        setUsers((prev) =>
          prev.map((u) =>
            u.email.toLowerCase() === activeOtpRecord.email ? { ...u, passwordHash: newHash } : u
          )
        );
        setActiveOtpRecord(null);
        setSimulatedInboxOtp(null);
        showToast('Password updated. You can now sign in.');
        return { ok: true };
      }

      return { ok: false, error: 'Unable to complete verification.' };
    },
    [activeOtpRecord, otpPurpose, pendingSignup, showToast]
  );

  const signOut = useCallback(() => {
    setSessionUserId(null);
    showToast('Signed out.');
  }, [showToast]);

  const changePassword = useCallback(
    async (currentPwd: string, nextPwd: string) => {
      if (!currentUser) return { ok: false, error: 'Not signed in.' };
      const currentHash = await hashValue(currentPwd);
      if (currentHash !== currentUser.passwordHash) {
        return { ok: false, error: 'Current password is incorrect.' };
      }
      const check = validatePasswordStrength(nextPwd);
      if (!check.valid) return { ok: false, error: check.message };
      const nextHash = await hashValue(nextPwd);
      setUsers((prev) =>
        prev.map((u) => (u.id === currentUser.id ? { ...u, passwordHash: nextHash } : u))
      );
      showToast('Password changed.');
      return { ok: true };
    },
    [currentUser, showToast]
  );

  const deleteCurrentAccount = useCallback(() => {
    if (!currentUser) return;
    const uid = currentUser.id;
    setUsers((prev) => prev.filter((u) => u.id !== uid));
    setSessionUserId(null);
    showToast('Account removed.');
    navigate('/');
  }, [currentUser, navigate, showToast]);

  // Admin operations (protected by role check)
  const recordAdminLog = useCallback(
    (action: string, targetName: string) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      const entry: AdminActivityLog = {
        id: `log-${Date.now()}`,
        actorEmail: currentUser.email,
        action,
        targetName,
        timestamp: new Date().toISOString(),
      };
      setAdminLogs((prev) => [entry, ...prev].slice(0, 50));
    },
    [currentUser]
  );

  const upsertProduct = useCallback(
    (product: Product) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      setProducts((prev) => {
        const exists = prev.some((p) => p.id === product.id);
        return exists
          ? prev.map((p) => (p.id === product.id ? product : p))
          : [product, ...prev];
      });
      recordAdminLog('Saved product', product.name);
    },
    [currentUser, recordAdminLog]
  );

  const deleteProduct = useCallback(
    (id: string) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      const target = products.find((p) => p.id === id);
      setProducts((prev) => prev.filter((p) => p.id !== id));
      if (target) recordAdminLog('Deleted product', target.name);
    },
    [currentUser, products, recordAdminLog]
  );

  const setProductStatus = useCallback(
    (id: string, status: PublishStatus) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      const target = products.find((p) => p.id === id);
      setProducts((prev) =>
        prev.map((p) =>
          p.id === id ? { ...p, status, updatedAt: new Date().toISOString() } : p
        )
      );
      if (target) recordAdminLog(`Changed status to ${status}`, target.name);
    },
    [currentUser, products, recordAdminLog]
  );

  const bumpProductVersion = useCallback(
    (
      id: string,
      version: string,
      releaseNotes: string,
      fileSize: string,
      fileName: string
    ) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      const today = new Date().toISOString().slice(0, 10);
      setProducts((prev) =>
        prev.map((p) => {
          if (p.id !== id) return p;
          return {
            ...p,
            version,
            whatsNew: releaseNotes,
            downloadSize: fileSize,
            fileName,
            updatedAt: new Date().toISOString(),
            versionHistory: [
              {
                version,
                releaseDate: today,
                releaseNotes,
                fileSize,
                fileName,
              },
              ...p.versionHistory,
            ],
          };
        })
      );
      const target = products.find((p) => p.id === id);
      if (target) recordAdminLog(`Published v${version}`, target.name);
    },
    [currentUser, products, recordAdminLog]
  );

  const upsertCollection = useCallback(
    (collection: StoreCollection) => {
      if (!currentUser || currentUser.role !== 'admin') return;
      setCollections((prev) => {
        const exists = prev.some((c) => c.id === collection.id);
        return exists
          ? prev.map((c) => (c.id === collection.id ? collection : c))
          : [collection, ...prev];
      });
      recordAdminLog('Updated collection', collection.title);
    },
    [currentUser, recordAdminLog]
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
        pendingAuthEmail,
        setPendingAuthEmail,
        pendingSignup,
        otpPurpose,
        activeOtpRecord,
        simulatedInboxOtp,
        startEmailAuth,
        beginSignup,
        loginWithPassword,
        requestPasswordReset,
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
