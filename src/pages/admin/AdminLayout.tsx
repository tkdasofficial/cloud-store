import React, { useEffect, useState } from 'react';
import { ExternalLink, LogOut, Menu, ShieldCheck, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  getAdminPageTitle,
  isAdminNavActive,
} from './adminNav';

interface AdminLayoutProps {
  children: React.ReactNode;
}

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
            <p className="px-3 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#888888]">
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
                    className={`flex min-h-[42px] w-full items-center gap-2.5 rounded-xl px-3 text-left text-[13px] font-medium transition-colors ${
                      active
                        ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                        : 'text-[#444444] hover:bg-[#F5F5F5] hover:text-[#090909] dark:text-[#BBBBBB] dark:hover:bg-[#191919] dark:hover:text-white'
                    }`}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.9} />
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
    <div className="min-h-screen bg-white text-[#090909] dark:bg-[#090909] dark:text-white">
      <div className="flex min-h-screen w-full">
        {/* Desktop Persistent Sidebar */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E5E5E5] lg:bg-[#FAFAFA] dark:lg:border-[#222222] dark:lg:bg-[#0E0E0E]">
          <div className="flex h-14 items-center justify-between border-b border-[#E5E5E5] px-4 dark:border-[#222222]">
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="flex items-center gap-2 text-left"
            >
              <span className="text-[14px] font-semibold tracking-[-0.02em] text-[#090909] dark:text-white">
                HEAVEN
              </span>
              <span className="rounded-full border border-[#E5E5E5] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#666666] dark:border-[#2A2A2A] dark:text-[#AAAAAA]">
                Admin
              </span>
            </button>
          </div>

          <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-4">
            {renderNavSections()}
          </nav>

          <div className="border-t border-[#E5E5E5] p-3 dark:border-[#222222]">
            <div className="rounded-xl bg-white px-3 py-2.5 dark:bg-[#141414]">
              <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#090909] dark:text-white">
                <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
                <span>2FA Active</span>
              </div>
              <p className="mt-0.5 truncate text-[11px] text-[#888888]">{currentUser?.email}</p>
            </div>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Dedicated Admin Header */}
          <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#222222] dark:bg-[#090909]/95 pt-safe">
            <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
              <div className="flex min-w-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open Admin menu"
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-[#090909] hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#191919] lg:hidden"
                >
                  <Menu className="h-5 w-5" />
                </button>
                <div className="min-w-0">
                  <p className="truncate text-[15px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                    {pageTitle}
                  </p>
                  <p className="hidden truncate text-[11px] text-[#888888] sm:block lg:hidden">
                    HEAVEN Admin · {currentUser?.email}
                  </p>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#090909] hover:bg-[#F5F5F5] dark:border-[#262626] dark:bg-[#121212] dark:text-white dark:hover:bg-[#1F1F1F]"
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Storefront</span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F5F5F5] px-3.5 text-[12px] font-medium text-[#090909] hover:bg-[#EAEAEA] dark:bg-[#191919] dark:text-white dark:hover:bg-[#252525]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </header>

          {/* Compact Mobile Quick-Scroll Section Strip */}
          <div className="border-b border-[#E5E5E5] bg-[#FAFAFA] dark:border-[#222222] dark:bg-[#0D0D0D] lg:hidden">
            <nav
              aria-label="Quick admin sections"
              className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-3 py-2 no-scrollbar sm:px-6"
            >
              {ADMIN_NAV_ITEMS.map((item) => {
                const active = isAdminNavActive(item, pathname);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`min-h-[34px] shrink-0 whitespace-nowrap rounded-full px-3 text-[12px] font-medium transition-colors ${
                      active
                        ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                        : 'bg-white text-[#555555] dark:bg-[#161616] dark:text-[#AAAAAA]'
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
          <aside className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#0E0E0E]">
            <div className="flex h-14 items-center justify-between border-b border-[#E5E5E5] px-4 dark:border-[#242424]">
              <div className="flex items-center gap-2">
                <span className="text-[14px] font-semibold tracking-[-0.02em] text-[#090909] dark:text-white">
                  HEAVEN
                </span>
                <span className="rounded-full border border-[#E5E5E5] px-2 py-0.5 text-[10px] font-semibold uppercase tracking-[0.06em] text-[#666666] dark:border-[#2A2A2A] dark:text-[#AAAAAA]">
                  Admin
                </span>
              </div>
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close Admin menu"
                className="flex h-10 w-10 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#191919] dark:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <nav className="flex-1 overflow-y-auto px-3 py-4">{renderNavSections()}</nav>

            <div className="border-t border-[#E5E5E5] p-4 dark:border-[#242424]">
              <p className="truncate text-[11px] font-medium text-[#090909] dark:text-white">
                {currentUser?.email}
              </p>
              <p className="mt-0.5 text-[11px] text-[#888888]">Mandatory Admin 2FA verified</p>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
};
