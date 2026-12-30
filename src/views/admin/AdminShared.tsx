import React, { useEffect } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { AlertCircle, Search, X } from 'lucide-react';

export const ADMIN_BTN_PRIMARY =
  'inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#0071E3] px-5 text-[12.5px] font-semibold text-white shadow-sm transition-all duration-150 hover:bg-[#0077ED] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF] dark:focus-visible:outline-[#0A84FF]';

export const ADMIN_BTN_SECONDARY =
  'inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full border border-black/[0.09] bg-white px-4 text-[12.5px] font-semibold text-[#1D1D1F] transition-all duration-150 hover:bg-[#F5F5F7] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:hover:bg-[#3A3A3C] dark:focus-visible:outline-[#0A84FF]';

export const ADMIN_BTN_SUBTLE =
  'inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-black/[0.05] px-4 text-[12.5px] font-semibold text-[#1D1D1F] transition-all duration-150 hover:bg-black/[0.09] active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-white/[0.1] dark:text-[#F5F5F7] dark:hover:bg-white/[0.16] dark:focus-visible:outline-[#0A84FF]';

export const ADMIN_BTN_DANGER =
  'inline-flex min-h-[38px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-[#EF4444]/12 px-4 text-[12.5px] font-semibold text-[#DC2626] transition-all duration-150 hover:bg-[#EF4444]/20 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#DC2626] dark:bg-[#EF4444]/20 dark:text-[#FCA5A5] dark:hover:bg-[#EF4444]/30';

export const ADMIN_ICON_BTN =
  'inline-flex h-9 w-9 min-h-[36px] min-w-[36px] shrink-0 items-center justify-center rounded-full bg-black/[0.045] text-[#515154] transition-all duration-150 hover:bg-black/[0.09] hover:text-[#1D1D1F] active:scale-[0.95] disabled:pointer-events-none disabled:opacity-35 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-white/[0.08] dark:text-[#A1A1A6] dark:hover:bg-white/[0.14] dark:hover:text-[#F5F5F7] dark:focus-visible:outline-[#0A84FF]';

export const ADMIN_INPUT_CLASS =
  'mt-1.5 min-h-[42px] w-full rounded-xl border border-black/[0.09] bg-[#F5F5F7] px-3.5 text-[13px] text-[#1D1D1F] placeholder:text-[#86868B] transition-colors focus:border-[#0071E3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF] dark:focus:bg-[#333336]';

export const ADMIN_TEXTAREA_CLASS =
  'mt-1.5 w-full rounded-xl border border-black/[0.09] bg-[#F5F5F7] px-3.5 py-2.5 text-[13px] leading-relaxed text-[#1D1D1F] placeholder:text-[#86868B] transition-colors focus:border-[#0071E3] focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF] dark:focus:bg-[#333336]';

export const ADMIN_SELECT_CLASS =
  'min-h-[38px] rounded-full border border-black/[0.08] bg-white px-4 text-[12.5px] font-semibold text-[#1D1D1F] transition-colors focus:border-[#0071E3] focus:outline-none dark:border-white/[0.12] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:focus:border-[#0A84FF]';

export const ADMIN_TOGGLE_CARD_CLASS =
  'flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-black/[0.07] bg-[#F5F5F7] px-4 transition-colors hover:border-[#0071E3]/35 dark:border-white/[0.08] dark:bg-[#2C2C2E] dark:hover:border-[#0A84FF]/40';

export const AdminStudioBadge: React.FC<{
  gradient: string;
  size?: 'sm' | 'md';
  children: React.ReactNode;
}> = ({ gradient, size = 'md', children }) => (
  <span
    className={`flex shrink-0 items-center justify-center bg-gradient-to-br text-white shadow-sm ${gradient} ${
      size === 'sm' ? 'h-8 w-8 rounded-[9px]' : 'h-10 w-10 rounded-[12px]'
    }`}
  >
    {children}
  </span>
);

export const AdminPageHeader: React.FC<{
  title: string;
  subtitle?: string;
  meta?: string;
  action?: React.ReactNode;
}> = ({ title, subtitle, meta, action }) => (
  <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
    <div className="min-w-0 flex-1">
      {meta && (
        <p className="font-mono-tabular mb-1 truncate text-[11.5px] font-medium text-[#6E6E73] dark:text-[#98989D]">
          {meta}
        </p>
      )}
      <h1 className="font-display truncate text-[26px] font-bold leading-tight tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[28px]">
        {title}
      </h1>
      {subtitle && (
        <p className="mt-1 line-clamp-2 text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">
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
  accent?: 'blue' | 'emerald' | 'amber' | 'rose' | 'indigo' | 'teal';
  active?: boolean;
  onClick?: () => void;
}

const STAT_ACCENT_BAR: Record<NonNullable<AdminStatItem['accent']>, string> = {
  blue: 'text-[#0071E3] dark:text-[#0A84FF]',
  emerald: 'text-[#0B8F5F] dark:text-[#30D158]',
  amber: 'text-[#C25E00] dark:text-[#FFB340]',
  rose: 'text-[#DC2626] dark:text-[#FF6961]',
  indigo: 'text-[#4530C9] dark:text-[#9B99FF]',
  teal: 'text-[#007C9E] dark:text-[#5AC8FA]',
};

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
      className={`store-card-shadow grid overflow-hidden rounded-[22px] bg-white divide-y divide-black/[0.06] sm:divide-x sm:divide-y-0 dark:bg-[#1C1C1E] dark:divide-white/[0.08] ${gridClass}`}
    >
      {items.map((item) => {
        const displayValue =
          typeof item.value === 'number' && !Number.isFinite(item.value) ? '—' : item.value;
        const valueColor = item.accent
          ? STAT_ACCENT_BAR[item.accent]
          : 'text-[#1D1D1F] dark:text-[#F5F5F7]';
        const inner = (
          <>
            <p className="truncate text-[11.5px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              {item.label}
            </p>
            <p className={`font-mono-tabular mt-1.5 truncate text-[22px] font-bold tracking-[-0.03em] ${valueColor}`}>
              {displayValue}
            </p>
            {item.hint && (
              <p className="font-mono-tabular mt-0.5 truncate text-[11px] text-[#6E6E73] dark:text-[#98989D]">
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
              className={`px-4 py-4 text-left transition-colors ${
                item.active
                  ? 'bg-[#0071E3]/[0.06] dark:bg-[#0A84FF]/[0.12]'
                  : 'hover:bg-black/[0.025] dark:hover:bg-white/[0.04]'
              }`}
            >
              {inner}
            </button>
          );
        }

        return (
          <div key={item.label} className="px-4 py-4">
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
  items: ReadonlyArray<SegmentedTabItem<NoInfer<T>>>;
  value: T;
  onChange: (id: T) => void;
  layoutId?: string;
}) {
  return (
    <div
      role="tablist"
      className="inline-flex max-w-full items-center gap-1 overflow-x-auto rounded-full bg-black/[0.05] p-1 no-scrollbar dark:bg-white/[0.08]"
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
            className={`relative inline-flex min-h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
              active
                ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98989D] dark:hover:text-[#F5F5F7]'
            }`}
          >
            {active && (
              <motion.span
                layoutId={layoutId}
                transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-[#2C2C2E]"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
            {tab.count !== undefined && (
              <span
                className={`font-mono-tabular relative z-10 text-[11px] ${
                  active ? 'text-[#0071E3] dark:text-[#0A84FF]' : 'opacity-70'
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
  className?: string;
  children?: React.ReactNode;
}> = ({ searchValue, onSearchChange, searchPlaceholder = 'Search...', className = '', children }) => (
  <div className={`flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between ${className}`}>
    {onSearchChange !== undefined && (
      <div className="relative min-w-0 flex-1 sm:max-w-xs">
        <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#6E6E73] dark:text-[#8E8E93]" />
        <input
          type="search"
          value={searchValue ?? ''}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={searchPlaceholder}
          aria-label={searchPlaceholder}
          className="min-h-[40px] w-full rounded-full border border-black/[0.08] bg-white pl-9 pr-4 text-[12.5px] text-[#1D1D1F] placeholder:text-[#86868B] transition-colors focus:border-[#0071E3] focus:outline-none dark:border-white/[0.12] dark:bg-[#1C1C1E] dark:text-[#F5F5F7] dark:placeholder:text-[#8E8E93] dark:focus:border-[#0A84FF]"
        />
      </div>
    )}
    {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
  </div>
);

function resolveStatusTone(label: string): string {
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
    key === 'drive ok' ||
    key.includes('ok')
  ) {
    return 'text-[#0B8F5F] dark:text-[#30D158]';
  }

  if (
    key.includes('review') ||
    key === 'pending' ||
    key === 'draft' ||
    key === 'featured' ||
    key === 'restricted' ||
    key.includes('checking')
  ) {
    return 'text-[#C25E00] dark:text-[#FFB340]';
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
    return 'text-[#DC2626] dark:text-[#FF6961]';
  }

  return 'text-[#6E6E73] dark:text-[#98989D]';
}

export const AdminStatusBadge: React.FC<{ label: string; emphasis?: 'solid' | 'subtle' }> = ({
  label,
  emphasis = 'subtle',
}) => {
  const color = resolveStatusTone(label);
  return (
    <span
      className={`inline-flex shrink-0 items-center whitespace-nowrap text-[11.5px] capitalize ${color} ${
        emphasis === 'solid' ? 'font-semibold' : 'font-medium'
      }`}
    >
      {label}
    </span>
  );
};

export const AdminSurface: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <section
    className={`store-card-shadow overflow-hidden rounded-[22px] bg-white dark:bg-[#1C1C1E] ${className}`}
  >
    {children}
  </section>
);

export const AdminLoadingState: React.FC<{ label?: string }> = ({ label = 'Loading...' }) => (
  <div className="store-card-shadow overflow-hidden rounded-[22px] bg-white dark:bg-[#1C1C1E]">
    <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
      {[0, 1, 2, 3].map((row) => (
        <div key={row} className="flex items-center justify-between gap-4 px-5 py-4">
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <div className="h-10 w-10 shrink-0 animate-pulse rounded-[12px] bg-black/[0.06] dark:bg-white/[0.08]" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-3.5 w-40 animate-pulse rounded-full bg-black/[0.06] dark:bg-white/[0.08]" />
              <div className="h-2.5 w-64 max-w-full animate-pulse rounded-full bg-black/[0.04] dark:bg-white/[0.05]" />
            </div>
          </div>
          <div className="h-8 w-20 shrink-0 animate-pulse rounded-full bg-black/[0.05] dark:bg-white/[0.07]" />
        </div>
      ))}
    </div>
    <p className="border-t border-black/[0.06] px-5 py-2.5 text-center text-[11.5px] font-medium text-[#6E6E73] dark:border-white/[0.08] dark:text-[#98989D]">
      {label}
    </p>
  </div>
);

export const AdminEmptyState: React.FC<{
  title: string;
  description: string;
  action?: React.ReactNode;
}> = ({ title, description, action }) => (
  <div className="store-card-shadow rounded-[22px] bg-white px-6 py-12 text-center dark:bg-[#1C1C1E]">
    <p className="font-display text-[16px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
      {title}
    </p>
    <p className="mx-auto mt-1.5 max-w-md text-[13px] leading-relaxed text-[#6E6E73] dark:text-[#98989D]">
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
    className="flex flex-wrap items-center justify-between gap-3 rounded-[18px] bg-[#EF4444]/10 px-4 py-3 text-[12.5px] font-medium text-[#B91C1C] dark:bg-[#EF4444]/18 dark:text-[#FCA5A5]"
  >
    <div className="flex min-w-0 items-center gap-2">
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span className="min-w-0 break-words">{message}</span>
    </div>
    {onRetry && (
      <button type="button" onClick={onRetry} className={`${ADMIN_BTN_DANGER} min-h-[34px] px-4`}>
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
  closeDisabled?: boolean;
  children: React.ReactNode;
  maxWidthClass?: string;
  centered?: boolean;
}> = ({
  open,
  title,
  subtitle,
  onClose,
  closeDisabled = false,
  children,
  maxWidthClass = 'sm:max-w-lg',
  centered = false,
}) => {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !closeDisabled) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [closeDisabled, onClose, open]);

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
            onClick={() => {
              if (!closeDisabled) onClose();
            }}
            className="fixed inset-0 bg-black/45 backdrop-blur-[3px]"
          />
          <motion.div
            initial={centered ? { opacity: 0, scale: 0.97, y: 12 } : { opacity: 0, x: 24, y: 12 }}
            animate={{ opacity: 1, scale: 1, x: 0, y: 0 }}
            exit={centered ? { opacity: 0, scale: 0.97, y: 12 } : { opacity: 0, x: 24, y: 12 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className={`store-card-shadow relative z-10 flex w-full flex-col overflow-hidden bg-white dark:bg-[#1C1C1E] ${
              centered
                ? 'max-h-[88vh] rounded-t-[26px] sm:rounded-[26px]'
                : 'max-h-[90vh] rounded-t-[26px] sm:h-full sm:max-h-full sm:rounded-[26px]'
            } ${maxWidthClass}`}
          >
            <div className="flex items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
              <div className="min-w-0">
                <h2 className="font-display truncate text-[17px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {title}
                </h2>
                {subtitle && (
                  <p className="mt-0.5 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                disabled={closeDisabled}
                onClick={onClose}
                aria-label="Close panel"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-black/[0.06] text-[#515154] transition-colors hover:bg-black/[0.1] disabled:opacity-40 dark:bg-white/[0.12] dark:text-[#A1A1A6] dark:hover:bg-white/[0.18]"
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
  confirmDisabled?: boolean;
  tone?: 'primary' | 'danger';
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}> = ({
  open,
  title,
  description,
  confirmLabel = 'Confirm',
  confirmDisabled = false,
  tone = 'primary',
  busy = false,
  onCancel,
  onConfirm,
}) => (
  <AdminDrawerModal
    open={open}
    title={title}
    onClose={onCancel}
    closeDisabled={busy}
    maxWidthClass="sm:max-w-md"
    centered
  >
    <p className="text-[13.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">{description}</p>
    <div className="mt-6 flex justify-end gap-2">
      <button type="button" disabled={busy} onClick={onCancel} className={ADMIN_BTN_SUBTLE}>
        Cancel
      </button>
      <button
        type="button"
        disabled={busy || confirmDisabled}
        onClick={onConfirm}
        className={tone === 'danger' ? ADMIN_BTN_DANGER : ADMIN_BTN_PRIMARY}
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
