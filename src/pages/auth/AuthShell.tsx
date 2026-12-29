import React from 'react';
import { ArrowLeft, HelpCircle } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

interface AuthShellProps {
  title: string;
  subtitle: React.ReactNode;
  backTo?: string;
  onBackClick?: () => void;
  footer?: React.ReactNode;
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  title,
  subtitle,
  backTo,
  onBackClick,
  footer,
  children,
}) => {
  const { goBack, navigate } = useStore();

  return (
    <div className="flex min-h-dvh w-full flex-col bg-white text-[#090909] dark:bg-[#090909] dark:text-white">
      <header className="flex h-16 w-full shrink-0 items-center justify-between px-4 sm:h-20 sm:px-8">
        <button
          type="button"
          onClick={() => {
            if (onBackClick) {
              onBackClick();
            } else if (backTo) {
              goBack({ preferTarget: backTo });
            } else {
              goBack();
            }
          }}
          aria-label="Back"
          className="inline-flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#090909] transition-colors duration-150 hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:text-white dark:hover:bg-[#1A1A1A] dark:focus-visible:outline-white"
        >
          <ArrowLeft className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>

        <button
          type="button"
          onClick={() => navigate('/support')}
          aria-label="Support"
          title="Support"
          className="inline-flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#090909] transition-colors duration-150 hover:bg-[#F5F5F5] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:text-white dark:hover:bg-[#1A1A1A] dark:focus-visible:outline-white"
        >
          <HelpCircle className="h-[18px] w-[18px]" strokeWidth={1.75} />
        </button>
      </header>

      <main className="page-enter flex flex-1 flex-col items-center justify-center px-4 pb-10 pt-2 sm:px-8 sm:pb-16">
        <div className="w-full max-w-[420px]">
          <div className="text-center">
            <h1 className="font-display text-[28px] font-bold leading-[1.15] tracking-[-0.03em] text-balance text-[#090909] dark:text-white sm:text-[32px]">
              {title}
            </h1>
            <p className="mt-2.5 text-[15px] leading-relaxed text-balance text-[#525252] dark:text-[#A3A3A3]">
              {subtitle}
            </p>
          </div>

          <div className="mt-9">{children}</div>
        </div>
      </main>

      {footer && (
        <footer className="flex w-full shrink-0 items-center justify-center px-4 pb-safe py-5 sm:px-8 sm:py-6">
          {footer}
        </footer>
      )}
    </div>
  );
};
