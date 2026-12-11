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
    <div className="min-h-screen bg-white px-4 py-6 dark:bg-[#090909] sm:px-6">
      <div className="mx-auto max-w-md">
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
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EAEAEA] dark:bg-[#191919] dark:text-white dark:hover:bg-[#252525]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <img
            src={HEAVEN_LOGO_URL}
            alt="Cloud Store"
            className="h-8 w-8 rounded-lg object-cover"
          />
        </div>

        <div className="mt-8">
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-[#090909] dark:text-white">
            {title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#888888]">{subtitle}</p>
        </div>

        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
};
