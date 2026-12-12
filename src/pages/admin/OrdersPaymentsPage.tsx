import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Receipt, RotateCcw } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminOrderRecord, OrderPaymentStatus } from '../../types/store';
import { formatPrice, toFiniteNumber } from '../../utils/catalog';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_BTN_SUBTLE,
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
  AdminSurface,
  formatShortDateTime,
} from './AdminShared';

export const OrdersPaymentsPage: React.FC = () => {
  const { refreshAdminLogs, showToast } = useStore();

  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OrderPaymentStatus>('all');

  const [selectedOrder, setSelectedOrder] = useState<AdminOrderRecord | null>(null);
  const [refundTarget, setRefundTarget] = useState<AdminOrderRecord | null>(null);
  const [refundReason, setRefundReason] = useState('Customer requested refund');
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
          { label: 'Total Orders', value: summary.totalOrders },
          { label: 'Paid Orders', value: summary.paidCount },
          { label: 'Gross Revenue', value: summary.grossRevenue },
          {
            label: 'Refunded',
            value: summary.refundedValue,
            hint: `${summary.refundedCount} orders`,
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
          className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#121212] dark:text-white dark:focus:border-white"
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
          <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
            {filtered.map((order) => (
              <article
                key={order.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717] sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#1E1E1E] dark:text-white">
                    <Receipt className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="truncate text-[14px] font-bold text-[#090909] dark:text-white">
                        {order.productName}
                      </h2>
                      <AdminStatusBadge
                        label={order.paymentStatus}
                        emphasis={order.paymentStatus === 'paid' ? 'solid' : 'subtle'}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                      {order.buyerEmail} · <span className="font-mono-tabular">{order.receiptCode}</span> ·{' '}
                      <span className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                        {formatPrice(order.priceCents)}
                      </span>{' '}
                      · <span className="font-mono-tabular">{formatShortDateTime(order.purchasedAt)}</span>
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => setSelectedOrder(order)}
                    className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-4`}
                  >
                    Details
                  </button>
                  {order.paymentStatus === 'paid' && (
                    <button
                      type="button"
                      onClick={() => setRefundTarget(order)}
                      className={`${ADMIN_BTN_SECONDARY} min-h-[36px] px-4`}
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
            <div className="grid grid-cols-2 gap-4 border-b border-[#E5E5E5] pb-4 text-[12px] dark:border-[#242424]">
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Amount</p>
                <p className="font-mono-tabular mt-0.5 text-[16px] font-bold text-[#090909] dark:text-white">
                  {formatPrice(selectedOrder.priceCents)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Payment Status</p>
                <div className="mt-1">
                  <AdminStatusBadge label={selectedOrder.paymentStatus} emphasis="solid" />
                </div>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Buyer</p>
                <p className="mt-0.5 truncate font-semibold text-[#090909] dark:text-white">
                  {selectedOrder.buyerName}
                </p>
                <p className="truncate text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                  {selectedOrder.buyerEmail}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Provider &amp; Ref</p>
                <p className="mt-0.5 font-semibold text-[#090909] dark:text-white">
                  {selectedOrder.paymentProvider}
                </p>
                <p className="font-mono-tabular truncate text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                  {selectedOrder.transactionRef}
                </p>
              </div>
            </div>

            {selectedOrder.paymentStatus === 'refunded' && (
              <div className="rounded-[16px] border border-[#E5E5E5] bg-[#FAFAFA] p-4 text-[12px] text-[#090909] dark:border-[#262626] dark:bg-[#181818] dark:text-white">
                <p className="font-bold">
                  Refunded on {formatShortDateTime(selectedOrder.refundedAt)}
                </p>
                <p className="mt-0.5 text-[#525252] dark:text-[#B3B3B3]">
                  Reason: {selectedOrder.refundReason || 'Admin issued refund'}
                </p>
              </div>
            )}

            {selectedOrder.paymentStatus === 'paid' && (
              <div className="space-y-3">
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Refund Reason
                </label>
                <input
                  type="text"
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
                />
                <div className="flex justify-end pt-1">
                  <button
                    type="button"
                    onClick={() => setRefundTarget(selectedOrder)}
                    className={ADMIN_BTN_PRIMARY}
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
        busy={processingRefund}
        onCancel={() => setRefundTarget(null)}
        onConfirm={handleConfirmRefund}
      />
    </div>
  );
};
