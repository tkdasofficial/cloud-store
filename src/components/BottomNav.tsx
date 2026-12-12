import React from 'react';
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
  if (!visible) return null;

  const activeTab = getActiveNavTab(pathname);

  return (
    <nav
      aria-label="Primary marketplace navigation"
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pb-safe"
    >
      <div className="mx-auto grid h-[64px] max-w-lg grid-cols-5 items-center px-1.5 sm:max-w-xl">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.path)}
              aria-label={item.label}
              aria-current={isActive ? 'page' : undefined}
              className="group flex h-full flex-col items-center justify-center gap-0.5 rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
            >
              <span
                className={`flex h-8 w-16 items-center justify-center rounded-full transition-all duration-150 ${
                  isActive
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'text-[#737373] group-hover:bg-[#F5F5F5] group-hover:text-[#090909] dark:text-[#A3A3A3] dark:group-hover:bg-[#1E1E1E] dark:group-hover:text-white'
                }`}
              >
                <Icon
                  className="h-[19px] w-[19px]"
                  strokeWidth={isActive ? 2.25 : 1.75}
                />
              </span>
              <span
                className={`text-[11px] leading-none tracking-[-0.01em] whitespace-nowrap ${
                  isActive
                    ? 'font-bold text-[#090909] dark:text-white'
                    : 'font-medium text-[#737373] dark:text-[#A3A3A3]'
                }`}
              >
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
