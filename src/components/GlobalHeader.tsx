import React from 'react';
import { Search, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const HEAVEN_LOGO_URL = '/assets/aistudio/b7246a73-a7b5-4c12-b2df-4c295f19e3d2_faa8d4eb.png';

export const GlobalHeader: React.FC = () => {
  const { navigate, currentUser, pathname } = useStore();
  const isSearchRoute = pathname === '/search' || pathname === '/search/results';

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
      <div className="mx-auto flex h-[56px] max-w-6xl items-center justify-between gap-3 px-4 sm:px-6">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Cloud Store Home"
          className="flex min-h-[40px] shrink-0 items-center gap-2.5 rounded-full pr-2 text-left transition-opacity hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
        >
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#090909] p-1.5 shadow-xs dark:bg-white">
            <img
              src={HEAVEN_LOGO_URL}
              alt="HEAVEN"
              className="h-full w-full rounded-full object-contain brightness-0 invert dark:invert-0"
            />
          </span>
          <span className="font-display text-[19px] font-bold leading-none tracking-[-0.02em] text-[#090909] dark:text-white whitespace-nowrap">
            Cloud Store
          </span>
        </button>

        {!isSearchRoute && (
          <button
            type="button"
            onClick={() => navigate('/search')}
            aria-label="Search apps, games, books, and assets"
            className="hidden h-[40px] flex-1 max-w-md items-center gap-3 rounded-full bg-[#F5F5F5] px-4 text-left text-[13px] font-medium text-[#525252] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] sm:flex"
          >
            <Search className="h-4 w-4 shrink-0 text-[#090909] dark:text-white" strokeWidth={2} />
            <span className="truncate">Search apps, games, books &amp; assets</span>
          </button>
        )}

        <div className="flex items-center gap-2">
          {!isSearchRoute && (
            <button
              type="button"
              onClick={() => navigate('/search')}
              aria-label="Search store"
              className="flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] sm:hidden"
            >
              <Search className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          )}

          <button
            type="button"
            onClick={() => navigate('/account')}
            aria-label={currentUser ? `Account: ${currentUser.fullName}` : 'Account and Sign In'}
            className={`flex h-10 w-10 min-h-[40px] min-w-[40px] items-center justify-center rounded-full transition-transform active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white ${
              currentUser
                ? 'bg-[#090909] text-white shadow-xs hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]'
                : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E]'
            }`}
          >
            {currentUser ? (
              <span className="text-[12px] font-bold tracking-wide">
                {currentUser.fullName
                  .split(' ')
                  .map((n) => n[0])
                  .slice(0, 2)
                  .join('')
                  .toUpperCase()}
              </span>
            ) : (
              <User className="h-[18px] w-[18px]" strokeWidth={2} />
            )}
          </button>
        </div>
      </div>
    </header>
  );
};
