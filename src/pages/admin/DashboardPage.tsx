import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowUpRight, Cloud, Plus, RefreshCw, X } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminOrderRecord, DriveReconcileReport, ProductReportItem } from '../../types/store';
import { formatPrice, toFiniteNumber } from '../../utils/catalog';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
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
    const revenueCents = paidOrders.reduce(
      (acc, o) => acc + Math.max(0, toFiniteNumber(o.priceCents, 0)),
      0
    );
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
        title="Overview"
        subtitle="Catalog health, storage synchronization, and recent workspace events."
        action={
          <button
            type="button"
            onClick={() => navigate('/admin/products/new')}
            className={ADMIN_BTN_PRIMARY}
          >
            <Plus className="h-4 w-4" />
            <span>New Product</span>
          </button>
        }
      />

      <AdminStatStrip
        columns={6}
        items={[
          { label: 'Catalog', value: metrics.total, onClick: () => navigate('/admin/products') },
          { label: 'Published', value: metrics.published, onClick: () => navigate('/admin/products') },
          { label: 'In Review', value: metrics.drafts, onClick: () => navigate('/admin/products') },
          { label: 'Archived', value: metrics.unpublished, onClick: () => navigate('/admin/products') },
          { label: 'Accounts', value: metrics.users, onClick: () => navigate('/admin/users') },
          {
            label: 'Revenue',
            value: metrics.revenueLabel,
            hint: `${metrics.paidOrdersCount} paid`,
            onClick: () => navigate('/admin/orders'),
          },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Left Column: Storage & Attention Queues */}
        <div className="space-y-4 lg:col-span-7">
          <AdminSurface>
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] px-5 py-4 dark:border-[#222222]">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#1E1E1E] dark:text-white">
                  <Cloud className="h-4 w-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2.5">
                    <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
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
                  <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#8A8A8A]">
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
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  className="overflow-hidden border-b border-[#E5E5E5] bg-[#FAFAFA] dark:border-[#222222] dark:bg-[#181818]"
                >
                  <div className="flex items-center justify-between gap-3 px-5 py-3 text-[12px]">
                    <span className="font-mono-tabular text-[#090909] dark:text-white">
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
            <div className="divide-y divide-[#F0F0F0] dark:divide-[#1E1E1E]">
              <div className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717]">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#090909] dark:text-white">
                    Drafts &amp; Pending Review
                  </p>
                  <p className="text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                    Listings awaiting completion or publication approval
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono-tabular text-[15px] font-bold text-[#090909] dark:text-white">
                    {metrics.drafts}
                  </span>
                  <button
                    type="button"
                    aria-label="Open drafts queue"
                    onClick={() => navigate('/admin/products')}
                    className={ADMIN_ICON_BTN}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717]">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#090909] dark:text-white">
                    Missing Release Packages
                  </p>
                  <p className="text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                    Products without an active downloadable build
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono-tabular text-[15px] font-bold text-[#090909] dark:text-white">
                    {metrics.missingBinaries}
                  </span>
                  <button
                    type="button"
                    aria-label="Inspect missing packages"
                    onClick={() => navigate('/admin/files')}
                    className={ADMIN_ICON_BTN}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex items-center justify-between gap-4 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717]">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-[#090909] dark:text-white">
                    Open Moderation Reports
                  </p>
                  <p className="text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                    Submitted listing issues and review flags
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-3">
                  <span className="font-mono-tabular text-[15px] font-bold text-[#090909] dark:text-white">
                    {metrics.openReports}
                  </span>
                  <button
                    type="button"
                    aria-label="Open moderation queue"
                    onClick={() => navigate('/admin/reports')}
                    className={ADMIN_ICON_BTN}
                  >
                    <ArrowUpRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          </AdminSurface>
        </div>

        {/* Right Column: Recent Activity */}
        <div className="lg:col-span-5">
          <AdminSurface>
            <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4 dark:border-[#222222]">
              <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
                Recent Activity
              </h2>
              <span className="font-mono-tabular text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                {adminLogs.length} events
              </span>
            </div>

            {adminLogs.length === 0 ? (
              <p className="px-5 py-10 text-center text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                No administrative actions recorded yet.
              </p>
            ) : (
              <div className="divide-y divide-[#F0F0F0] dark:divide-[#1E1E1E]">
                {adminLogs.slice(0, 8).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-start justify-between gap-3 px-5 py-3 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717]"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[12px] font-semibold text-[#090909] dark:text-white">
                        {log.action} · {log.targetName}
                      </p>
                      <p className="mt-0.5 truncate text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                        {log.actorEmail}
                      </p>
                    </div>
                    <span className="font-mono-tabular shrink-0 text-[11px] text-[#737373] dark:text-[#8A8A8A]">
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
