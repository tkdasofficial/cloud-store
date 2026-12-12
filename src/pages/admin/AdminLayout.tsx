import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ExternalLink, LogOut, Menu, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  getAdminPageTitle,
  isAdminNavActive,
} from './adminNav';
import { ADMIN_BTN_PRIMARY, ADMIN_BTN_SUBTLE } from './AdminShared';

interface AdminLayoutProps {
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { pathname, navigate, signOut, currentUser } = useStore();
  const [drawerOpen, setDrawerOpen] = useState(false);

  const pageTitle = getAdminPageTitle(pathname);
  const activeGroup =
    ADMIN_NAV_ITEMS.find((item) => isAdminNavActive(item, pathname))?.group ?? 'Console';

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

  const renderNavSections = (layoutSuffix: string) => (
    <div className="space-y-6">
      {ADMIN_NAV_GROUPS.map((group) => {
        const groupItems = ADMIN_NAV_ITEMS.filter((item) => item.group === group);
        return (
          <div key={group}>
            <p className="px-3.5 text-[11px] font-semibold text-[#737373] dark:text-[#808080]">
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
                    className={`relative flex min-h-[40px] w-full items-center gap-2.5 rounded-full px-3.5 text-left text-[13px] font-semibold transition-colors ${
                      active
                        ? 'text-white dark:text-[#090909]'
                        : 'text-[#525252] hover:bg-[#F5F5F5] hover:text-[#090909] dark:text-[#A3A3A3] dark:hover:bg-[#1E1E1E] dark:hover:text-white'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`admin-nav-${layoutSuffix}`}
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-full bg-[#090909] dark:bg-white"
                      />
                    )}
                    <Icon
                      className="relative z-10 h-4 w-4 shrink-0"
                      strokeWidth={active ? 2.2 : 1.85}
                    />
                    <span className="relative z-10 truncate whitespace-nowrap">{item.label}</span>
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
    <div className="min-h-screen bg-[#FAFAFA] text-[#090909] dark:bg-[#090909] dark:text-white">
      <div className="flex min-h-screen w-full">
        {/* Desktop Sidebar */}
        <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-60 lg:shrink-0 lg:flex-col lg:border-r lg:border-[#E5E5E5] lg:bg-white dark:lg:border-[#202020] dark:lg:bg-[#0E0E0E]">
          <div className="flex h-16 items-center px-4">
            <button
              type="button"
              onClick={() => navigate('/admin/dashboard')}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-full px-3 text-left transition-colors hover:bg-[#F5F5F5] dark:hover:bg-[#1B1B1B]"
            >
              <span className="font-display text-[15px] font-bold tracking-[-0.025em] text-[#090909] dark:text-white">
                HEAVEN
              </span>
              <span className="text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                Console
              </span>
            </button>
          </div>

          <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-2">
            {renderNavSections('desktop')}
          </nav>

          <div className="border-t border-[#E5E5E5] px-5 py-3.5 dark:border-[#202020]">
            <p className="truncate text-[11px] font-medium text-[#737373] dark:text-[#808080]">
              {currentUser?.email}
            </p>
          </div>
        </aside>

        {/* Main Workspace */}
        <div className="flex min-w-0 flex-1 flex-col">
          {/* Single-Row Top Bar */}
          <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-[#FAFAFA]/90 backdrop-blur-md dark:border-[#202020] dark:bg-[#090909]/90 pt-safe">
            <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <button
                  type="button"
                  onClick={() => setDrawerOpen(true)}
                  aria-label="Open Admin menu"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#090909] ring-1 ring-[#E5E5E5] hover:bg-[#F5F5F5] dark:bg-[#161616] dark:text-white dark:ring-[#262626] dark:hover:bg-[#222222] lg:hidden"
                >
                  <Menu className="h-4 w-4" />
                </button>
                <div className="flex min-w-0 items-center gap-2 text-[13px]">
                  <span className="hidden text-[#737373] dark:text-[#808080] sm:inline">
                    {activeGroup}
                  </span>
                  <span aria-hidden="true" className="hidden text-[#A3A3A3] dark:text-[#525252] sm:inline">
                    /
                  </span>
                  <span className="font-display truncate font-bold text-[#090909] dark:text-white">
                    {pageTitle}
                  </span>
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigate('/')}
                  className={`${ADMIN_BTN_PRIMARY} min-h-[38px] px-4`}
                >
                  <ExternalLink className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Storefront</span>
                </button>
                <button
                  type="button"
                  onClick={signOut}
                  aria-label="Sign Out"
                  className={`${ADMIN_BTN_SUBTLE} min-h-[38px] px-4`}
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Sign Out</span>
                </button>
              </div>
            </div>
          </header>

          {/* Compact Mobile Navigation Strip */}
          <div className="border-b border-[#E5E5E5] bg-white dark:border-[#202020] dark:bg-[#0E0E0E] lg:hidden">
            <nav
              aria-label="Quick admin sections"
              className="mx-auto flex max-w-6xl items-center gap-1.5 overflow-x-auto px-4 py-2 no-scrollbar sm:px-8"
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
                        : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#191919] dark:text-[#A3A3A3]'
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}
            </nav>
          </div>

          <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-8 sm:py-8">
            <motion.div
              key={pathname}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              {children}
            </motion.div>
          </main>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {drawerOpen && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Admin navigation menu"
            className="fixed inset-0 z-50 flex lg:hidden"
          >
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.16 }}
              onClick={() => setDrawerOpen(false)}
              className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-72 max-w-[85vw] flex-col border-r border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#0E0E0E]"
            >
              <div className="flex h-16 items-center justify-between border-b border-[#E5E5E5] px-4 dark:border-[#202020]">
                <div className="flex items-center gap-2 px-2">
                  <span className="font-display text-[15px] font-bold tracking-[-0.025em] text-[#090909] dark:text-white">
                    HEAVEN
                  </span>
                  <span className="text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                    Console
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close Admin menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-[#F2F2F2] text-[#090909] hover:bg-[#E5E5E5] dark:bg-[#222222] dark:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-4">{renderNavSections('mobile')}</nav>

              <div className="border-t border-[#E5E5E5] px-5 py-3.5 dark:border-[#202020]">
                <p className="truncate text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                  {currentUser?.email}
                </p>
              </div>
            </motion.aside>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
