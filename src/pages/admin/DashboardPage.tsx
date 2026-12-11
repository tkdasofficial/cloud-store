import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Cloud,
  FileCheck2,
  Plus,
  RefreshCw,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminOrderRecord, DriveReconcileReport, ProductReportItem } from '../../types/store';
import { formatPrice } from '../../utils/catalog';
import {
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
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
  const [ordersLoaded, setOrdersLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    verifyDriveConnection().then((res) => {
      if (!active) return;
      setDriveStatus({
        checked: true,
        connected: res.ok,
        accountEmail: res.accountEmail ?? null,
      });
    });

    adminApi.listOrders().then((res) => {
      if (!active) return;
      if (res.ok && res.data?.orders) {
        setOrders(res.data.orders);
      }
      setOrdersLoaded(true);
    });

    adminApi.listModerationData().then((res) => {
      if (!active) return;
      if (res.ok && res.data?.reports) {
        setReports(res.data.reports);
      }
    });

    return () => {
      active = false;
    };
  }, [verifyDriveConnection]);

  const metrics = useMemo(() => {
    const published = products.filter((p) => p.status === 'published').length;
    const drafts = products.filter((p) => p.status === 'draft' || p.status === 'review').length;
    const unpublished = products.filter(
      (p) => p.status === 'unpublished' || p.status === 'archived'
    ).length;
    const missingBinaries = products.filter((p) => !p.downloadAvailable).length;
    const paidOrders = orders.filter((o) => o.paymentStatus === 'paid');
    const revenueCents = paidOrders.reduce((acc, o) => acc + o.priceCents, 0);
    const openReports = reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length;

    return {
      total: products.length,
      published,
      drafts,
      unpublished,
      missingBinaries,
      users: users.length,
      downloads: downloads.length,
      paidOrdersCount: paidOrders.length,
      revenueLabel: ordersLoaded ? (revenueCents > 0 ? formatPrice(revenueCents) : '$0.00') : '—',
      openReports,
    };
  }, [downloads.length, orders, ordersLoaded, products, reports, users.length]);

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
        title="Dashboard"
        subtitle="Real-time overview of catalog listings, Google Drive storage, orders, and audit logs."
        action={
          <button
            type="button"
            onClick={() => navigate('/admin/products/new')}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            <Plus className="h-4 w-4" />
            <span>New Product</span>
          </button>
        }
      />

      <AdminStatStrip
        columns={6}
        items={[
          { label: 'Total Products', value: metrics.total },
          { label: 'Published', value: metrics.published },
          { label: 'Drafts / Review', value: metrics.drafts },
          { label: 'Unpublished', value: metrics.unpublished },
          { label: 'Users', value: metrics.users },
          {
            label: 'Revenue',
            value: metrics.revenueLabel,
            hint: `${metrics.paidOrdersCount} paid orders`,
          },
        ]}
      />

      {/* Drive Storage & Health Summary */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 dark:border-[#242424] dark:bg-[#121212] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-[#090909] dark:bg-[#191919] dark:text-white">
              <Cloud className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-[13px] font-semibold text-[#090909] dark:text-white">
                Google Drive Storage{' '}
                {driveStatus.checked
                  ? driveStatus.connected
                    ? '· Connected'
                    : '· Attention Needed'
                  : '· Checking...'}
              </p>
              <p className="truncate text-[12px] text-[#666666] dark:text-[#888888]">
                {driveStatus.accountEmail
                  ? `Account: ${driveStatus.accountEmail} · ${metrics.downloads} recorded downloads`
                  : `${metrics.downloads} recorded downloads across HEAVEN Cloud Store`}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={reconciling}
            onClick={handleSyncDrive}
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] disabled:opacity-50 dark:border-[#2A2A2A] dark:bg-[#191919] dark:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reconciling ? 'animate-spin' : ''}`} />
            <span>{reconciling ? 'Auditing Drive...' : 'Verify Drive Sync'}</span>
          </button>
        </div>

        {reconcileReport && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#E5E5E5] bg-white px-3.5 py-2.5 text-[12px] dark:border-[#242424] dark:bg-[#191919]">
            <span className="font-mono-tabular text-[#090909] dark:text-white">
              Checked {reconcileReport.totalProducts} products ·{' '}
              {reconcileReport.repairedProductFoldersOrJson.length} repaired ·{' '}
              {reconcileReport.missingDriveBinaries.length} missing binaries ·{' '}
              {reconcileReport.missingDriveMedia.length} missing media
            </span>
            <button
              type="button"
              onClick={() => setReconcileReport(null)}
              className="text-[11px] font-semibold text-[#666666] hover:text-[#090909] dark:text-[#AAAAAA] dark:hover:text-white"
            >
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Action Queues & Quick Links */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <button
          type="button"
          onClick={() => navigate('/admin/products')}
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-4 text-left transition-colors hover:bg-[#FAFAFA] dark:border-[#242424] dark:bg-[#121212] dark:hover:bg-[#191919]"
        >
          <div className="min-w-0">
            <p className="text-[12px] text-[#666666] dark:text-[#888888]">Pending Drafts</p>
            <p className="font-mono-tabular mt-1 text-[18px] font-semibold text-[#090909] dark:text-white">
              {metrics.drafts}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#888888]" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/files')}
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-4 text-left transition-colors hover:bg-[#FAFAFA] dark:border-[#242424] dark:bg-[#121212] dark:hover:bg-[#191919]"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[12px] text-[#666666] dark:text-[#888888]">
              {metrics.missingBinaries > 0 ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
              ) : (
                <FileCheck2 className="h-3.5 w-3.5 shrink-0" />
              )}
              <span>Missing Packages</span>
            </div>
            <p className="font-mono-tabular mt-1 text-[18px] font-semibold text-[#090909] dark:text-white">
              {metrics.missingBinaries}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#888888]" />
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/reports')}
          className="flex items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-white p-4 text-left transition-colors hover:bg-[#FAFAFA] dark:border-[#242424] dark:bg-[#121212] dark:hover:bg-[#191919]"
        >
          <div className="min-w-0">
            <p className="text-[12px] text-[#666666] dark:text-[#888888]">Open Reports</p>
            <p className="font-mono-tabular mt-1 text-[18px] font-semibold text-[#090909] dark:text-white">
              {metrics.openReports}
            </p>
          </div>
          <ArrowRight className="h-4 w-4 shrink-0 text-[#888888]" />
        </button>
      </section>

      {/* Recent Admin Activity */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#121212]">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-4 py-3.5 dark:border-[#242424]">
          <h2 className="text-[14px] font-semibold text-[#090909] dark:text-white">
            Recent Activity
          </h2>
          <AdminStatusBadge label={`${adminLogs.length} events`} />
        </div>

        {adminLogs.length === 0 ? (
          <p className="px-4 py-8 text-center text-[12px] text-[#888888]">
            No administrative actions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424]">
            {adminLogs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[#090909] dark:text-white">
                    {log.action} · <span className="font-semibold">{log.targetName}</span>
                  </p>
                  <p className="truncate text-[11px] text-[#666666] dark:text-[#888888]">
                    {log.actorEmail}
                  </p>
                </div>
                <span className="font-mono-tabular shrink-0 text-[11px] text-[#888888]">
                  {formatShortDateTime(log.timestamp)}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
