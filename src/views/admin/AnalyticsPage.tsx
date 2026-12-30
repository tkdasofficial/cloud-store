import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { RefreshCw } from 'lucide-react';
import { supabase } from '../../../supabase/config/index.ts';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminOrderRecord, AdminUserDirectoryItem, ProductCategory } from '../../types/store';
import { formatPrice, toFiniteNumber } from '../../utils/catalog';
import {
  ADMIN_ICON_BTN,
  ADMIN_SELECT_CLASS,
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
  AdminPageHeader,
  AdminSegmentedTabs,
  AdminStatStrip,
  AdminSurface,
} from './AdminShared';

type DateRangeKey = '7d' | '30d' | '90d' | 'all';
type MetricAxis = 'downloads' | 'revenue';

interface DownloadAnalyticsRow {
  id: string;
  product_id: string;
  product_name: string;
  category: ProductCategory;
  status: string;
  downloaded_at: string;
}

const CATEGORY_BAR_COLOR: Record<ProductCategory, string> = {
  apps: 'bg-[#0071E3] dark:bg-[#0A84FF]',
  games: 'bg-[#FF6B4A] dark:bg-[#FF7B5C]',
  books: 'bg-[#F59E0B] dark:bg-[#FFB340]',
  assets: 'bg-[#BF5AF2] dark:bg-[#CA7BFF]',
};

export const AnalyticsPage: React.FC = () => {
  const { products } = useStore();

  const [range, setRange] = useState<DateRangeKey>('30d');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductCategory>('all');
  const [metricAxis, setMetricAxis] = useState<MetricAxis>('downloads');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [downloads, setDownloads] = useState<DownloadAnalyticsRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [users, setUsers] = useState<AdminUserDirectoryItem[]>([]);
  const [downloadsOk, setDownloadsOk] = useState(false);
  const [ordersOk, setOrdersOk] = useState(false);
  const [usersOk, setUsersOk] = useState(false);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);

    const [dlRes, ordRes, usrRes] = await Promise.all([
      supabase
        .from('downloads')
        .select('id, product_id, product_name, category, status, downloaded_at')
        .order('downloaded_at', { ascending: false })
        .limit(1000),
      adminApi.listOrders(),
      adminApi.listUsersDirectory(),
    ]);

    setLoading(false);

    const errors: string[] = [];

    if (dlRes.error) {
      setDownloadsOk(false);
      errors.push(`Downloads: ${dlRes.error.message}`);
    } else {
      setDownloads((dlRes.data ?? []) as DownloadAnalyticsRow[]);
      setDownloadsOk(true);
    }

    if (ordRes.ok && ordRes.data?.orders) {
      setOrders(ordRes.data.orders);
      setOrdersOk(true);
    } else {
      setOrdersOk(false);
      errors.push(`Orders: ${ordRes.error || 'Unable to load orders.'}`);
    }

    if (usrRes.ok && usrRes.data?.users) {
      setUsers(usrRes.data.users);
      setUsersOk(true);
    } else {
      setUsersOk(false);
      errors.push(`Users: ${usrRes.error || 'Unable to load user signups.'}`);
    }

    if (errors.length > 0) {
      setError(errors.join(' · '));
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const cutoffMs = useMemo(() => {
    if (range === 'all') return 0;
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    return Date.now() - days * 24 * 60 * 60 * 1000;
  }, [range]);

  const scopedDownloads = useMemo(
    () =>
      downloads.filter((d) => {
        if (d.status !== 'ready') return false;
        if (typeFilter !== 'all' && d.category !== typeFilter) return false;
        if (cutoffMs > 0 && new Date(d.downloaded_at).getTime() < cutoffMs) return false;
        return true;
      }),
    [cutoffMs, downloads, typeFilter]
  );

  const scopedOrders = useMemo(
    () =>
      orders.filter((o) => {
        if (o.paymentStatus !== 'paid') return false;
        if (typeFilter !== 'all' && o.category !== typeFilter) return false;
        if (cutoffMs > 0 && new Date(o.purchasedAt).getTime() < cutoffMs) return false;
        return true;
      }),
    [cutoffMs, orders, typeFilter]
  );

  const scopedSignups = useMemo(
    () =>
      users.filter((u) => {
        if (cutoffMs > 0 && new Date(u.createdAt).getTime() < cutoffMs) return false;
        return true;
      }),
    [cutoffMs, users]
  );

  const revenueCents = useMemo(
    () => scopedOrders.reduce((s, o) => s + Math.max(0, toFiniteNumber(o.priceCents, 0)), 0),
    [scopedOrders]
  );

  const topProducts = useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; category: ProductCategory; downloads: number; revenue: number }
    >();

    for (const p of products) {
      if (typeFilter !== 'all' && p.category !== typeFilter) continue;
      map.set(p.id, {
        id: p.id,
        name: p.name,
        category: p.category,
        downloads: 0,
        revenue: 0,
      });
    }

    for (const d of scopedDownloads) {
      const existing = map.get(d.product_id) ?? {
        id: d.product_id,
        name: d.product_name,
        category: d.category,
        downloads: 0,
        revenue: 0,
      };
      existing.downloads += 1;
      map.set(d.product_id, existing);
    }

    for (const o of scopedOrders) {
      const existing = map.get(o.productId) ?? {
        id: o.productId,
        name: o.productName,
        category: o.category,
        downloads: 0,
        revenue: 0,
      };
      existing.revenue += Math.max(0, toFiniteNumber(o.priceCents, 0));
      map.set(o.productId, existing);
    }

    return Array.from(map.values())
      .filter((item) => item.downloads > 0 || item.revenue > 0)
      .sort((a, b) =>
        metricAxis === 'revenue'
          ? b.revenue - a.revenue || b.downloads - a.downloads
          : b.downloads - a.downloads || b.revenue - a.revenue
      )
      .slice(0, 8);
  }, [metricAxis, products, scopedDownloads, scopedOrders, typeFilter]);

  const maxProductValue = useMemo(
    () =>
      Math.max(
        1,
        ...topProducts.map((p) => (metricAxis === 'revenue' ? p.revenue : p.downloads))
      ),
    [metricAxis, topProducts]
  );

  const categoryPerformance = useMemo(() => {
    const types: ProductCategory[] = ['apps', 'games', 'books', 'assets'];
    return types.map((t) => {
      const count = products.filter((p) => p.category === t).length;
      const dl = scopedDownloads.filter((d) => d.category === t).length;
      const rev = scopedOrders
        .filter((o) => o.category === t)
        .reduce((sum, o) => sum + Math.max(0, toFiniteNumber(o.priceCents, 0)), 0);
      return { type: t, listings: count, downloads: dl, revenue: rev };
    });
  }, [products, scopedDownloads, scopedOrders]);

  const maxCategoryValue = useMemo(
    () =>
      Math.max(
        1,
        ...categoryPerformance.map((c) => (metricAxis === 'revenue' ? c.revenue : c.downloads))
      ),
    [categoryPerformance, metricAxis]
  );

  const primaryBarFill =
    metricAxis === 'revenue'
      ? 'bg-[#0B8F5F] dark:bg-[#30D158]'
      : 'bg-[#0071E3] dark:bg-[#0A84FF]';

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Analytics"
        subtitle="Live downloads, paid orders, and category breakdown."
        action={
          <button
            type="button"
            onClick={loadAnalytics}
            aria-label="Refresh analytics"
            className={ADMIN_ICON_BTN}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {/* Unified Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <AdminSegmentedTabs
          layoutId="analytics-range-tab"
          value={range}
          onChange={(id) => setRange(id as DateRangeKey)}
          items={[
            { id: '7d', label: '7D' },
            { id: '30d', label: '30D' },
            { id: '90d', label: '90D' },
            { id: 'all', label: 'All Time' },
          ]}
        />

        <div className="flex flex-wrap items-center gap-2">
          <AdminSegmentedTabs
            layoutId="analytics-axis-tab"
            value={metricAxis}
            onChange={(id) => setMetricAxis(id as MetricAxis)}
            items={[
              { id: 'downloads', label: 'Downloads' },
              { id: 'revenue', label: 'Revenue' },
            ]}
          />

          <select
            aria-label="Filter analytics by product type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value as 'all' | ProductCategory)}
            className={ADMIN_SELECT_CLASS}
          >
            <option value="all">All Types</option>
            <option value="apps">Apps</option>
            <option value="games">Games</option>
            <option value="books">Books</option>
            <option value="assets">Assets</option>
          </select>
        </div>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={loadAnalytics} />}

      {loading ? (
        <AdminLoadingState label="Aggregating live backend metrics..." />
      ) : (
        <>
          <AdminStatStrip
            columns={4}
            items={[
              {
                label: 'Completed Downloads',
                value: downloadsOk ? scopedDownloads.length : '—',
                accent: 'blue',
              },
              {
                label: 'Paid Orders',
                value: ordersOk ? scopedOrders.length : '—',
                accent: 'teal',
              },
              {
                label: 'Net Revenue',
                value: ordersOk ? (revenueCents > 0 ? formatPrice(revenueCents) : '$0.00') : '—',
                accent: 'emerald',
              },
              {
                label: 'User Signups',
                value: usersOk ? scopedSignups.length : '—',
                accent: 'indigo',
              },
            ]}
          />

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            {/* Top Products */}
            <AdminSurface className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Top Products
                </h2>
                <span className="text-[11.5px] font-medium capitalize text-[#6E6E73] dark:text-[#98989D]">
                  By {metricAxis}
                </span>
              </div>

              {topProducts.length === 0 ? (
                <div className="mt-4">
                  <AdminEmptyState
                    title="Insufficient activity"
                    description="No completed downloads or paid orders recorded for this filter window."
                  />
                </div>
              ) : (
                <div className="mt-5 space-y-4">
                  {topProducts.map((item) => {
                    const val = metricAxis === 'revenue' ? item.revenue : item.downloads;
                    const ratio = val > 0 ? Math.max(0.04, val / maxProductValue) : 0;
                    const scale = Number.isFinite(ratio) ? Math.min(1, ratio) : 0;
                    return (
                      <div key={item.id}>
                        <div className="flex items-center justify-between gap-3 text-[12.5px]">
                          <span className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {item.name}
                          </span>
                          <span className="font-mono-tabular shrink-0 text-[#6E6E73] dark:text-[#98989D]">
                            {item.downloads} dl
                            {item.revenue > 0 ? ` · ${formatPrice(item.revenue)}` : ''}
                          </span>
                        </div>
                        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.1]">
                          <motion.div
                            initial={{ scaleX: 0 }}
                            animate={{ scaleX: scale }}
                            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                            className={`h-full w-full origin-left rounded-full ${primaryBarFill}`}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </AdminSurface>

            {/* Category Breakdown */}
            <AdminSurface className="p-5">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Breakdown by Type
                </h2>
                <span className="text-[11.5px] font-medium capitalize text-[#6E6E73] dark:text-[#98989D]">
                  By {metricAxis}
                </span>
              </div>

              <div className="mt-5 space-y-4">
                {categoryPerformance.map((row) => {
                  const val = metricAxis === 'revenue' ? row.revenue : row.downloads;
                  const ratio = val > 0 ? Math.max(0.04, val / maxCategoryValue) : 0;
                  const scale = Number.isFinite(ratio) ? Math.min(1, ratio) : 0;
                  return (
                    <div key={row.type}>
                      <div className="flex items-center justify-between gap-3 text-[12.5px]">
                        <span className="font-semibold capitalize text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {row.type}{' '}
                          <span className="font-mono-tabular font-normal text-[#6E6E73] dark:text-[#98989D]">
                            · {row.listings}
                          </span>
                        </span>
                        <span className="font-mono-tabular text-[#6E6E73] dark:text-[#98989D]">
                          {row.downloads} dl
                          {row.revenue > 0 ? ` · ${formatPrice(row.revenue)}` : ''}
                        </span>
                      </div>
                      <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-black/[0.06] dark:bg-white/[0.1]">
                        <motion.div
                          initial={{ scaleX: 0 }}
                          animate={{ scaleX: scale }}
                          transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                          className={`h-full w-full origin-left rounded-full ${CATEGORY_BAR_COLOR[row.type]}`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </AdminSurface>
          </div>
        </>
      )}
    </div>
  );
};
