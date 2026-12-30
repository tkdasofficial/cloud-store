import React from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BookOpen, Box, Gamepad2, LayoutGrid, Search } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { getActiveNavTab, shouldShowBottomNav } from '../utils/navigation';

const NAV_ITEMS = [
  { id: 'apps' as const, label: 'Apps', path: '/apps', icon: LayoutGrid },
  { id: 'games' as const, label: 'Games', path: '/games', icon: Gamepad2 },
  { id: 'search' as const, label: 'Search', path: '/search', icon: Search },
  { id: 'books' as const, label: 'Books', path: '/books', icon: BookOpen },
  { id: 'assets' as const, label: 'Assets', path: '/assets', icon: Box },
];

export const BottomNav: React.FC = () => {
  const { pathname, navigate, isExpandedSearch, isFullscreenViewer } = useStore();

  const visible = shouldShowBottomNav(pathname, isExpandedSearch, isFullscreenViewer);
  const activeTab = getActiveNavTab(pathname);

  return (
    <AnimatePresence initial={false}>
      {visible && (
        <motion.nav
          key="heaven-bottom-nav"
          aria-label="Primary marketplace navigation"
          initial={{ y: 76, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 76, opacity: 0 }}
          transition={{ type: 'spring', stiffness: 420, damping: 36, mass: 0.9 }}
          className="store-glass fixed bottom-0 left-0 right-0 z-40 border-t border-black/[0.08] dark:border-white/[0.1] pb-safe"
        >
          <div className="mx-auto grid h-[60px] max-w-lg grid-cols-5 items-center px-2 sm:h-[64px] sm:max-w-xl">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <motion.a
                  key={item.id}
                  href={item.path}
                  whileTap={{ scale: 0.9 }}
                  onClick={(e) => {
                    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                    e.preventDefault();
                    navigate(item.path);
                  }}
                  aria-label={item.label}
                  aria-current={isActive ? 'page' : undefined}
                  className="group relative flex h-full flex-col items-center justify-center gap-0.5 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF]"
                >
                  <span className="relative flex h-8 w-14 items-center justify-center">
                    {isActive && (
                      <motion.span
                        layoutId="heaven-bottom-nav-pill"
                        transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                        className="absolute inset-0 rounded-full bg-[#0071E3]/[0.12] dark:bg-[#0A84FF]/[0.2]"
                        aria-hidden="true"
                      />
                    )}
                    <motion.span
                      animate={{ scale: isActive ? 1.08 : 1, y: isActive ? -0.5 : 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 28 }}
                      className="relative z-10 flex items-center justify-center"
                    >
                      <Icon
                        className={`h-[20px] w-[20px] transition-colors duration-150 ${
                          isActive
                            ? 'text-[#0071E3] dark:text-[#0A84FF]'
                            : 'text-[#6E6E73] group-hover:text-[#1D1D1F] dark:text-[#98989D] dark:group-hover:text-[#F5F5F7]'
                        }`}
                        strokeWidth={isActive ? 2.25 : 1.75}
                      />
                    </motion.span>
                  </span>
                  <span
                    className={`text-[10.5px] leading-none tracking-[-0.01em] whitespace-nowrap transition-colors duration-150 ${
                      isActive
                        ? 'font-semibold text-[#0071E3] dark:text-[#0A84FF]'
                        : 'font-medium text-[#6E6E73] dark:text-[#98989D]'
                    }`}
                  >
                    {item.label}
                  </span>
                </motion.a>
              );
            })}
          </div>
        </motion.nav>
      )}
    </AnimatePresence>
  );
};
