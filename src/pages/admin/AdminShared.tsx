import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Search, X } from 'lucide-react';

export const ADMIN_BTN_PRIMARY =
  'inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white transition-all duration-150 hover:bg-[#262626] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]';

export const ADMIN_BTN_SECONDARY =
  'inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] transition-all duration-150 hover:bg-[#F5F5F5] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:border-[#2A2A2A] dark:bg-[#191919] dark:text-white dark:hover:bg-[#242424]';

export const ADMIN_BTN_SUBTLE =
  'inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#F2F2F2] px-4 text-[12px] font-semibold text-[#090909] transition-all duration-150 hover:bg-[#E5E5E5] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-45 dark:bg-[#222222] dark:text-white dark:hover:bg-[#2C2C2C]';

export const ADMIN_ICON_BTN =
  'inline-flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#525252] transition-all duration-150 hover:border-[#090909]/30 hover:bg-[#F5F5F5] hover:text-[#090909] active:scale-[0.96] disabled:pointer-events-none disabled:opacity-35 dark:border-[#262626] dark:bg-[#161616] dark:text-[#A3A3A3] dark:hover:border-white/30 dark:hover:bg-[#242424] dark:hover:text-white';

export const AdminPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  meta?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, meta, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E5] pb-4 dark:border-[#222222]">
    <div className="min-w-0 flex-1">
      {meta && (
        <p className="font-mono-tabular mb-1 truncate text-[11px] font-medium text-[#737373] dark:text-[#8A8A8A]">
          {meta}
        </p>
      )}
      <h1 className="font-display truncate text-[22px] font-bold tracking-[-0.025em] text-[#090909] dark:text-white sm:text-[26px]">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-0.5 line-clamp-1 text-[13px] text-[#737373] dark:text-[#8A8A8A]">
          {subtitle}
        </p>
      )}
    </div>
    {action && <div className="flex shrink-0 items-center gap-2">{action}</div>}
  </div>
);

export interface AdminStatItem {
  label: string;
  value: string | number;
  hint?: string;
  active?: boolean;
  onClick?: () => void;
}

export const AdminStatStrip: React.FC<{
  items: AdminStatItem[];
  columns?: 2 | 3 | 4 | 6;
}> = ({ items, columns = 4 }) => {
  const gridClass =
    columns === 6
      ? 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6'
      : columns === 3
      ? 'grid-cols-1 sm:grid-cols-3'
      : columns === 2
      ? 'grid-cols-2'
      : 'grid-cols-2 lg:grid-cols-4';

  return (
    <section
      className={`grid overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white divide-y divide-[#E5E5E5] sm:divide-x sm:divide-y-0 dark:border-[#242424] dark:bg-[#121212] dark:divide-[#242424] ${gridClass}`}
    >
      {items.map((item) => {
        const displayValue =
          typeof item.value === 'number' && !Number.isFinite(item.value) ? '—' : item.value;
        const inner = (
          <>
            <p className="truncate text-[11px] font-medium text-[#737373] dark:text-[#8A8A8A]">
              {item.label}
            </p>
            <p className="font-mono-tabular mt-1.5 truncate text-[22px] font-bold tracking-[-0.03em] text-[#090909] dark:text-white">
              {displayValue}
            </p>
            {item.hint && (
              <p className="font-mono-tabular mt-0.5 truncate text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                {item.hint}
              </p>
            )}
          </>
        );

        if (item.onClick) {
          return (
            <button
              key={item.label}
              type="button"
              onClick={item.onClick}
              className={`px-4 py-3.5 text-left transition-colors ${
                item.active
                  ? 'bg-[#F5F5F5] dark:bg-[#1B1B1B]'
                  : 'hover:bg-[#FAFAFA] dark:hover:bg-[#171717]'
              }`}
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={item.label} className="px-4 py-3.5">
            {inner}
          </div>
        );
      })}
    </section>
  );
};

export interface SegmentedTabItem<T extends string> {
  id: T;
  label: string;
  count?: number;
}

export function AdminSegmentedTabs<T extends string>({
  items,
  value,
  onChange,
  layoutId = 'admin-seg-tab',
}: {
  items: ReadonlyArray<SegmentedTabItem<T>>;
  value: T;
  onChange: (id: T) => void;
  layoutId?: string;
}) {
  return (
    <div
      role="tablist"
      className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-[#E5E5E5] bg-[#F5F5F5] p-1 no-scrollbar dark:border-[#242424] dark:bg-[#141414]"
    >
      {items.map((tab) => {
        const active = value === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.id)}
            className={`relative inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12px] font-semibold transition-colors ${
              active
                ? 'text-white dark:text-[#090909]'
                : 'text-[#525252] hover:text-[#090909] dark:text-[#A3A3A3] dark:hover:text-white'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-full bg-[#090909] dark:bg-white"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`font-mono-tabular relative z-10 text-[11px] ${
                  active ? 'opacity-75' : 'text-[#737373] dark:text-[#808080]'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const AdminFilterBar: React.FC<{
  searchValue?: string;
  onSearchChange?: (value: string) => void;
  searchPlaceholder?: string;
  children?: React.ReactNode;
}> = ({ searchValue, onSearchChange, searchPlaceholder = 'Search...', children }) => (
  <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
    {onSearchChange !== undefined && (
      <div className="relative min-w-0 flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#737373] dark:text-[#808080]" />
        <input
          type="search"
          value={searchValue ?? ''}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="min-h-[40px] w-full rounded-full border border-[#E5E5E5] bg-white pl-9 pr-4 text-[12px] text-[#090909] placeholder:text-[#737373] transition-colors focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#121212] dark:text-white dark:placeholder:text-[#808080] dark:focus:border-white"
        />
      </div>
    )}
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
);

function resolveStatusTone(label: string): { dot: string; text: string } {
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
    key === 'enforced' ||
    key === 'visible' ||
    key.includes('ok')
  ) {
    return {
      dot: 'bg-[#16A34A] dark:bg-[#22C55E]',
      text: 'text-[#090909] dark:text-white',
    };
  }

  if (
    key.includes('review') ||
    key === 'pending' ||
    key === 'draft' ||
    key === 'featured' ||
    key === 'restricted' ||
    key.includes('checking')
  ) {
    return {
      dot: 'bg-[#D97706] dark:bg-[#F59E0B]',
      text: 'text-[#525252] dark:text-[#D4D4D4]',
    };
  }

  if (
    key === 'flagged' ||
    key === 'open' ||
    key === 'missing' ||
    key === 'suspended' ||
    key === 'failed' ||
    key === 'error' ||
    key === 'offline' ||
    key === 'refunded' ||
    key.includes('attention') ||
    key.includes('revoked')
  ) {
    return {
      dot: 'bg-[#DC2626] dark:bg-[#EF4444]',
      text: 'text-[#090909] dark:text-white',
    };
  }

  return {
    dot: 'bg-[#A3A3A3] dark:bg-[#666666]',
    text: 'text-[#737373] dark:text-[#A3A3A3]',
  };
}

export const AdminStatusBadge: React.FC<{ label: string; emphasis?: 'solid' | 'subtle' }> = ({
  label,
  emphasis = 'subtle',
}) => {
  const tone = resolveStatusTone(label);
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-[11px] capitalize ${
        emphasis === 'solid' ? `font-semibold ${tone.text}` : `font-medium ${tone.text}`
      }`}
    >
      <span aria-hidden="true" className={`h-1.5 w-1.5 rounded-full ${tone.dot}`} />
      <span>{label}</span>
    </span>
  );
};

export const AdminSurface: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <section
    className={`overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#121212] ${className}`}
  >
    {children}
  </section>
);

export const AdminLoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#121212]">
    <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <div className="h-9 w-9 shrink-0 animate-pulse rounded-full bg-[#F2F2F2] dark:bg-[#1F1F1F]" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3 w-40 animate-pulse rounded-full bg-[#F2F2F2] dark:bg-[#1F1F1F]" />
              <div className="h-2.5 w-64 max-w-full animate-pulse rounded-full bg-[#F5F5F5] dark:bg-[#191919]" />
            </div>
          </div>
          <div className="h-8 w-20 shrink-0 animate-pulse rounded-full bg-[#F2F2F2] dark:bg-[#1F1F1F]" />
        </div>
      ))}
    </div>
    <p className="border-t border-[#F0F0F0] px-5 py-2.5 text-center text-[11px] font-medium text-[#737373] dark:border-[#1F1F1F] dark:text-[#808080]">
      {label}
    </p>
  </div>
);

export const AdminEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="rounded-[22px] border border-[#E5E5E5] bg-white px-6 py-12 text-center dark:border-[#242424] dark:bg-[#121212]">
    <p className="font-display text-[15px] font-bold text-[#090909] dark:text-white">{title}</p>
    <p className="mx-auto mt-1 max-w-md text-[12px] leading-relaxed text-[#737373] dark:text-[#8A8A8A]">
      {description}
    </p>
    {action && <div className="mt-5 flex justify-center">{action}</div>}
  </div>
);

export const AdminErrorBanner: React.FC<{
  message: string;
  onRetry?: () => void;
}> = ({ message, onRetry }) => (
  <div
    role="alert"
    className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-[12px] font-medium text-[#991B1B] dark:border-[#EF4444]/30 dark:bg-[#2A1414] dark:text-[#FCA5A5]"
  >
    <div className="flex items-center gap-2">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
    {onRetry && (
      <button type="button" onClick={onRetry} className={`${ADMIN_BTN_PRIMARY} min-h-[34px] px-4`}>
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
  centered?: boolean;
}> = ({
  open,
  title,
  subtitle,
  onClose,
  children,
  maxWidthClass = 'sm:max-w-lg',
  centered = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose, open]);

  return (
    <AnimatePresence>
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={title}
          className={`fixed inset-0 z-50 flex items-end justify-center p-0 ${
            centered ? 'sm:items-center sm:p-4' : 'sm:items-stretch sm:justify-end sm:p-3'
          }`}
        >
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.16 }}
            onClick={onClose}
            className="fixed inset-0 bg-black/50 backdrop-blur-[2px]"
          />
          <motion.div
            initial={centered ? { opacity: 0, scale: 0.97, y: 12 } : { opacity: 0, x: 24, y: 12 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={centered ? { opacity: 0, scale: 0.97, y: 12 } : { opacity: 0, x: 24, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`relative z-10 flex w-full flex-col overflow-hidden border border-[#E5E5E5] bg-white shadow-2xl dark:border-[#242424] dark:bg-[#141414] ${
              centered
                ? 'max-h-[88vh] rounded-t-[26px] sm:rounded-[26px]'
                : 'max-h-[90vh] rounded-t-[26px] sm:h-full sm:max-h-full sm:rounded-[26px]'
            } ${maxWidthClass}`}
          >
            <div className="flex items-center justify-between gap-3 border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
              <div className="min-w-0">
                <h2 className="font-display truncate text-[16px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close panel"
                className="flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full bg-[#F2F2F2] text-[#090909] transition-colors hover:bg-[#E5E5E5] dark:bg-[#222222] dark:text-white dark:hover:bg-[#303030]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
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
  <AdminDrawerModal
    open={open}
    title={title}
    onClose={onCancel}
    maxWidthClass="sm:max-w-md"
    centered
  >
    <p className="text-[13px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">{description}</p>
    <div className="mt-6 flex justify-end gap-2">
      <button type="button" disabled={busy} onClick={onCancel} className={ADMIN_BTN_SUBTLE}>
        Cancel
      </button>
      <button type="button" disabled={busy} onClick={onConfirm} className={ADMIN_BTN_PRIMARY}>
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
