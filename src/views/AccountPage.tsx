import React from 'react';
import {
  Bookmark,
  ChevronRight,
  Download,
  HelpCircle,
  LogOut,
  Mail,
  Settings,
  Shield,
  ShoppingBag,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';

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

  const libraryRows = [
    {
      label: 'My Downloads',
      meta: `${downloads.length}`,
      path: '/downloads',
      icon: Download,
      badgeClass: 'bg-gradient-to-br from-[#0A84FF] to-[#0055D4] text-white',
    },
    {
      label: 'My Purchases',
      meta: `${purchases.length}`,
      path: '/purchases',
      icon: ShoppingBag,
      badgeClass: 'bg-gradient-to-br from-[#30D158] to-[#0B8F5F] text-white',
    },
    {
      label: 'Wishlist',
      meta: `${wishlistIds.length}`,
      path: '/wishlist',
      icon: Bookmark,
      badgeClass: 'bg-gradient-to-br from-[#FF6B4A] to-[#E83B5E] text-white',
    },
    {
      label: 'Settings',
      meta: '',
      path: '/settings',
      icon: Settings,
      badgeClass: 'bg-gradient-to-br from-[#525866] to-[#2A2F3A] text-white',
    },
  ] as const;

  const helpRows = [
    {
      label: 'Support',
      path: '/support',
      icon: Mail,
      badgeClass: 'bg-gradient-to-br from-[#D95BFF] to-[#8F24C7] text-white',
    },
    {
      label: 'FAQ',
      path: '/faq',
      icon: HelpCircle,
      badgeClass: 'bg-gradient-to-br from-[#FF4567] to-[#B81448] text-white',
    },
  ] as const;

  return (
    <div className="min-h-screen bg-[#F5F5F7] pb-16 text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader title="Account" onBack={goBack} maxWidthClassName="max-w-3xl" />

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-6 sm:px-6">
        <h1 className="sr-only">Account</h1>
        {/* Profile Card */}
        <section className="store-card-shadow rounded-[22px] bg-white p-6 dark:bg-[#1C1C1E]">
          {currentUser ? (
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="store-icon-shadow flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#0A84FF] via-[#0055D4] to-[#08266E] text-[18px] font-bold text-white">
                  {currentUser.fullName
                    .split(' ')
                    .map((n) => n[0])
                    .slice(0, 2)
                    .join('')
                    .toUpperCase()}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {currentUser.fullName}
                  </h2>
                  <p className="truncate text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">
                    {currentUser.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={signOut}
                className="inline-flex h-[40px] shrink-0 items-center justify-center gap-2 rounded-full bg-[#F2F2F7] px-5 text-[13.5px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2] active:scale-[0.97] dark:bg-[#2C2C2E] dark:text-[#FF6B6B] dark:hover:bg-[#3A2224]"
              >
                <LogOut className="h-4 w-4" strokeWidth={2} />
                <span>Sign Out</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-col justify-between gap-5 sm:flex-row sm:items-center">
              <div className="flex items-center gap-4">
                <div className="store-icon-shadow flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6D6AFF] to-[#4530C9] text-white">
                  <User className="h-6 w-6" strokeWidth={2} />
                </div>
                <div>
                  <h2 className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Sign in to Cloud Store
                  </h2>
                  <p className="mt-0.5 text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">
                    Sync your downloads, wishlist, and purchases.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="inline-flex h-[42px] shrink-0 items-center justify-center rounded-full bg-[#0071E3] px-6 text-[14px] font-semibold text-white shadow-[0_6px_16px_-4px_rgba(0,113,227,0.4)] transition-all hover:bg-[#0077ED] active:scale-[0.97] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
              >
                Get Started
              </button>
            </div>
          )}
        </section>

        {/* Library & Preferences Group */}
        <section className="store-card-shadow divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
          {libraryRows.map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.path}
                type="button"
                onClick={() => navigate(row.path)}
                className="flex min-h-[60px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] active:bg-black/[0.05] dark:hover:bg-white/[0.05] dark:active:bg-white/[0.08]"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] shadow-xs ${row.badgeClass}`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
                  </span>
                  <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {row.label}
                  </span>
                </div>
                <div className="flex items-center gap-2 text-[#8E8E93]">
                  {row.meta ? (
                    <span className="font-mono-tabular text-[14px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                      {row.meta}
                    </span>
                  ) : null}
                  <ChevronRight className="h-4 w-4" strokeWidth={2.2} />
                </div>
              </button>
            );
          })}

          {currentUser?.role === 'admin' && adminSessionVerified && (
            <button
              type="button"
              onClick={() => navigate('/security/dashboard')}
              className="flex min-h-[60px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#6D6AFF] to-[#4530C9] text-white shadow-xs">
                  <Shield className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Admin Dashboard
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
            </button>
          )}
        </section>

        {/* Help & Support Group */}
        <section className="store-card-shadow divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
          {helpRows.map((row) => {
            const Icon = row.icon;
            return (
              <button
                key={row.path}
                type="button"
                onClick={() => navigate(row.path)}
                className="flex min-h-[60px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
              >
                <div className="flex items-center gap-3.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] shadow-xs ${row.badgeClass}`}
                  >
                    <Icon className="h-[18px] w-[18px]" strokeWidth={2.1} />
                  </span>
                  <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {row.label}
                  </span>
                </div>
                <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
              </button>
            );
          })}
        </section>
      </main>
    </div>
  );
};
