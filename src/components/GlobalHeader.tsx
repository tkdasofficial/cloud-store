import React from 'react';
import { User } from 'lucide-react';
import { useStore } from '../context/StoreContext';

export const HEAVEN_LOGO_URL = '/assets/aistudio/b7246a73-a7b5-4c12-b2df-4c295f19e3d2_faa8d4eb.png';

export const GlobalHeader: React.FC = () => {
  const { navigate, currentUser } = useStore();

  return (
    <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pt-safe">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-[18px] sm:px-5">
        <button
          type="button"
          onClick={() => navigate('/')}
          aria-label="Cloud Store Home"
          className="flex min-h-[44px] items-center text-left transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
        >
          <span className="text-[22px] font-semibold leading-none tracking-[-0.02em] text-[#090909] dark:text-white whitespace-nowrap sm:text-[23px]">
            Cloud Store
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/account')}
          aria-label={currentUser ? `Account: ${currentUser.fullName}` : 'Account and Sign In'}
          className="flex h-11 w-11 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E5E5] bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EAEAEA] dark:border-[#252525] dark:bg-[#1C1C1C] dark:text-white dark:hover:bg-[#252525] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white"
        >
          {currentUser ? (
            <span className="text-[13px] font-semibold">
              {currentUser.fullName
                .split(' ')
                .map((n) => n[0])
                .slice(0, 2)
                .join('')
                .toUpperCase()}
            </span>
          ) : (
            <User className="h-[19px] w-[19px]" strokeWidth={1.75} />
          )}
        </button>
      </div>
    </header>
  );
};
