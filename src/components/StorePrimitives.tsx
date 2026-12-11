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
    <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white sm:text-[20px]">
      {title}
    </h2>
    {rightSlot ? (
      rightSlot
    ) : onAction && actionLabel ? (
      <button
        type="button"
        onClick={onAction}
        aria-label={actionLabel}
        className="flex h-9 w-9 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#191919]"
      >
        <ArrowRight
          className={`h-4 w-4 transition-transform ${actionRotated ? 'rotate-90' : ''}`}
          strokeWidth={1.75}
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
    <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-3xl border border-[#E5E5E5] bg-white p-6 dark:border-[#252525] dark:bg-[#121212]">
      <div className="flex items-start justify-between gap-4 border-b border-[#E5E5E5] pb-4 dark:border-[#252525]">
        <div className="min-w-0">
          <h3 className="text-lg font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
            {title}
          </h3>
          {subtitle && <p className="mt-0.5 text-xs text-[#888888]">{subtitle}</p>}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={closeLabel}
          className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#1F1F1F]"
        >
          <X className="h-4 w-4" strokeWidth={1.75} />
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
            className="h-[72px] animate-pulse rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] dark:border-[#252525] dark:bg-[#141414]"
          />
        ))}
      </div>
    );
  }

  return (
    <div
      role={mode === 'error' ? 'alert' : 'status'}
      className="mt-4 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-5 py-9 text-center dark:border-[#252525] dark:bg-[#121212]"
    >
      <p className="text-[15px] font-medium tracking-[-0.01em] text-[#090909] dark:text-white">
        {title}
      </p>
      {description && (
        <p className="mt-1 text-[13px] text-[#888888]">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-4 inline-flex h-[34px] items-center justify-center rounded-full bg-[#090909] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
};

