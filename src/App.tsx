import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { StoreProvider, useStore } from './context/StoreContext';
import { GlobalHeader } from './components/GlobalHeader';
import { BottomNav } from './components/BottomNav';
import { RouteSeoManager } from './components/RouteSeoManager';
import {
  DEFAULT_HOME_PATH,
  LAST_ACTIVE_PAGE_STORAGE_KEY,
  resolveLegacyRedirect,
  shouldShowGlobalHeader,
} from './utils/navigation';
import { getProductPath, parseProductRoute } from './utils/productUrl';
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
import {
  AuthEntryPage,
  GettingStartedPage,
  SecurityPage,
  VerifyOtpPage,
} from './pages/AuthPages';
import { AccountPage } from './pages/AccountPage';
import { SettingsPage } from './pages/SettingsPage';
import { DownloadsPage, PurchasesPage, WishlistPage } from './pages/LibraryPages';
import { PrivacyPolicyPage } from './pages/privacy-policy';
import { TermsOfServicePage } from './pages/terms-service';
import { SupportPage } from './pages/support';
import { FaqPage } from './pages/faq';
import { AdminRouter } from './pages/admin/AdminRouter';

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
    if (pathname === '/admin') {
      navigate('/admin/dashboard', { replace: true });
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

  return <AdminRouter pathname={pathname} />;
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
            Admin Sign In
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
      pathname !== '/terms-service' &&
      pathname !== '/privacy-policy' &&
      pathname !== '/support' &&
      pathname !== '/faq'
    ) {
      navigate('/auth/getting-started', { replace: true });
    }
  }, [authLoading, currentUser, legacyTarget, navigate, pathname]);

  if (legacyTarget) {
    return <LegacyRedirect to={legacyTarget} />;
  }

  const isPublicPolicyOrSupport =
    pathname === '/terms-service' ||
    pathname === '/privacy-policy' ||
    pathname === '/support' ||
    pathname === '/faq';
  const isAuthOrAdmin =
    pathname === '/auth' ||
    pathname.startsWith('/auth/') ||
    pathname === '/admin' ||
    pathname.startsWith('/admin/');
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
    if (pathname === '/') return <LegacyRedirect to={DEFAULT_HOME_PATH} />;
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
    if (pathname === '/privacy-policy') return <PrivacyPolicyPage />;
    if (pathname === '/terms-service') return <TermsOfServicePage />;
    if (pathname === '/support') return <SupportPage />;
    if (pathname === '/faq') return <FaqPage />;
    if (pathname === '/auth') return <AuthEntryPage />;
    if (pathname === '/auth/verify') return <VerifyOtpPage />;
    if (pathname === '/auth/getting-started') return <GettingStartedPage />;
    if (pathname === '/auth/security') return <SecurityPage />;
    if (pathname === '/admin' || pathname.startsWith('/admin/')) {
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
          <button
            type="button"
            onClick={() => navigate(DEFAULT_HOME_PATH)}
            className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Go to Apps
          </button>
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
          {renderPage()}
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
