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
    adminSessionVerified,
    navigate,
    goBack,
    signOut,
    downloads,
    purchases,
    wishlistIds,
  } = useStore();

  return (
    <div className="min-h-screen bg-white pb-16 dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
            Account
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <section className="rounded-[28px] bg-[#F5F5F5] p-6 dark:bg-[#141414]">
          {currentUser ? (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#090909] text-[17px] font-bold text-white shadow-xs dark:bg-white dark:text-[#090909]">
                  {currentUser.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-[18px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                    {currentUser.fullName}
                  </h2>
                  <p className="truncate text-[12px] text-[#737373] dark:text-[#B3B3B3]">
                    {currentUser.email}
                  </p>
                  <span className="mt-1.5 inline-flex items-center rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
                    {currentUser.role === 'admin' ? 'Administrator' : 'Member'}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-full border border-[#E5E5E5] bg-white px-5 py-2 text-[12px] font-semibold text-[#090909] shadow-xs transition-colors hover:bg-[#090909] hover:text-white dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-3.5">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#EBEBEB] text-[#090909] dark:bg-[#262626] dark:text-white">
                  <User className="h-5 w-5" strokeWidth={2} />
                </div>
                <div>
                  <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                    Guest Browsing
                  </h2>
                  <p className="text-[12px] text-[#737373] dark:text-[#B3B3B3]">
                    Sign in to sync your wishlist, purchases, and account download history.
                  </p>
                </div>
              </div>
              <div className="mt-5 flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/auth')}
                  className="min-h-[44px] rounded-full bg-[#090909] px-6 py-2.5 text-[12px] font-bold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => navigate('/auth/signup')}
                  className="min-h-[44px] rounded-full border border-[#E5E5E5] bg-white px-6 py-2.5 text-[12px] font-bold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                >
                  Create Account
                </button>
              </div>
            </div>
          )}
        </section>

        <section className="mt-6 divide-y divide-[#E5E5E5] overflow-hidden rounded-[28px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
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
                className="flex min-h-[64px] w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[#EBEBEB] dark:hover:bg-[#1E1E1E]"
              >
                <div className="flex items-center gap-3.5">
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white text-[#090909] dark:bg-[#262626] dark:text-white">
                    <Icon className="h-4 w-4" strokeWidth={2} />
                  </span>
                  <span className="font-display text-[14px] font-bold text-[#090909] dark:text-white">
                    {row.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[12px] text-[#737373] dark:text-[#B3B3B3]">
                  <span className="font-mono-tabular rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#090909] dark:bg-[#262626] dark:text-white">
                    {row.meta}
                  </span>
                  <ChevronRight className="h-4 w-4" />
                </div>
              </button>
            );
          })}

          {currentUser?.role === 'admin' && adminSessionVerified && (
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="flex min-h-[64px] w-full items-center justify-between px-5 py-3.5 text-left transition-colors hover:bg-[#EBEBEB] dark:hover:bg-[#1E1E1E]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-[#090909] text-white dark:bg-white dark:text-[#090909]">
                  <Shield className="h-4 w-4" strokeWidth={2} />
                </span>
                <div>
                  <span className="block font-display text-[14px] font-bold text-[#090909] dark:text-white">
                    Admin Publishing Dashboard
                  </span>
                  <span className="block text-[11px] text-[#737373] dark:text-[#B3B3B3]">
                    2FA-verified administrator access
                  </span>
                </div>
              </div>
              <ChevronRight className="h-4 w-4 text-[#737373] dark:text-[#B3B3B3]" />
            </button>
          )}
        </section>
      </main>
    </div>
  );
};
