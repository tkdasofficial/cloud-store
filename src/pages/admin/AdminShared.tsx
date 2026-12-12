import React, { useEffect } from 'react';
import { AlertCircle, Search, X } from 'lucide-react';

export const AdminPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, action }) => (
  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
    <div className="min-w-0 flex-1">
      <h1 className="font-display truncate text-[21px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white sm:text-[24px]">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-0.5 line-clamp-1 text-[12px] text-[#737373] dark:text-[#808080]">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="shrink-0">{action}</div>}
  </div>
);

export const AdminStatStrip: React.FC<{
  items: Array<{ label: string; value: string | number; hint?: string }>;
  columns?: 2 | 3 | 4 | 6;
}> = ({ items, columns = 4 }) => {
  const gridClass =
    columns === 6
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
      : columns === 3
      ? 'grid-cols-2 sm:grid-cols-3'
      : columns === 2
      ? 'grid-cols-2'
      : 'grid-cols-2 sm:grid-cols-4';

  return (
    <section className={`grid gap-2.5 sm:gap-3 ${gridClass}`}>
      {items.map((item) => (
        <div
          key={item.label}
          className="rounded-2xl border border-[#E5E5E5] bg-white px-4 py-3 dark:border-[#242424] dark:bg-[#141414]"
        >
          <p className="truncate text-[11px] font-medium text-[#737373] dark:text-[#808080]">
            {item.label}
          </p>
          <p className="font-mono-tabular mt-1 truncate text-[20px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
            {typeof item.value === 'number' && !Number.isFinite(item.value) ? '—' : item.value}
          </p>
          {item.hint && (
            <p className="mt-0.5 truncate text-[11px] text-[#737373] dark:text-[#808080]">
              {item.hint}
            </p>
          )}
        </div>
      ))}
    </section>
  );
};

export const AdminFilterBar: React.FC<{
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
}> = ({ searchValue, onSearchChange, searchPlaceholder = 'Search...', children }) => (
  <div className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
    {onSearchChange !== undefined && (
      <div className="relative min-w-0 flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#737373] dark:text-[#808080]" />
        <input
          type="search"
          value={searchValue ?? ''}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-white pl-10 pr-4 text-[13px] text-[#090909] placeholder:text-[#737373] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:placeholder:text-[#808080] dark:focus:border-white"
        />
      </div>
    )}
    {children && <div className="flex flex-wrap items-center gap-1.5">{children}</div>}
  </div>
);

function resolveBadgeColors(label: string, emphasis: 'solid' | 'subtle'): string {
  const key = label.trim().toLowerCase();

  if (
    (key.includes('publish') && !key.includes('unpublish')) ||
    key === 'active' ||
    key === 'ready' ||
    key === 'paid' ||
    key === 'verified' ||
    key === 'resolved' ||
    key === 'connected' ||
    key === 'current' ||
    key.includes('ok') ||
    key.includes('always enabled') ||
    key === 'visible'
  ) {
    return emphasis === 'solid'
      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
      : 'bg-[#EBEBEB] text-[#090909] dark:bg-[#262626] dark:text-white';
  }

  if (
    key.includes('review') ||
    key === 'pending' ||
    key === 'draft' ||
    key === 'featured' ||
    key.includes('role:')
  ) {
    return emphasis === 'solid'
      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
      : 'border border-[#D4D4D4] bg-[#F5F5F5] text-[#525252] dark:border-[#333333] dark:bg-[#1E1E1E] dark:text-[#D4D4D4]';
  }

  if (
    key === 'flagged' ||
    key === 'restricted' ||
    key === 'open' ||
    key === 'missing'
  ) {
    return 'border border-[#090909] bg-white text-[#090909] dark:border-white dark:bg-[#141414] dark:text-white';
  }

  if (
    key === 'suspended' ||
    key === 'failed' ||
    key === 'error' ||
    key === 'offline' ||
    key === 'refunded' ||
    key.includes('revoked')
  ) {
    return 'border border-dashed border-[#090909] bg-[#F5F5F5] text-[#090909] dark:border-white dark:bg-[#1E1E1E] dark:text-white';
  }

  return emphasis === 'solid'
    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
    : 'bg-[#F5F5F5] text-[#525252] dark:bg-[#262626] dark:text-[#B3B3B3]';
}

export const AdminStatusBadge: React.FC<{ label: string; emphasis?: 'solid' | 'subtle' }> = ({
  label,
  emphasis = 'subtle',
}) => (
  <span
    className={`inline-flex shrink-0 items-center whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] font-semibold capitalize ${resolveBadgeColors(
      label,
      emphasis
    )}`}
  >
    {label}
  </span>
);

export const AdminLoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="flex min-h-[220px] flex-col items-center justify-center rounded-[24px] border border-[#E5E5E5] bg-white p-6 text-center dark:border-[#242424] dark:bg-[#141414]">
    <div className="h-6 w-6 animate-spin rounded-full border-2 border-[#090909]/20 border-t-[#090909] dark:border-white/20 dark:border-t-white" />
    <p className="mt-3 text-[12px] font-medium text-[#737373] dark:text-[#808080]">{label}</p>
  </div>
);

export const AdminEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-[24px] border border-[#E5E5E5] bg-white px-5 py-10 text-center dark:border-[#242424] dark:bg-[#141414]">
    <p className="font-display text-[15px] font-bold text-[#090909] dark:text-white">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-[12px] leading-relaxed text-[#737373] dark:text-[#808080]">
      {description}
    </p>
    {action && <div className="mt-4 flex justify-center">{action}</div>}
  </div>
);

export const AdminErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-[22px] border border-[#090909]/25 bg-[#F5F5F5] px-4 py-3 text-[12px] font-medium text-[#090909] dark:border-white/25 dark:bg-[#1E1E1E] dark:text-white"
  >
    <div className="flex items-center gap-2">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button
        type="button"
        onClick={onRetry}
        className="min-h-[34px] rounded-full bg-[#090909] px-4 text-[11px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
      >
        Retry
      </button>
    )}
  </div>
);

export const AdminDrawerModal: React.FC<{
  open: boolean;
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  maxWidthClass?: string;
}> = ({ open, title, subtitle, onClose, children, maxWidthClass = 'sm:max-w-lg' }) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
    >
      <div
        className={`flex max-h-[90vh] w-full flex-col overflow-hidden rounded-t-[28px] border border-[#E5E5E5] bg-white shadow-xl dark:border-[#242424] dark:bg-[#141414] sm:rounded-[28px] ${maxWidthClass}`}
      >
        <div className="flex items-center justify-between gap-3 border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
          <div className="min-w-0">
            <h2 className="font-display truncate text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#808080]">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close panel"
            className="flex h-10 w-10 min-h-[40px] min-w-[40px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
};

export const AdminConfirmDialog: React.FC<{
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  busy = false,
  onCancel,
  onConfirm,
}) => (
  <AdminDrawerModal open={open} title={title} onClose={onCancel} maxWidthClass="sm:max-w-md">
    <p className="text-[13px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">{description}</p>
    <div className="mt-5 flex justify-end gap-2">
      <button
        type="button"
        disabled={busy}
        onClick={onCancel}
        className="min-h-[42px] rounded-full bg-[#F5F5F5] px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] disabled:opacity-50 dark:bg-[#262626] dark:text-white"
      >
        Cancel
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={onConfirm}
        className="min-h-[42px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
      >
        {busy ? 'Working...' : confirmLabel}
      </button>
    </div>
  </AdminDrawerModal>
);

export function formatShortDate(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

export function formatShortDateTime(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}
