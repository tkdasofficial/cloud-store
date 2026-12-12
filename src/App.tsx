import React from 'react';
import { StoreProvider, useStore } from './context/StoreContext';
import { GlobalHeader } from './components/GlobalHeader';
import { BottomNav } from './components/BottomNav';
import { RouteSeoManager } from './components/RouteSeoManager';
import { LAST_ACTIVE_PAGE_STORAGE_KEY, shouldShowGlobalHeader } from './utils/navigation';
import { HomePage } from './pages/HomePage';
import { AppsPage } from './pages/AppsPage';
import { GamesPage } from './pages/GamesPage';
import { BooksPage } from './pages/BooksPage';
import { AssetsPage } from './pages/AssetsPage';
import { SearchPage } from './pages/SearchPage';
import { SearchResultsPage } from './pages/SearchResultsPage';
import { ProductDetailsPage } from './pages/ProductDetailsPage';
import {
  AuthEntryPage,
  ForgotPasswordPage,
  LoginPage,
  ResetPasswordPage,
  SecurityPage,
  SignupPage,
  VerifyOtpPage,
} from './pages/AuthPages';
import { AccountPage } from './pages/AccountPage';
import { SettingsPage } from './pages/SettingsPage';
import { DownloadsPage, PurchasesPage, WishlistPage } from './pages/LibraryPages';
import {
  ContactSupportPage,
  PrivacyPolicyPage,
  TermsOfServicePage,
} from './pages/LegalPages';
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
              window.location.assign('/');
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
      navigate('/', { replace: true });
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

const RouterView: React.FC = () => {
  const { pathname, toastMessage, navigate } = useStore();
  const showHeader = shouldShowGlobalHeader(pathname);

  const renderPage = () => {
    if (pathname === '/') return <HomePage />;
    if (pathname === '/apps') return <AppsPage />;
    if (pathname === '/games') return <GamesPage />;
    if (pathname === '/books') return <BooksPage />;
    if (pathname === '/assets') return <AssetsPage />;
    if (pathname === '/search') return <SearchPage />;
    if (pathname === '/search/results') return <SearchResultsPage />;
    if (pathname.startsWith('/product/')) {
      const id = pathname.replace('/product/', '');
      return <ProductDetailsPage productId={id} />;
    }
    if (pathname === '/account') return <AccountPage />;
    if (pathname === '/settings') return <SettingsPage />;
    if (pathname === '/downloads') return <DownloadsPage />;
    if (pathname === '/purchases') return <PurchasesPage />;
    if (pathname === '/wishlist') return <WishlistPage />;
    if (pathname === '/privacy-policy') return <PrivacyPolicyPage />;
    if (pathname === '/terms-of-service') return <TermsOfServicePage />;
    if (pathname === '/contact') return <ContactSupportPage />;
    if (pathname === '/auth') return <AuthEntryPage />;
    if (pathname === '/auth/login') return <LoginPage />;
    if (pathname === '/auth/signup') return <SignupPage />;
    if (pathname === '/auth/verify') return <VerifyOtpPage />;
    if (pathname === '/auth/forgot-password') return <ForgotPasswordPage />;
    if (pathname === '/auth/reset-password') return <ResetPasswordPage />;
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
            This Cloud Store page could not be located.
          </p>
          <button
            type="button"
            onClick={() => navigate('/')}
            className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Go to Store Home
          </button>
        </div>
      </main>
    );
  };

  return (
    <div className="min-h-screen bg-white text-[#090909] transition-colors duration-150 dark:bg-[#090909] dark:text-white">
      <RouteSeoManager />
      {showHeader && <GlobalHeader />}
      {renderPage()}
      <BottomNav />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-[76px] left-1/2 z-50 -translate-x-1/2 rounded-full bg-[#090909] px-5 py-2.5 text-xs font-medium text-white shadow-lg dark:bg-white dark:text-[#090909]"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <StoreErrorBoundary>
      <StoreProvider>
        <RouterView />
      </StoreProvider>
    </StoreErrorBoundary>
  );
}
