import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowLeft, ExternalLink, Menu, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import {
  ADMIN_NAV_GROUPS,
  ADMIN_NAV_ITEMS,
  getAdminPageTitle,
  getAdminSubPageBackTarget,
  isAdminNavActive,
  isAdminSubPage,
} from './adminNav';
import { ADMIN_BTN_PRIMARY } from './AdminShared';

export interface AdminHeaderOverride {
  title?: string;
  subtitle?: string;
  badge?: React.ReactNode;
  rightSlot?: React.ReactNode;
  onBack?: () => void;
  backAriaLabel?: string;
}

interface AdminHeaderContextValue {
  setHeaderOverride: (override: AdminHeaderOverride | null) => void;
}

const AdminHeaderContext = createContext<AdminHeaderContextValue>({
  setHeaderOverride: () => {},
});

export function useAdminHeader(override: AdminHeaderOverride | null) {
  const { setHeaderOverride } = useContext(AdminHeaderContext);
  useEffect(() => {
    setHeaderOverride(override);
    return () => setHeaderOverride(null);
  }, [override, setHeaderOverride]);
}

interface AdminLayoutProps {
  children: React.ReactNode;
}

export const AdminLayout: React.FC<AdminLayoutProps> = ({ children }) => {
  const { pathname, navigate, goBack, currentUser } = useStore();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [headerOverride, setHeaderOverride] = useState<AdminHeaderOverride | null>(null);

  const isSubPage = isAdminSubPage(pathname) || Boolean(headerOverride?.onBack);
  const pageTitle = headerOverride?.title || getAdminPageTitle(pathname);
  const activeGroup =
    ADMIN_NAV_ITEMS.find((item) => isAdminNavActive(item, pathname))?.group ?? 'Console';

  const handleBack = () => {
    if (headerOverride?.onBack) {
      headerOverride.onBack();
      return;
    }
    goBack({ preferTarget: getAdminSubPageBackTarget(pathname) });
  };

  const contextValue = useMemo<AdminHeaderContextValue>(
    () => ({ setHeaderOverride }),
    []
  );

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
    <div className="space-y-5">
      {ADMIN_NAV_GROUPS.map((group) => {
        const groupItems = ADMIN_NAV_ITEMS.filter((item) => item.group === group);
        return (
          <div key={group}>
            <p className="px-3 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
              {group}
            </p>
            <div className="mt-1.5 space-y-0.5">
              {groupItems.map((item) => {
                const Icon = item.icon;
                const active = isAdminNavActive(item, pathname);
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectNav(item.path)}
                    aria-current={active ? 'page' : undefined}
                    className={`relative flex min-h-[40px] w-full items-center gap-2.5 rounded-[12px] px-2.5 text-left text-[13px] font-semibold transition-colors ${
                      active
                        ? 'text-[#0071E3] dark:text-[#0A84FF]'
                        : 'text-[#515154] hover:bg-black/[0.04] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.06] dark:hover:text-[#F5F5F7]'
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId={`admin-nav-${layoutSuffix}`}
                        transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                        className="absolute inset-0 rounded-[12px] bg-[#0071E3]/[0.1] dark:bg-[#0A84FF]/[0.16]"
                      />
                    )}
                    <span
                      className={`relative z-10 flex h-7 w-7 shrink-0 items-center justify-center rounded-[8px] bg-gradient-to-br text-white shadow-xs transition-opacity ${
                        item.iconGradient
                      } ${active ? 'opacity-100' : 'opacity-90'}`}
                    >
                      <Icon className="h-3.5 w-3.5" strokeWidth={2.2} />
                    </span>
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
    <AdminHeaderContext.Provider value={contextValue}>
      <div className="min-h-screen bg-[#F5F5F7] text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
        <div className="flex min-h-screen w-full">
          {/* Desktop Sidebar */}
          <aside className="hidden lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0 lg:flex-col lg:border-r lg:border-black/[0.07] lg:bg-white/95 dark:lg:border-white/[0.08] dark:lg:bg-[#1C1C1E]">
            <div className="flex h-16 items-center px-5">
              <button
                type="button"
                onClick={() => navigate('/security/dashboard')}
                className="inline-flex min-h-[38px] items-center rounded-lg text-left transition-opacity hover:opacity-80"
              >
                <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Cloud Store
                </span>
              </button>
            </div>

            <nav aria-label="Admin navigation" className="flex-1 overflow-y-auto px-3 py-2 no-scrollbar">
              {renderNavSections('desktop')}
            </nav>

            <div className="border-t border-black/[0.06] px-5 py-3.5 dark:border-white/[0.08]">
              <p className="truncate text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                {currentUser?.email || 'Administrator'}
              </p>
            </div>
          </aside>

          {/* Main Workspace */}
          <div className="flex min-w-0 flex-1 flex-col">
            {/* Clean Single-Row Frosted Global Admin Header */}
            <header className="store-glass sticky top-0 z-30 border-b border-black/[0.07] dark:border-white/[0.08] pt-safe">
              <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-3 px-4 sm:px-8">
                <div className="flex min-w-0 items-center gap-2.5 sm:gap-3">
                  {isSubPage ? (
                    <button
                      type="button"
                      onClick={handleBack}
                      aria-label={headerOverride?.backAriaLabel || 'Back'}
                      className="flex h-[44px] w-[44px] min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition-colors hover:bg-[#EBEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:hover:bg-[#2C2C2E] dark:focus-visible:outline-[#0A84FF]"
                    >
                      <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={2} />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setDrawerOpen(true)}
                      aria-label="Open Admin menu"
                      className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-black/[0.05] text-[#1D1D1F] transition-colors hover:bg-black/[0.09] dark:bg-white/[0.1] dark:text-[#F5F5F7] dark:hover:bg-white/[0.16] lg:hidden"
                    >
                      <Menu className="h-4 w-4" />
                    </button>
                  )}

                  {isSubPage ? (
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-display truncate text-[16px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[17px]">
                          {pageTitle}
                        </span>
                        {headerOverride?.badge}
                      </div>
                      {headerOverride?.subtitle && (
                        <p className="font-mono-tabular truncate text-[11px] leading-tight text-[#6E6E73] dark:text-[#98989D]">
                          {headerOverride.subtitle}
                        </p>
                      )}
                    </div>
                  ) : (
                    <div className="flex min-w-0 items-center gap-2 text-[13.5px]">
                      <span className="hidden whitespace-nowrap text-[#6E6E73] dark:text-[#98989D] sm:inline">
                        {activeGroup}
                      </span>
                      <span
                        aria-hidden="true"
                        className="hidden text-[#C7C7CC] dark:text-[#48484A] sm:inline"
                      >
                        /
                      </span>
                      <span className="font-display truncate whitespace-nowrap font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {pageTitle}
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-2">
                  {headerOverride?.rightSlot ? (
                    headerOverride.rightSlot
                  ) : !isSubPage ? (
                    <button
                      type="button"
                      onClick={() => navigate('/apps')}
                      className={`${ADMIN_BTN_PRIMARY} min-h-[36px] px-4`}
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span className="hidden sm:inline">Storefront</span>
                    </button>
                  ) : null}
                </div>
              </div>
            </header>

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
              className="fixed inset-0 bg-black/45 backdrop-blur-[3px]"
            />
            <motion.aside
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
              className="relative z-10 flex h-full w-72 max-w-[84vw] flex-col border-r border-black/[0.08] bg-white dark:border-white/[0.08] dark:bg-[#1C1C1E]"
            >
              <div className="flex h-16 items-center justify-between border-b border-black/[0.06] px-5 dark:border-white/[0.08]">
                <span className="font-display text-[17px] font-bold tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Cloud Store
                </span>
                <button
                  type="button"
                  onClick={() => setDrawerOpen(false)}
                  aria-label="Close Admin menu"
                  className="flex h-8 w-8 items-center justify-center rounded-full bg-black/[0.06] text-[#515154] transition-colors hover:bg-black/[0.1] dark:bg-white/[0.12] dark:text-[#A1A1A6]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <nav className="flex-1 overflow-y-auto px-3 py-4 no-scrollbar">
                {renderNavSections('mobile')}
              </nav>

              <div className="border-t border-black/[0.06] px-5 py-3.5 dark:border-white/[0.08]">
                <p className="truncate text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  {currentUser?.email || 'Administrator'}
                </p>
              </div>
            </motion.aside>
          </div>
          )}
        </AnimatePresence>
      </div>
    </AdminHeaderContext.Provider>
  );
};
