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
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
      <section className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                driveStatus.checked && !driveStatus.connected
                  ? 'border border-[#090909] bg-white text-[#090909] dark:border-white dark:bg-[#1E1E1E] dark:text-white'
                  : 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
              }`}
            >
              <Cloud className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-[14px] font-bold text-[#090909] dark:text-white">
                  Google Drive Storage
                </p>
                <AdminStatusBadge
                  label={
                    driveStatus.checked
                      ? driveStatus.connected
                        ? 'Connected'
                        : 'Attention Needed'
                      : 'Checking...'
                  }
                />
              </div>
              <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#808080]">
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
            className="inline-flex min-h-[40px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#EBEBEB] disabled:opacity-50 dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${reconciling ? 'animate-spin' : ''}`} />
            <span>{reconciling ? 'Auditing Drive...' : 'Verify Drive Sync'}</span>
          </button>
        </div>

        {reconcileReport && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[18px] bg-[#F5F5F5] px-4 py-3 text-[12px] dark:bg-[#1E1E1E]">
            <span className="font-mono-tabular text-[#090909] dark:text-white">
              Checked {reconcileReport.totalProducts} products ·{' '}
              {reconcileReport.repairedProductFoldersOrJson.length} repaired ·{' '}
              {reconcileReport.missingDriveBinaries.length} missing binaries ·{' '}
              {reconcileReport.missingDriveMedia.length} missing media
            </span>
            <button
              type="button"
              onClick={() => setReconcileReport(null)}
              className="min-h-[30px] rounded-full bg-white px-3 text-[11px] font-semibold text-[#090909] dark:bg-[#262626] dark:text-white"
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
          className="flex items-center justify-between gap-3 rounded-full border border-[#E5E5E5] bg-white px-5 py-3.5 text-left transition-colors hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#737373] dark:text-[#808080]">
              Pending Drafts
            </p>
            <p className="font-mono-tabular mt-0.5 text-[18px] font-bold text-[#090909] dark:text-white">
              {metrics.drafts}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/files')}
          className="flex items-center justify-between gap-3 rounded-full border border-[#E5E5E5] bg-white px-5 py-3.5 text-left transition-colors hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]"
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-[#737373] dark:text-[#808080]">
              {metrics.missingBinaries > 0 ? (
                <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-[#090909] dark:text-white" />
              ) : (
                <FileCheck2 className="h-3.5 w-3.5 shrink-0 text-[#090909] dark:text-white" />
              )}
              <span>Missing Packages</span>
            </div>
            <p className="font-mono-tabular mt-0.5 text-[18px] font-bold text-[#090909] dark:text-white">
              {metrics.missingBinaries}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>

        <button
          type="button"
          onClick={() => navigate('/admin/reports')}
          className="flex items-center justify-between gap-3 rounded-full border border-[#E5E5E5] bg-white px-5 py-3.5 text-left transition-colors hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:hover:bg-[#1E1E1E]"
        >
          <div className="min-w-0">
            <p className="text-[11px] font-semibold text-[#737373] dark:text-[#808080]">
              Open Reports
            </p>
            <p className="font-mono-tabular mt-0.5 text-[18px] font-bold text-[#090909] dark:text-white">
              {metrics.openReports}
            </p>
          </div>
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
            <ArrowRight className="h-4 w-4" />
          </span>
        </button>
      </section>

      {/* Recent Admin Activity */}
      <section className="rounded-[24px] border border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#141414]">
        <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
          <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
            Recent Activity
          </h2>
          <AdminStatusBadge label={`${adminLogs.length} events`} />
        </div>

        {adminLogs.length === 0 ? (
          <p className="px-5 py-8 text-center text-[12px] text-[#737373] dark:text-[#808080]">
            No administrative actions recorded yet.
          </p>
        ) : (
          <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424]">
            {adminLogs.slice(0, 10).map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 px-5 py-3.5"
              >
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[13px] font-medium text-[#090909] dark:text-white">
                    {log.action} · <span className="font-semibold">{log.targetName}</span>
                  </p>
                  <p className="truncate text-[11px] text-[#737373] dark:text-[#808080]">
                    {log.actorEmail}
                  </p>
                </div>
                <span className="font-mono-tabular shrink-0 rounded-full bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-medium text-[#525252] dark:bg-[#262626] dark:text-[#B3B3B3]">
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
