import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Receipt, RotateCcw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminOrderRecord, OrderPaymentStatus } from '../../types/store';
import { formatPrice, toFiniteNumber } from '../../utils/catalog';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_SUBTLE,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
  AdminStudioBadge,
  AdminSurface,
  formatShortDateTime,
} from './AdminShared';

const DEFAULT_REFUND_REASON = 'Customer requested refund';

export const OrdersPaymentsPage: React.FC = () => {
  const { refreshAdminLogs, showToast } = useStore();

  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderPaymentStatus>('all');

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRecord | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminOrderRecord | null>(null);
  const [refundReason, setRefundReason] = useState(DEFAULT_REFUND_REASON);
  const [processingRefund, setProcessingRefund] = useState(false);

  const loadOrders = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.listOrders();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Could not load orders & payment records.');
      return;
    }
    setOrders(res.data.orders);
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const openOrderDetails = (order: AdminOrderRecord) => {
    setSelectedOrder(order);
    setRefundReason(DEFAULT_REFUND_REASON);
  };

  const openRefundTarget = (order: AdminOrderRecord) => {
    if (selectedOrder?.id !== order.id) {
      setRefundReason(DEFAULT_REFUND_REASON);
    }
    setRefundTarget(order);
  };

  const summary = useMemo(() => {
    const paid = orders.filter((o) => o.paymentStatus === 'paid');
    const refunded = orders.filter((o) => o.paymentStatus === 'refunded');
    const paidRevenue = paid.reduce((s, o) => s + Math.max(0, toFiniteNumber(o.priceCents, 0)), 0);
    const refundedTotal = refunded.reduce(
      (s, o) => s + Math.max(0, toFiniteNumber(o.priceCents, 0)),
      0
    );
    return {
      totalOrders: orders.length,
      paidCount: paid.length,
      refundedCount: refunded.length,
      grossRevenue: paidRevenue > 0 ? formatPrice(paidRevenue) : '$0.00',
      refundedValue: refundedTotal > 0 ? formatPrice(refundedTotal) : '$0.00',
    };
  }, [orders]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'all' && o.paymentStatus !== statusFilter) return false;
      if (!q) return true;
      return (
        o.receiptCode.toLowerCase().includes(q) ||
        o.productName.toLowerCase().includes(q) ||
        o.buyerEmail.toLowerCase().includes(q) ||
        o.transactionRef.toLowerCase().includes(q)
      );
    });
  }, [orders, search, statusFilter]);

  const handleConfirmRefund = async () => {
    if (!refundTarget) return;
    setProcessingRefund(true);
    const res = await adminApi.refundOrder(refundTarget.id, refundReason.trim());
    setProcessingRefund(false);
    if (!res.ok) {
      showToast(res.error || 'Refund processing failed.');
      return;
    }
    showToast(`Refund issued for order ${refundTarget.receiptCode}.`);
    setRefundTarget(null);
    setRefundReason(DEFAULT_REFUND_REASON);
    setSelectedOrder(null);
    await Promise.all([loadOrders(), refreshAdminLogs()]);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Orders & Payments"
        subtitle="Transaction history, receipts, and refund controls."
      />

      <AdminStatStrip
        columns={4}
        items={[
          { label: 'Total Orders', value: summary.totalOrders, accent: 'blue' },
          { label: 'Paid Orders', value: summary.paidCount, accent: 'teal' },
          { label: 'Gross Revenue', value: summary.grossRevenue, accent: 'emerald' },
          {
            label: 'Refunded',
            value: summary.refundedValue,
            hint: `${summary.refundedCount} orders`,
            accent: summary.refundedCount > 0 ? 'rose' : undefined,
          },
        ]}
      />

      {error && <AdminErrorBanner message={error} onRetry={loadOrders} />}

      <AdminFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search receipt, buyer email, product..."
      >
        <select
          aria-label="Filter by payment status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | OrderPaymentStatus)}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="all">All Payments</option>
          <option value="paid">Paid</option>
          <option value="refunded">Refunded</option>
          <option value="pending">Pending</option>
          <option value="failed">Failed</option>
        </select>
      </AdminFilterBar>

      {loading ? (
        <AdminLoadingState label="Loading payment transactions..." />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No orders recorded"
          description="Completed paid product purchases will appear here with receipt numbers and refund controls."
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {filtered.map((order) => (
              <article
                key={order.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <AdminStudioBadge gradient="from-[#10B981] to-[#059669]" size="sm">
                    <Receipt className="h-4 w-4" />
                  </AdminStudioBadge>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="truncate text-[14px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {order.productName}
                      </h2>
                      <AdminStatusBadge
                        label={order.paymentStatus}
                        emphasis={order.paymentStatus === 'paid' ? 'solid' : 'subtle'}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                      {order.buyerEmail} ·{' '}
                      <span className="font-mono-tabular">{order.receiptCode}</span> ·{' '}
                      <span className="font-mono-tabular font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {formatPrice(order.priceCents)}
                      </span>{' '}
                      ·{' '}
                      <span className="font-mono-tabular">
                        {formatShortDateTime(order.purchasedAt)}
                      </span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => openOrderDetails(order)}
                    className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-4`}
                  >
                    Details
                  </button>
                  {order.paymentStatus === 'paid' && (
                    <button
                      type="button"
                      onClick={() => openRefundTarget(order)}
                      className={`${ADMIN_BTN_DANGER} min-h-[36px] px-4`}
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Refund</span>
                    </button>
                  )}
                </div>
              </article>
            ))}
          </div>
        </AdminSurface>
      )}

      {/* Order Details Drawer */}
      <AdminDrawerModal
        open={Boolean(selectedOrder)}
        title={selectedOrder ? `Order ${selectedOrder.receiptCode}` : ''}
        subtitle={selectedOrder?.productName}
        onClose={() => setSelectedOrder(null)}
      >
        {selectedOrder && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 border-b border-black/[0.06] pb-4 text-[12.5px] dark:border-white/[0.08]">
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Amount</p>
                <p className="font-mono-tabular mt-0.5 text-[18px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {formatPrice(selectedOrder.priceCents)}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Payment Status</p>
                <div className="mt-1">
                  <AdminStatusBadge label={selectedOrder.paymentStatus} emphasis="solid" />
                </div>
              </div>
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Buyer</p>
                <p className="mt-0.5 truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {selectedOrder.buyerName}
                </p>
                <p className="truncate text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                  {selectedOrder.buyerEmail}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Provider &amp; Ref</p>
                <p className="mt-0.5 font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {selectedOrder.paymentProvider}
                </p>
                <p className="font-mono-tabular truncate text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                  {selectedOrder.transactionRef}
                </p>
              </div>
            </div>

            {selectedOrder.paymentStatus === 'refunded' && (
              <div className="rounded-2xl bg-[#EF4444]/10 p-4 text-[12.5px] text-[#B91C1C] dark:bg-[#EF4444]/18 dark:text-[#FCA5A5]">
                <p className="font-semibold">
                  Refunded on {formatShortDateTime(selectedOrder.refundedAt)}
                </p>
                <p className="mt-0.5 opacity-90">
                  Reason: {selectedOrder.refundReason || 'Admin issued refund'}
                </p>
              </div>
            )}

            {selectedOrder.paymentStatus === 'paid' && (
              <div className="space-y-3">
                <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                  Refund Reason
                </label>
                <input
                  type="text"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className={ADMIN_INPUT_CLASS}
                />
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => openRefundTarget(selectedOrder)}
                    className={ADMIN_BTN_DANGER}
                  >
                    Process Refund
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </AdminDrawerModal>

      <AdminConfirmDialog
        open={Boolean(refundTarget)}
        title={`Refund ${refundTarget?.receiptCode}?`}
        description={`Marks payment (${formatPrice(refundTarget?.priceCents ?? 0)}) as refunded for ${refundTarget?.buyerEmail} and records an Admin audit entry.`}
        confirmLabel="Confirm Refund"
        tone="danger"
        busy={processingRefund}
        onCancel={() => setRefundTarget(null)}
        onConfirm={handleConfirmRefund}
      />
    </div>
  );
};
