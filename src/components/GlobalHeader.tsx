import React from 'react';
import { ArrowLeft, Search, User } from 'lucide-react';
import { useStore } from '../context/StoreContext';

interface GlobalHeaderProps {
  /** Explicit centered page title. Automatically resolved on primary tabs when omitted. */
  title?: string;
  /** When provided, displays an icon-only Back button on the left instead of the HEAVEN brand mark. */
  onBack?: () => void;
  /** Optional custom accessibility label for the Back button. */
  backAriaLabel?: string;
  /** Optional action buttons on the right side (defaults to Search + Account on primary routes). */
  rightSlot?: React.ReactNode;
  /** Hide the default Search/Account buttons when rendering sub-pages without rightSlot. */
  hideDefaultActions?: boolean;
  /** Optional custom max width to align with page content container (defaults to max-w-[1200px]). */
  maxWidthClassName?: string;
}

function resolvePrimaryPageTitle(pathname: string): string {
  if (pathname === '/account') return 'Account';
  if (pathname === '/settings') return 'Settings';
  if (pathname === '/downloads') return 'My Downloads';
  if (pathname === '/purchases') return 'Purchases';
  if (pathname === '/wishlist') return 'Wishlist';
  if (pathname === '/support') return 'Support';
  if (pathname === '/faq') return 'FAQ';
  if (pathname === '/terms-service') return 'Terms of Service';
  if (pathname === '/privacy-policy') return 'Privacy Policy';
  if (pathname === '/about') return 'About HEAVEN';
  if (pathname === '/contact') return 'Contact';
  if (pathname === '/refunds') return 'Refund Policy';
  if (pathname === '/licensing') return 'Licensing';
  if (pathname === '/copyright-takedown') return 'Copyright Takedown';
  return '';
}

export const GlobalHeader: React.FC<GlobalHeaderProps> = ({
  title,
  onBack,
  backAriaLabel = 'Back',
  rightSlot,
  hideDefaultActions = false,
  maxWidthClassName = 'max-w-[1200px]',
}) => {
  const { navigate, currentUser, pathname } = useStore();
  const isSearchRoute = pathname === '/search' || pathname === '/search/results';
  const centeredTitle = title ?? resolvePrimaryPageTitle(pathname);
  const showDefaultActions = !hideDefaultActions && !rightSlot && !onBack;

  return (
    <header className="store-glass sticky top-0 z-30 border-b border-black/[0.06] dark:border-white/[0.08] pt-safe">
      <div
        className={`relative mx-auto flex h-[60px] ${maxWidthClassName} items-center justify-between gap-3 px-4 sm:px-6 lg:px-8`}
      >
        {/* Left slot: icon-only Back button OR HEAVEN wordmark */}
        <div className="relative z-10 flex min-w-0 shrink-0 items-center">
          {onBack ? (
            <button
              type="button"
              onClick={onBack}
              aria-label={backAriaLabel}
              className="flex h-[44px] w-[44px] min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F7] text-[#1D1D1F] transition-colors hover:bg-[#EBEBF0] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:hover:bg-[#2C2C2E] dark:focus-visible:outline-[#0A84FF]"
            >
              <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={2} />
            </button>
          ) : (
            <a
              href="/"
              onClick={(e) => {
                if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                e.preventDefault();
                navigate('/');
              }}
              aria-label="Cloud Store Home"
              className="flex min-h-[40px] shrink-0 items-center text-left transition-opacity hover:opacity-75 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF]"
            >
              <span className="font-display text-[17px] font-bold leading-none tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] whitespace-nowrap sm:text-[18px]">
                Cloud Store
              </span>
            </a>
          )}
        </div>

        {/* Dead-center Page Name */}
        {centeredTitle && (
          <div className="pointer-events-none absolute inset-x-0 flex justify-center px-24 sm:px-32">
            <span className="truncate font-display text-[16px] font-semibold leading-none tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[17px]">
              {centeredTitle}
            </span>
          </div>
        )}

        {/* Right slot: custom page actions OR Search + Account icons */}
        <div className="relative z-10 flex min-w-[40px] shrink-0 items-center justify-end gap-1.5">
          {rightSlot ? (
            rightSlot
          ) : showDefaultActions ? (
            <>
              {!isSearchRoute && (
                <button
                  type="button"
                  onClick={() => navigate('/search')}
                  aria-label="Search store"
                  className="flex h-9 w-9 min-h-[40px] min-w-[40px] items-center justify-center rounded-full text-[#1D1D1F] transition-colors hover:bg-black/[0.06] active:scale-95 dark:text-[#F5F5F7] dark:hover:bg-white/[0.1]"
                >
                  <Search className="h-[19px] w-[19px]" strokeWidth={1.9} />
                </button>
              )}

              <button
                type="button"
                onClick={() => navigate('/account')}
                aria-label={currentUser ? `Account: ${currentUser.fullName}` : 'Account and Sign In'}
                className={`flex h-8 w-8 min-h-[34px] min-w-[34px] items-center justify-center rounded-full transition-all active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF] ${
                  currentUser
                    ? 'bg-gradient-to-br from-[#0A84FF] to-[#0055D4] text-white shadow-sm'
                    : 'bg-black/[0.06] text-[#1D1D1F] hover:bg-black/[0.1] dark:bg-white/[0.12] dark:text-[#F5F5F7] dark:hover:bg-white/[0.18]'
                }`}
              >
                {currentUser ? (
                  <span className="text-[11px] font-bold tracking-wide">
                    {currentUser.fullName
                      .split(' ')
                      .map((n) => n[0])
                      .slice(0, 2)
                      .join('')
                      .toUpperCase()}
                  </span>
                ) : (
                  <User className="h-[16px] w-[16px]" strokeWidth={2.1} />
                )}
              </button>
            </>
          ) : null}
        </div>
      </div>
    </header>
  );
};
