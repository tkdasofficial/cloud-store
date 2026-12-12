import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { HEAVEN_LOGO_URL } from '../../components/GlobalHeader';

interface AuthShellProps {
  title: string;
  subtitle: string;
  backTo?: string;
  onBackClick?: () => void;
  children: React.ReactNode;
}

export const AuthShell: React.FC<AuthShellProps> = ({
  title,
  subtitle,
  backTo,
  onBackClick,
  children,
}) => {
  const { goBack } = useStore();
  return (
    <div className="min-h-screen bg-white px-4 py-6 dark:bg-[#090909] sm:px-6 sm:py-10">
      <div className="mx-auto max-w-md rounded-[32px] bg-[#F5F5F5] p-5 sm:border sm:border-[#E5E5E5] sm:bg-white sm:p-8 sm:shadow-sm dark:bg-[#090909] dark:sm:border-[#242424] dark:sm:bg-[#141414]">
        <div className="flex items-center justify-between">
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
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#EBEBEB] text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:bg-[#262626] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-[#090909] p-1.5 shadow-xs dark:bg-white">
            <img
              src={HEAVEN_LOGO_URL}
              alt="Cloud Store"
              className="h-full w-full rounded-full object-contain brightness-0 invert dark:invert-0"
            />
          </span>
        </div>

        <div className="mt-7">
          <h1 className="font-display text-[26px] font-bold tracking-[-0.025em] text-[#090909] dark:text-white">
            {title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#737373] dark:text-[#B3B3B3]">
            {subtitle}
          </p>
        </div>

        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
};
