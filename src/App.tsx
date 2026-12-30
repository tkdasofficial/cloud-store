import React, { Suspense } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { GlobalHeader } from './components/GlobalHeader';
import { BottomNav } from './components/BottomNav';
import { RouteSeoManager } from './components/RouteSeoManager';
import {
  ADMIN_BASE_PATH,
  DEFAULT_HOME_PATH,
  isAdminPath,
  LAST_ACTIVE_PAGE_STORAGE_KEY,
  PUBLIC_TRUST_PATHS,
  resolveLegacyRedirect,
  shouldShowGlobalHeader,
} from './utils/navigation';
import { getProductPath, parseCreatorRoute, parseProductRoute } from './utils/productUrl';
import { parseCategoryFilterRoute } from './utils/catalogFilters';
import { installGlobalInteractionFeedback } from './utils/soundEffects';
import { AppsPage } from './pages/AppsPage';
import { GamesPage } from './pages/GamesPage';
import { BooksPage } from './pages/BooksPage';
import { AssetsPage } from './pages/AssetsPage';
import { CategoryFilterPage } from './pages/CategoryFilterPage';
import { SearchPage } from './pages/SearchPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';

// Route-level code splitting for secondary, legal, creator, account, auth, and admin chunks
const AdminRouter = React.lazy(() =>
  import('./pages/admin/AdminRouter').then((m) => ({ default: m.AdminRouter }))
);
const CreatorPage = React.lazy(() =>
  import('./pages/CreatorPage').then((m) => ({ default: m.CreatorPage }))
);
const AboutHeavenPage = React.lazy(() =>
  import('./pages/TrustPages').then((m) => ({ default: m.AboutHeavenPage }))
);
const ContactPage = React.lazy(() =>
  import('./pages/TrustPages').then((m) => ({ default: m.ContactPage }))
);
const RefundsPage = React.lazy(() =>
  import('./pages/TrustPages').then((m) => ({ default: m.RefundsPage }))
);
const LicensingPage = React.lazy(() =>
  import('./pages/TrustPages').then((m) => ({ default: m.LicensingPage }))
);
const CopyrightTakedownPage = React.lazy(() =>
  import('./pages/TrustPages').then((m) => ({ default: m.CopyrightTakedownPage }))
);
const PrivacyPolicyPage = React.lazy(() =>
  import('./pages/privacy-policy').then((m) => ({ default: m.PrivacyPolicyPage }))
);
const TermsOfServicePage = React.lazy(() =>
  import('./pages/terms-service').then((m) => ({ default: m.TermsOfServicePage }))
);
const SupportPage = React.lazy(() =>
  import('./pages/support').then((m) => ({ default: m.SupportPage }))
);
const FaqPage = React.lazy(() =>
  import('./pages/faq').then((m) => ({ default: m.FaqPage }))
);
const AccountPage = React.lazy(() =>
  import('./pages/AccountPage').then((m) => ({ default: m.AccountPage }))
);
const SettingsPage = React.lazy(() =>
  import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage }))
);
const DownloadsPage = React.lazy(() =>
  import('./pages/LibraryPages').then((m) => ({ default: m.DownloadsPage }))
);
const PurchasesPage = React.lazy(() =>
  import('./pages/LibraryPages').then((m) => ({ default: m.PurchasesPage }))
);
const WishlistPage = React.lazy(() =>
  import('./pages/LibraryPages').then((m) => ({ default: m.WishlistPage }))
);
const AuthEntryPage = React.lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.AuthEntryPage }))
);
const GettingStartedPage = React.lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.GettingStartedPage }))
);
const SecurityPage = React.lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.SecurityPage }))
);
const VerifyOtpPage = React.lazy(() =>
  import('./pages/AuthPages').then((m) => ({ default: m.VerifyOtpPage }))
);

const RouteLoadingFallback: React.FC = () => (
  <div className="flex min-h-[60vh] items-center justify-center bg-white dark:bg-black">
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#090909]/20 border-t-[#090909] dark:border-white/20 dark:border-t-white" />
  </div>
);

class StoreErrorBoundary extends React.Component<
  { children: React.ReactNode },
  { hasError: boolean }
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen flex-col items-center justify-center bg-white p-6 text-center text-[#090909] dark:bg-[#090909] dark:text-white">
          <h1 className="font-display text-[22px] font-bold tracking-[-0.02em]">
            Something went wrong
          </h1>
          <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3]">
            Reload the application to restore your Cloud Store session.
          </p>
          <button
            type="button"
            onClick={() => {
              try {
                localStorage.removeItem(LAST_ACTIVE_PAGE_STORAGE_KEY);
              } catch {
                // Ignore storage errors
              }
              window.location.assign(DEFAULT_HOME_PATH);
            }}
            className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Reload Store
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

const AdminRouteGuard: React.FC<{ pathname: string }> = ({ pathname }) => {
  const {
    authLoading,
    currentUser,
    adminSessionVerified,
    pendingAdminSecurity,
    navigate,
    showToast,
  } = useStore();

  React.useEffect(() => {
    if (authLoading) return;
    if (pendingAdminSecurity) {
      navigate('/auth/security', { replace: true });
      return;
    }
    if (!currentUser) {
      navigate('/auth', { replace: true });
      return;
    }
    if (currentUser.role !== 'admin' || !adminSessionVerified) {
      showToast('Administrator verification required.');
      navigate(DEFAULT_HOME_PATH, { replace: true });
      return;
    }
    if (pathname === ADMIN_BASE_PATH) {
      navigate(`${ADMIN_BASE_PATH}/dashboard`, { replace: true });
    }
  }, [
    authLoading,
    currentUser,
    adminSessionVerified,
    pendingAdminSecurity,
    pathname,
    navigate,
    showToast,
  ]);

  if (
    authLoading ||
    pendingAdminSecurity ||
    !currentUser ||
    currentUser.role !== 'admin' ||
    !adminSessionVerified
  ) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-[#090909]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#090909]/20 border-t-[#090909] dark:border-white/20 dark:border-t-white" />
      </div>
    );
  }

  return (
    <Suspense fallback={<RouteLoadingFallback />}>
      <AdminRouter pathname={pathname} />
    </Suspense>
  );
};

const LegacyRedirect: React.FC<{ to: string }> = ({ to }) => {
  const { navigate } = useStore();
  React.useEffect(() => {
    navigate(to, { replace: true });
  }, [navigate, to]);
  return (
    <div className="flex min-h-screen items-center justify-center bg-white dark:bg-[#090909]">
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#090909]/20 border-t-[#090909] dark:border-white/20 dark:border-t-white" />
    </div>
  );
};

const ProductRouteView: React.FC<{ pathname: string }> = ({ pathname }) => {
  const { getProductById, catalogLoading, navigate } = useStore();
  const parsed = parseProductRoute(pathname);
  const product = parsed ? getProductById(parsed.identifier) : undefined;
  const canonicalPath = product ? getProductPath(product) : null;

  React.useEffect(() => {
    if (catalogLoading || !product || !canonicalPath) return;
    if (pathname !== canonicalPath) {
      navigate(canonicalPath, { replace: true });
    }
  }, [catalogLoading, product, canonicalPath, pathname, navigate]);

  if (!parsed) return null;
  return <ProductDetailsPage productId={parsed.identifier} />;
};

const MaintenanceScreen: React.FC = () => {
  const { storeConfig, navigate } = useStore();
  return (
    <main className="mx-auto flex min-h-screen max-w-lg flex-col items-center justify-center px-6 py-16 text-center">
      <div className="w-full rounded-[28px] border border-[#E5E5E5] bg-[#F5F5F5] p-8 dark:border-[#242424] dark:bg-[#141414]">
        <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-[#525252] dark:text-[#A3A3A3]">
          {storeConfig.storeName}
        </p>
        <h1 className="mt-3 font-display text-[24px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
          Temporarily Under Maintenance
        </h1>
        <p className="mt-3 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
          We are currently performing scheduled updates. Please check back shortly.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            type="button"
            onClick={() => navigate('/support')}
            className="min-h-[42px] rounded-full bg-[#090909] px-5 py-2 text-[12px] font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Support
          </button>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="min-h-[42px] rounded-full border border-[#E5E5E5] bg-white px-5 py-2 text-[12px] font-bold text-[#090909] hover:bg-[#EBEBEB] dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
          >
            Sign In
          </button>
        </div>
      </div>
    </main>
  );
};

const RouterView: React.FC = () => {
  const {
    pathname,
    toastMessage,
    navigate,
    authLoading,
    currentUser,
    adminSessionVerified,
    storeConfig,
  } = useStore();

  const legacyTarget = resolveLegacyRedirect(pathname);

  React.useEffect(() => {
    const cleanupFeedback = installGlobalInteractionFeedback();

    const handleContextMenu = (event: MouseEvent) => {
      const target = event.target;
      if (
        target instanceof Element &&
        target.closest('input, textarea, [contenteditable="true"], [contenteditable=""]')
      ) {
        return;
      }
      event.preventDefault();
    };

    window.addEventListener('contextmenu', handleContextMenu);

    return () => {
      cleanupFeedback();
      window.removeEventListener('contextmenu', handleContextMenu);
    };
  }, []);

  // Ensure newly registered non-admin users finish Getting Started before browsing protected states
  React.useEffect(() => {
    if (authLoading || legacyTarget) return;
    if (
      currentUser &&
      currentUser.role !== 'admin' &&
      currentUser.profileCompleted === false &&
      pathname !== '/auth/getting-started' &&
      !PUBLIC_TRUST_PATHS.has(pathname)
    ) {
      navigate('/auth/getting-started', { replace: true });
    }
  }, [authLoading, currentUser, legacyTarget, navigate, pathname]);

  if (legacyTarget) {
    return <LegacyRedirect to={legacyTarget} />;
  }

  const isPublicPolicyOrSupport = PUBLIC_TRUST_PATHS.has(pathname);
  const isAuthOrAdmin =
    pathname === '/auth' || pathname.startsWith('/auth/') || isAdminPath(pathname);
  const isVerifiedAdmin = Boolean(currentUser?.role === 'admin' && adminSessionVerified);

  if (storeConfig.maintenanceMode && !isVerifiedAdmin && !isAuthOrAdmin && !isPublicPolicyOrSupport) {
    return (
      <div className="min-h-screen bg-white text-[#090909] dark:bg-[#090909] dark:text-white">
        <RouteSeoManager />
        <MaintenanceScreen />
      </div>
    );
  }

  const showHeader = shouldShowGlobalHeader(pathname);

  const renderPage = () => {
    if (pathname === '/') return <AppsPage isHome />;
    if (pathname === '/apps') return <AppsPage />;
    if (pathname === '/games') return <GamesPage />;
    if (pathname === '/books') return <BooksPage />;
    if (pathname === '/assets') return <AssetsPage />;
    const filterRoute = parseCategoryFilterRoute(pathname);
    if (filterRoute) {
      return (
        <CategoryFilterPage
          category={filterRoute.category}
          filterSlug={filterRoute.filterSlug}
        />
      );
    }
    const creatorRoute = parseCreatorRoute(pathname);
    if (creatorRoute) {
      return <CreatorPage kind={creatorRoute.kind} slug={creatorRoute.slug} />;
    }
    if (pathname === '/search') return <SearchPage />;
    if (pathname === '/search/results') return <SearchResultsPage />;
    if (parseProductRoute(pathname)) {
      return <ProductRouteView pathname={pathname} />;
    }
    if (pathname === '/account') return <AccountPage />;
    if (pathname === '/settings') return <SettingsPage />;
    if (pathname === '/downloads') return <DownloadsPage />;
    if (pathname === '/purchases') return <PurchasesPage />;
    if (pathname === '/wishlist') return <WishlistPage />;
    if (pathname === '/about') return <AboutHeavenPage />;
    if (pathname === '/contact') return <ContactPage />;
    if (pathname === '/refunds') return <RefundsPage />;
    if (pathname === '/licensing') return <LicensingPage />;
    if (pathname === '/copyright-takedown') return <CopyrightTakedownPage />;
    if (pathname === '/privacy-policy') return <PrivacyPolicyPage />;
    if (pathname === '/terms-service') return <TermsOfServicePage />;
    if (pathname === '/support') return <SupportPage />;
    if (pathname === '/faq') return <FaqPage />;
    if (pathname === '/auth') return <AuthEntryPage />;
    if (pathname === '/auth/verify') return <VerifyOtpPage />;
    if (pathname === '/auth/getting-started') return <GettingStartedPage />;
    if (pathname === '/auth/security') return <SecurityPage />;
    if (isAdminPath(pathname)) {
      return <AdminRouteGuard pathname={pathname} />;
    }

    return (
      <main className="mx-auto max-w-lg px-4 py-20 text-center">
        <div className="rounded-[28px] bg-[#F5F5F5] p-8 dark:bg-[#141414]">
          <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
            Page Not Found
          </h1>
          <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3]">
            This {storeConfig.storeName} page could not be located.
          </p>
          <a
            href={DEFAULT_HOME_PATH}
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              navigate(DEFAULT_HOME_PATH);
            }}
            className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Go to Home
          </a>
        </div>
      </main>
    );
  };

  return (
    <div className="theme-smooth min-h-screen bg-white text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <RouteSeoManager />
      {showHeader && <GlobalHeader />}
      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 10, scale: 0.994 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: -6, scale: 0.996 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        >
          <Suspense fallback={<RouteLoadingFallback />}>{renderPage()}</Suspense>
        </motion.div>
      </AnimatePresence>
      <BottomNav />

      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key={toastMessage}
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: 18, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.95 }}
            transition={{ type: 'spring', stiffness: 460, damping: 32 }}
            className="fixed bottom-[76px] left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#090909] px-5 py-2.5 text-xs font-medium text-white shadow-lg dark:bg-white dark:text-[#090909]"
          >
            {toastMessage}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <StoreErrorBoundary>
        <StoreProvider>
          <RouterView />
        </StoreProvider>
      </StoreErrorBoundary>
    </MotionConfig>
  );
}
