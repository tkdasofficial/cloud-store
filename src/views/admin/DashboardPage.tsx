import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowUpRight,
  Cloud,
  FileWarning,
  Flag,
  Layers,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminOrderRecord, DriveReconcileReport, ProductReportItem } from '../../types/store';
import { formatPrice, toFiniteNumber } from '../../utils/catalog';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  AdminErrorBanner,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
  AdminStudioBadge,
  AdminSurface,
  formatShortDateTime,
} from './AdminShared';

export const DashboardPage: React.FC = () => {
  const {
    products,
    users,
    downloads,
    adminLogs,
    verifyDriveConnection,
    reconcileDrive,
    navigate,
    showToast,
  } = useStore();

  const [driveStatus, setDriveStatus] = useState<{
    checked: boolean;
    connected: boolean;
    accountEmail: string | null;
  }>({ checked: false, connected: false, accountEmail: null });
  const [reconciling, setReconciling] = useState(false);
  const [reconcileReport, setReconcileReport] = useState<DriveReconcileReport | null>(null);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [reports, setReports] = useState<ProductReportItem[]>([]);
  const [ordersState, setOrdersState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [reportsState, setReportsState] = useState<'loading' | 'ready' | 'error'>('loading');
  const [fetchError, setFetchError] = useState<string | null>(null);

  const loadDashboardData = useCallback(async () => {
    setFetchError(null);
    setOrdersState('loading');
    setReportsState('loading');

    const [driveRes, ordersRes, modRes] = await Promise.all([
      verifyDriveConnection(),
      adminApi.listOrders(),
      adminApi.listModerationData(),
    ]);

    setDriveStatus({
      checked: true,
      connected: driveRes.ok,
      accountEmail: driveRes.accountEmail ?? null,
    });

    const errors: string[] = [];

    if (ordersRes.ok && ordersRes.data?.orders) {
      setOrders(ordersRes.data.orders);
      setOrdersState('ready');
    } else {
      setOrdersState('error');
      errors.push(ordersRes.error || 'Could not load order totals.');
    }

    if (modRes.ok && modRes.data?.reports) {
      setReports(modRes.data.reports);
      setReportsState('ready');
    } else {
      setReportsState('error');
      errors.push(modRes.error || 'Could not load moderation reports.');
    }

    if (errors.length > 0) {
      setFetchError(errors.join(' '));
    }
  }, [verifyDriveConnection]);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!active) return;
      await loadDashboardData();
    })();
    return () => {
      active = false;
    };
  }, [loadDashboardData]);

  const metrics = useMemo(() => {
    const published = products.filter((p) => p.status === 'published').length;
    const drafts = products.filter((p) => p.status === 'draft' || p.status === 'review').length;
    const unpublished = products.filter(
      (p) => p.status === 'unpublished' || p.status === 'archived'
    ).length;
    const missingBinaries = products.filter((p) => !p.downloadAvailable).length;
    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
    const revenueCents = paidOrders.reduce(
      (acc, o) => acc + Math.max(0, toFiniteNumber(o.priceCents, 0)),
      0
    );
    const openReports = reports.filter(
      (r) => r.status === 'open' || r.status === 'reviewing'
    ).length;

    return {
      total: products.length,
      published,
      drafts,
      unpublished,
      missingBinaries,
      users: users.length,
      downloads: downloads.length,
      paidOrdersCount: paidOrders.length,
      revenueLabel:
        ordersState === 'ready' ? (revenueCents > 0 ? formatPrice(revenueCents) : '$0.00') : '—',
      revenueHint:
        ordersState === 'ready'
          ? `${paidOrders.length} paid`
          : ordersState === 'error'
          ? 'Unavailable'
          : 'Loading...',
      openReportsLabel: reportsState === 'ready' ? String(openReports) : '—',
    };
  }, [downloads.length, orders, ordersState, products, reports, reportsState, users.length]);

  const handleSyncDrive = async () => {
    setReconciling(true);
    const res = await reconcileDrive();
    setReconciling(false);
    if (!res.ok || !res.report) {
      showToast(res.error || 'Drive reconciliation failed.');
      return;
    }
    setReconcileReport(res.report);
    showToast(`Verified ${res.report.totalProducts} products with Google Drive.`);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Overview"
        subtitle="Catalog health, storage synchronization, and recent workspace events."
        action={
          <button
            type="button"
            onClick={() => navigate('/security/products/new')}
            className={ADMIN_BTN_PRIMARY}
          >
            <Plus className="h-4 w-4" />
            <span>New Product</span>
          </button>
        }
      />

      {fetchError && <AdminErrorBanner message={fetchError} onRetry={loadDashboardData} />}

      <AdminStatStrip
        columns={6}
        items={[
          {
            label: 'Catalog',
            value: metrics.total,
            accent: 'blue',
            onClick: () => navigate('/security/products'),
          },
          {
            label: 'Published',
            value: metrics.published,
            accent: 'emerald',
            onClick: () => navigate('/security/products'),
          },
          {
            label: 'In Review',
            value: metrics.drafts,
            accent: 'amber',
            onClick: () => navigate('/security/products'),
          },
          {
            label: 'Archived',
            value: metrics.unpublished,
            onClick: () => navigate('/security/products'),
          },
          {
            label: 'Accounts',
            value: metrics.users,
            accent: 'indigo',
            onClick: () => navigate('/security/users'),
          },
          {
            label: 'Revenue',
            value: metrics.revenueLabel,
            hint: metrics.revenueHint,
            accent: 'emerald',
            onClick: () => navigate('/security/orders'),
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Storage & Attention Queues */}
        <div className="space-y-4 lg:col-span-7">
          <AdminSurface>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
              <div className="flex min-w-0 items-center gap-3.5">
                <AdminStudioBadge gradient="from-[#06B6D4] to-[#0284C7]">
                  <Cloud className="h-4 w-4" />
                </AdminStudioBadge>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Google Drive Storage
                    </h2>
                    <AdminStatusBadge
                      label={
                        driveStatus.checked
                          ? driveStatus.connected
                            ? 'Connected'
                            : 'Attention Needed'
                          : 'Checking'
                      }
                      emphasis="solid"
                    />
                  </div>
                  <p className="mt-0.5 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                    {driveStatus.accountEmail
                      ? `${driveStatus.accountEmail} · ${metrics.downloads} downloads`
                      : `${metrics.downloads} recorded downloads`}
                  </p>
                </div>
              </div>

              <button
                type="button"
                disabled={reconciling}
                onClick={handleSyncDrive}
                className={ADMIN_BTN_SUBTLE}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${reconciling ? 'animate-spin' : ''}`} />
                <span>{reconciling ? 'Auditing...' : 'Verify Sync'}</span>
              </button>
            </div>

            <AnimatePresence>
              {reconcileReport && (
                <motion.div
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
                  className="border-b border-black/[0.06] bg-[#0071E3]/[0.05] dark:border-white/[0.08] dark:bg-[#0A84FF]/[0.1]"
                >
                  <div className="flex items-center justify-between gap-3 px-5 py-3 text-[12px]">
                    <span className="font-mono-tabular text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {reconcileReport.totalProducts} checked ·{' '}
                      {reconcileReport.repairedProductFoldersOrJson.length} repaired ·{' '}
                      {reconcileReport.missingDriveBinaries.length} missing binaries ·{' '}
                      {reconcileReport.missingDriveMedia.length} missing media
                    </span>
                    <button
                      type="button"
                      aria-label="Dismiss audit summary"
                      onClick={() => setReconcileReport(null)}
                      className={`${ADMIN_ICON_BTN} h-7 w-7 min-h-[28px] min-w-[28px]`}
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Attention Queue Rows */}
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              <button
                type="button"
                onClick={() => navigate('/security/products')}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <AdminStudioBadge gradient="from-[#F59E0B] to-[#EA580C]" size="sm">
                    <Layers className="h-4 w-4" />
                  </AdminStudioBadge>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Drafts &amp; Pending Review
                    </p>
                    <p className="truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                      Listings awaiting completion or publication approval
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono-tabular text-[15px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {metrics.drafts}
                  </span>
                  <span className={ADMIN_ICON_BTN}>
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/security/files')}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <AdminStudioBadge gradient="from-[#FF6B4A] to-[#EF4444]" size="sm">
                    <FileWarning className="h-4 w-4" />
                  </AdminStudioBadge>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Missing Release Packages
                    </p>
                    <p className="truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                      Products without an active downloadable build
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono-tabular text-[15px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {metrics.missingBinaries}
                  </span>
                  <span className={ADMIN_ICON_BTN}>
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
              </button>

              <button
                type="button"
                onClick={() => navigate('/security/reports')}
                className="flex w-full items-center justify-between gap-4 px-5 py-3.5 text-left transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <AdminStudioBadge gradient="from-[#F43F5E] to-[#E11D48]" size="sm">
                    <Flag className="h-4 w-4" />
                  </AdminStudioBadge>
                  <div className="min-w-0">
                    <p className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Open Moderation Reports
                    </p>
                    <p className="truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                      Submitted listing issues and review flags
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono-tabular text-[15px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {metrics.openReportsLabel}
                  </span>
                  <span className={ADMIN_ICON_BTN}>
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
              </button>
            </div>
          </AdminSurface>
        </div>

        {/* Right Column: Recent Activity */}
        <div className="lg:col-span-5">
          <AdminSurface>
            <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
              <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                Recent Activity
              </h2>
              <span className="font-mono-tabular text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                {adminLogs.length} events
              </span>
            </div>

            {adminLogs.length === 0 ? (
              <p className="px-5 py-10 text-center text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                No administrative actions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {adminLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {log.action} · {log.targetName}
                      </p>
                      <p className="mt-0.5 truncate text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                        {log.actorEmail}
                      </p>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                      {formatShortDateTime(log.timestamp)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </AdminSurface>
        </div>
      </div>
    </div>
  );
};
