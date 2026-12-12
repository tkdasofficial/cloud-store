import React from 'react';
import { ArrowRight, X } from 'lucide-react';

interface SectionHeaderProps {
  title: string;
  actionLabel?: string;
  onAction?: () => void;
  actionRotated?: boolean;
  rightSlot?: React.ReactNode;
}

export const SectionHeader: React.FC<SectionHeaderProps> = ({
  title,
  actionLabel,
  onAction,
  actionRotated = false,
  rightSlot,
}) => (
  <div className="flex items-center justify-between gap-4">
    <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
      {title}
    </h2>
    {rightSlot ? (
      rightSlot
    ) : onAction && actionLabel ? (
      <button
        type="button"
        onClick={onAction}
        aria-label={actionLabel}
        className="flex h-9 w-9 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#090909] hover:text-white dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-white dark:hover:text-[#090909]"
      >
        <ArrowRight
          className={`h-4 w-4 transition-transform ${actionRotated ? 'rotate-90' : ''}`}
          strokeWidth={2}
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
}) => (
  <div
    role="dialog"
    aria-modal="true"
    aria-label={ariaLabel ?? title}
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
  >
    <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-[28px] border border-[#E5E5E5] bg-white p-6 shadow-2xl dark:border-[#242424] dark:bg-[#141414]">
      <div className="flex items-start justify-between gap-4 pb-2">
        <div className="min-w-0">
          <h3 className="font-display text-lg font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
            {title}
          </h3>
          {subtitle && (
            <p className="mt-0.5 text-xs text-[#525252] dark:text-[#A3A3A3]">{subtitle}</p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#EBEBEB] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
        >
          <X className="h-4 w-4" strokeWidth={2} />
        </button>
      </div>
      <div className="mt-4">{children}</div>
    </div>
  </div>
);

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
      <div className="mt-3 space-y-2.5" aria-busy="true" aria-label={title}>
        {[1, 2, 3].map((row) => (
          <div
            key={row}
            className="h-[72px] animate-pulse rounded-[20px] bg-[#F5F5F5] dark:bg-[#141414]"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      role={mode === 'error' ? 'alert' : 'status'}
      className="mt-4 rounded-[24px] bg-[#F5F5F5] px-5 py-9 text-center dark:bg-[#141414]"
    >
      <p className="font-display text-[15px] font-semibold tracking-[-0.01em] text-[#090909] dark:text-white">
        {title}
      </p>
      {description && (
        <p className="mt-1 text-[13px] text-[#525252] dark:text-[#A3A3A3]">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex h-[36px] items-center justify-center rounded-full bg-[#090909] px-5 text-[13px] font-semibold text-white transition-colors hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};
