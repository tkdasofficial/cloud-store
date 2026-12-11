import React from 'react';
import {
  ArrowLeft,
  Bookmark,
  ChevronRight,
  Download,
  LogOut,
  Settings,
  Shield,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const AccountPage: React.FC = () => {
  const {
    currentUser,
    navigate,
    goBack,
    signOut,
    downloads,
    purchases,
    wishlistIds,
  } = useStore();

  return (
    <div className="min-h-screen bg-white pb-16 dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
            Account
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        {/* Profile Card */}
        <section className="rounded-3xl border border-[#E5E5E5] bg-[#FAFAFA] p-6 dark:border-[#252525] dark:bg-[#121212]">
          {currentUser ? (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#090909] text-[17px] font-semibold text-white dark:bg-white dark:text-[#090909]">
                  {currentUser.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                    {currentUser.fullName}
                  </h2>
                  <p className="truncate text-[12px] text-[#888888]">{currentUser.email}</p>
                  <p className="mt-1 text-[11px] font-medium text-[#252525] dark:text-[#CCCCCC]">
                    {currentUser.role === 'admin' ? 'Administrator · Verified' : 'Member · Verified'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-[#E5E5E5] px-4 py-2 text-[12px] font-medium text-[#090909] hover:bg-[#E5E5E5]/60 dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#E5E5E5] bg-white dark:border-[#252525] dark:bg-[#191919]">
                  <User className="h-5 w-5 text-[#090909] dark:text-white" strokeWidth={1.75} />
                </div>
                <div>
                  <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                    Guest Browsing
                  </h2>
                  <p className="text-[12px] text-[#888888]">
                    Sign in to sync your wishlist, purchases, and account download history.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/auth/login')}
                  className="min-h-[44px] rounded-full bg-[#090909] px-6 py-2.5 text-[12px] font-medium text-white hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/auth/signup')}
                  className="min-h-[44px] rounded-full border border-[#E5E5E5] px-6 py-2.5 text-[12px] font-medium text-[#090909] hover:bg-[#E5E5E5]/60 dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
                >
                  Create Account
                </button>
              </div>
            </div>
          )}
        </section>

        {/* Navigation Links */}
        <section className="mt-6 divide-y divide-[#E5E5E5] overflow-hidden rounded-3xl border border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
          {(
            [
              {
                label: 'My Downloads',
                meta: `${downloads.length}`,
                path: '/downloads',
                icon: Download,
              },
              {
                label: 'My Purchases',
                meta: `${purchases.length}`,
                path: '/purchases',
                icon: ShoppingBag,
              },
              {
                label: 'Wishlist',
                meta: `${wishlistIds.length}`,
                path: '/wishlist',
                icon: Bookmark,
              },
              {
                label: 'Settings',
                meta: 'Appearance & Security',
                path: '/settings',
                icon: Settings,
              },
            ] as const
          ).map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.path}
                type="button"
                onClick={() => navigate(row.path)}
                className="flex min-h-[60px] w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#141414]"
              >
                <div className="flex items-center gap-3.5">
                  <Icon className="h-4 w-4 text-[#090909] dark:text-white" strokeWidth={1.75} />
                  <span className="text-[14px] font-medium text-[#090909] dark:text-white">
                    {row.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[12px] text-[#888888]">
                  <span className="font-mono-tabular">{row.meta}</span>
                  <ChevronRight className="h-4 w-4" />
                </div>
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => navigate('/admin')}
            className="flex min-h-[60px] w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#141414]"
          >
            <div className="flex items-center gap-3.5">
              <Shield className="h-4 w-4 text-[#090909] dark:text-white" strokeWidth={1.75} />
              <div>
                <span className="block text-[14px] font-medium text-[#090909] dark:text-white">
                  Admin Publishing Dashboard
                </span>
                <span className="block text-[11px] text-[#888888]">
                  {currentUser?.role === 'admin'
                    ? 'Authorized administrator access'
                    : 'Administrator role required'}
                </span>
              </div>
            </div>
            <ChevronRight className="h-4 w-4 text-[#888888]" />
          </button>
        </section>
      </main>
    </div>
  );
};
