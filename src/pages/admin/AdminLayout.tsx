import React, { useEffect, useState } from 'react';
import { ExternalLink, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  getAdminPageTitle,
  isAdminNavActive,
} from './adminNav';

import { HEAVEN_LOGO_URL } from '../../components/GlobalHeader';

interface AdminLayoutProps {
  children: React.ReactNode;
}

const PlayConsoleBrandMark: React.FC = () => (
  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#090909] dark:bg-white">
    <img
      src={HEAVEN_LOGO_URL}
      alt="HEAVEN"
      className="h-4.5 w-4.5 object-contain brightness-0 invert dark:invert-0"
    />
  </span>
);

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { pathname, navigate, signOut, currentUser } = useStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const pageTitle = getAdminPageTitle(pathname);

  useEffect(() => {
    setDrawerOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setDrawerOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [drawerOpen]);

  const handleSelectNav = (path: string) => {
    setDrawerOpen(false);
    navigate(path);
  };

  const renderNavSections = () => (
    <div className="space-y-5">
      {ADMIN_NAV_GROUPS.map((group) => {
        const groupItems = ADMIN_NAV_ITEMS.filter((item) => item.group === group);
        return (
          <div key={group}>
            <p className="px-3.5 text-[10px] font-bold uppercase tracking-[0.08em] text-[#737373] dark:text-[#808080]">
              {group}
            </p>
            <div className="mt-1.5 space-y-1">
              {groupItems.map((item) => {
                const Icon = item.icon;
                const active = isAdminNavActive(item, pathname);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-full px-3.5 text-left text-[13px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                        : 'text-[#525252] hover:bg-[#EBEBEB] hover:text-[#090909] dark:text-[#B3B3B3] dark:hover:bg-[#262626] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={active ? 2.2 : 1.9} />
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F5F5F5] text-[#090909] dark:bg-[#090909] dark:text-white">
      <div className="flex min-h-screen w-full">
        {/* Desktop Persistent Console Sidebar */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E5E5E5] lg:bg-white dark:lg:border-[#242424] dark:lg:bg-[#141414]">
          <div className="flex h-16 items-center justify-between border-b border-[#E5E5E5] px-4 dark:border-[#242424]">
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="flex items-center gap-2.5 rounded-full py-1 pr-2 text-left transition-colors hover:bg-black/5 dark:hover:bg-white/5"
            >
              <PlayConsoleBrandMark />
              <span className="font-display text-[15px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
                HEAVEN
              </span>
              <span className="rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#090909] dark:bg-[#262626] dark:text-white">
                Console
              </span>
            </button>
          </div>

          <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4">
            {renderNavSections()}
          </nav>

          <div className="border-t border-[#E5E5E5] p-3 dark:border-[#242424]">
            <div className="rounded-[20px] border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 py-3 dark:border-[#242424] dark:bg-[#1E1E1E]">
              <div className="flex items-center gap-1.5 text-[11px] font-bold text-[#090909] dark:text-white">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>2FA Active</span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[#525252] dark:text-[#B3B3B3]">
                {currentUser?.email}
              </p>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Dedicated Admin Header */}
          <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open Admin menu"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626] lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <p className="font-display truncate text-[16px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                    {pageTitle}
                  </p>
                  <p className="hidden truncate text-[11px] text-[#737373] dark:text-[#808080] sm:block lg:hidden">
                    HEAVEN Console · {currentUser?.email}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Storefront</span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </header>

          {/* Compact Mobile Quick-Scroll Section Strip */}
          <div className="border-b border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#141414] lg:hidden">
            <nav
              aria-label="Quick admin sections"
              className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-3 py-2.5 no-scrollbar sm:px-6"
            >
              {ADMIN_NAV_ITEMS.map((item) => {
                const active = isAdminNavActive(item, pathname);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3.5 text-[12px] font-semibold transition-colors ${
                      active
                        ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                        : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#1E1E1E] dark:text-[#B3B3B3]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-5 sm:px-6 sm:py-6">
            {children}
          </main>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {drawerOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Admin navigation menu"
          className="fixed inset-0 z-50 flex lg:hidden"
        >
          <div
            onClick={() => setDrawerOpen(false)}
            className="fixed inset-0 bg-black/55 backdrop-blur-[2px]"
          />
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#141414]">
            <div className="flex h-16 items-center justify-between border-b border-[#E5E5E5] px-4 dark:border-[#242424]">
              <div className="flex items-center gap-2">
                <PlayConsoleBrandMark />
                <span className="font-display text-[15px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
                  HEAVEN
                </span>
                <span className="rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-[0.06em] text-[#090909] dark:bg-[#262626] dark:text-white">
                  Console
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close Admin menu"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4">{renderNavSections()}</nav>

            <div className="border-t border-[#E5E5E5] p-4 dark:border-[#242424]">
              <div className="rounded-[18px] border border-[#E5E5E5] bg-[#F5F5F5] p-3 dark:border-[#242424] dark:bg-[#1E1E1E]">
                <p className="truncate text-[11px] font-semibold text-[#090909] dark:text-white">
                  {currentUser?.email}
                </p>
                <p className="mt-0.5 text-[11px] text-[#525252] dark:text-[#B3B3B3]">
                  Mandatory Admin 2FA verified
                </p>
              </div>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
