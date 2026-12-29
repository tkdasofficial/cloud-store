import React, { useEffect } from 'react';
import { ChevronRight, PackageOpen, X } from 'lucide-react';
import { playSound } from '../utils/soundEffects';

interface SectionHeaderProps {
  title: string;
  subtitle?: string;
  actionLabel?: string;
  onAction?: () => void;
  actionRotated?: boolean;
  rightSlot?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  subtitle,
  actionLabel,
  onAction,
  actionRotated = false,
  rightSlot,
}) => (
  <div className="flex items-end justify-between gap-4">
    <div className="min-w-0">
      <h2 className="font-display text-[21px] font-bold leading-tight tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[23px]">
        {title}
      </h2>
      {subtitle && (
        <p className="mt-0.5 text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">
          {subtitle}
        </p>
      )}
    </div>
    {rightSlot ? (
      rightSlot
    ) : onAction && actionLabel ? (
      <button
        type="button"
        onClick={onAction}
        aria-label={actionLabel}
        className="inline-flex min-h-[32px] shrink-0 items-center gap-0.5 rounded-full px-2 text-[14px] font-medium text-[#0071E3] transition-opacity hover:opacity-75 dark:text-[#0A84FF] whitespace-nowrap"
      >
        <span>{actionLabel}</span>
        <ChevronRight
          className={`h-4 w-4 transition-transform ${actionRotated ? 'rotate-90' : ''}`}
          strokeWidth={2.25}
        />
      </button>
    ) : null}
  </div>
);

interface ModalDialogProps {
  title: string;
  subtitle?: string;
  onClose: () => void;
  closeLabel?: string;
  ariaLabel?: string;
  children: React.ReactNode;
}

export const ModalDialog: React.FC<ModalDialogProps> = ({
  title,
  subtitle,
  onClose,
  closeLabel = 'Close dialog',
  ariaLabel,
  children,
}) => {
  useEffect(() => {
    playSound('open');
  }, []);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={ariaLabel ?? title}
      onClick={onClose}
      className="modal-backdrop-enter fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-md"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="modal-panel-enter store-card-shadow max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[24px] bg-white p-6 dark:bg-[#1C1C1E]"
      >
      <div className="flex items-start justify-between gap-4 pb-1">
        <div className="min-w-0">
          <h3 className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex h-8 w-8 min-h-[34px] min-w-[34px] shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#515154] transition-colors hover:bg-black/[0.1] dark:bg-white/[0.12] dark:text-[#A1A1A6] dark:hover:bg-white/[0.18]"
        >
          <X className="h-4 w-4" strokeWidth={2.25} />
        </button>
      </div>
      <div className="mt-4">{children}</div>
    </div>
  </div>
  );
};

interface CatalogStatePlaceholderProps {
  mode: 'loading' | 'empty' | 'error';
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export const CatalogStatePlaceholder: React.FC<CatalogStatePlaceholderProps> = ({
  mode,
  title,
  description,
  actionLabel,
  onAction,
}) => {
  if (mode === 'loading') {
    return (
      <div className="mt-6 space-y-8" aria-busy="true" aria-label={title}>
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          <div className="h-[300px] animate-pulse rounded-[22px] bg-[#F5F5F7] dark:bg-[#1C1C1E]" />
          <div className="hidden h-[300px] animate-pulse rounded-[22px] bg-[#F5F5F7] dark:bg-[#1C1C1E] md:block" />
        </div>
        <div className="grid grid-cols-1 gap-x-8 gap-y-4 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3, 4, 5, 6].map((row) => (
            <div key={row} className="flex items-center gap-3.5 py-2">
              <div className="h-[60px] w-[60px] shrink-0 animate-pulse rounded-[15px] bg-[#F5F5F7] dark:bg-[#1C1C1E]" />
              <div className="min-w-0 flex-1 space-y-2">
                <div className="h-3.5 w-3/5 animate-pulse rounded-full bg-[#F5F5F7] dark:bg-[#1C1C1E]" />
                <div className="h-3 w-2/5 animate-pulse rounded-full bg-[#F5F5F7] dark:bg-[#1C1C1E]" />
              </div>
              <div className="h-7 w-[68px] shrink-0 animate-pulse rounded-full bg-[#F5F5F7] dark:bg-[#1C1C1E]" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div
      role={mode === 'error' ? 'alert' : 'status'}
      className="mt-4 flex flex-col items-center justify-center rounded-[24px] bg-[#F5F5F7] px-6 py-16 text-center dark:bg-[#1C1C1E]"
    >
      <div className="flex h-14 w-14 items-center justify-center rounded-[18px] bg-white text-[#0071E3] shadow-sm dark:bg-[#2C2C2E] dark:text-[#0A84FF]">
        <PackageOpen className="h-6 w-6" strokeWidth={1.9} />
      </div>
      <p className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
        {title}
      </p>
      {description && (
        <p className="mt-1.5 max-w-sm text-[14px] leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
          {description}
        </p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-6 inline-flex h-[40px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[14px] font-semibold text-white shadow-sm transition-all hover:bg-[#0077ED] active:scale-[0.97] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
