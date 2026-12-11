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
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E5E5] bg-[#F5F5F5]/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pb-safe"
    >
      <div className="mx-auto grid h-[68px] max-w-lg grid-cols-5 items-center px-2 sm:max-w-xl">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <div key={item.id} className="flex items-center justify-center">
              <button
                type="button"
                onClick={() => navigate(item.path)}
                aria-label={item.label}
                aria-current={isActive ? 'page' : undefined}
                className={`flex h-12 w-12 min-h-[48px] min-w-[48px] items-center justify-center rounded-full transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white ${
                  isActive
                    ? 'bg-white text-[#090909] ring-1 ring-[#E5E5E5] dark:ring-0'
                    : 'text-[#888888] hover:text-[#090909] dark:hover:text-white'
                }`}
              >
                <Icon
                  className="h-[22px] w-[22px]"
                  strokeWidth={isActive ? 2 : 1.75}
                />
              </button>
            </div>
          );
        })}
      </div>
    </nav>
  );
};
