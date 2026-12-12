import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { supabase } from '../../../supabase/config/index.ts';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminOrderRecord, AdminUserDirectoryItem, ProductCategory } from '../../types/store';
import { formatPrice, toFiniteNumber } from '../../utils/catalog';
import {
  AdminEmptyState,
  AdminErrorBanner,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatStrip,
} from './AdminShared';

type DateRangeKey = '7d' | '30d' | '90d' | 'all';

interface DownloadAnalyticsRow {
  id: string;
  product_id: string;
  product_name: string;
  category: ProductCategory;
  status: string;
  downloaded_at: string;
}

const CATEGORY_BAR_COLORS: Record<ProductCategory, string> = {
  apps: 'bg-[#090909] dark:bg-white',
  games: 'bg-[#404040] dark:bg-[#D4D4D4]',
  books: 'bg-[#737373] dark:bg-[#9E9E9E]',
  assets: 'bg-[#A3A3A3] dark:bg-[#737373]',
};

export const AnalyticsPage: React.FC = () => {
  const { products } = useStore();

  const [range, setRange] = useState<DateRangeKey>('30d');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductCategory>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [downloads, setDownloads] = useState<DownloadAnalyticsRow[]>([]);
  const [orders, setOrders] = useState<AdminOrderRecord[]>([]);
  const [users, setUsers] = useState<AdminUserDirectoryItem[]>([]);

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

    if (dlRes.error) {
      setError(dlRes.error.message);
      return;
    }

    setDownloads((dlRes.data ?? []) as DownloadAnalyticsRow[]);
    if (ordRes.ok && ordRes.data?.orders) setOrders(ordRes.data.orders);
    if (usrRes.ok && usrRes.data?.users) setUsers(usrRes.data.users);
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
      .sort((a, b) => b.downloads - a.downloads || b.revenue - a.revenue)
      .slice(0, 8);
  }, [products, scopedDownloads, scopedOrders, typeFilter]);

  const maxProductDownloads = useMemo(
    () => Math.max(1, ...topProducts.map((p) => p.downloads)),
    [topProducts]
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

  const maxCategoryDownloads = useMemo(
    () => Math.max(1, ...categoryPerformance.map((c) => c.downloads)),
    [categoryPerformance]
  );

  return (
    <div className="space-y-5">
      <AdminPageHeader title="Analytics" />

      {/* Filter Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {(
            [
              { id: '7d', label: '7 Days' },
              { id: '30d', label: '30 Days' },
              { id: '90d', label: '90 Days' },
              { id: 'all', label: 'All Time' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRange(r.id)}
              className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-4 text-[12px] font-semibold transition-colors ${
                range === r.id
                  ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                  : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        <select
          aria-label="Filter analytics by product type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | ProductCategory)}
          className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white"
        >
          <option value="all">All Product Types</option>
          <option value="apps">Apps</option>
          <option value="games">Games</option>
          <option value="books">Books</option>
          <option value="assets">Assets</option>
        </select>
      </div>

      {error && <AdminErrorBanner message={error} onRetry={loadAnalytics} />}

      {loading ? (
        <AdminLoadingState label="Aggregating live backend metrics..." />
      ) : (
        <>
          <AdminStatStrip
            columns={4}
            items={[
              { label: 'Completed Downloads', value: scopedDownloads.length },
              { label: 'Paid Orders', value: scopedOrders.length },
              {
                label: 'Net Revenue',
                value: revenueCents > 0 ? formatPrice(revenueCents) : '$0.00',
              },
              { label: 'User Signups', value: scopedSignups.length },
            ]}
          />

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Top Products */}
            <section className="rounded-[24px] border border-[#E5E5E5] bg-white p-5 dark:border-[#242424] dark:bg-[#141414]">
              <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">Top Products</h2>
              {topProducts.length === 0 ? (
                <div className="mt-4">
                  <AdminEmptyState
                    title="Insufficient activity"
                    description="No completed downloads or paid orders recorded for this filter window."
                  />
                </div>
              ) : (
                <div className="mt-4 space-y-3.5">
                  {topProducts.map((item) => {
                    const rawPct = Math.round((item.downloads / maxProductDownloads) * 100);
                    const pct = Number.isFinite(rawPct) ? rawPct : 0;
                    return (
                      <div key={item.id}>
                        <div className="flex items-center justify-between gap-2 text-[12px]">
                          <span className="truncate font-semibold text-[#090909] dark:text-white">{item.name}</span>
                          <span className="font-mono-tabular shrink-0 text-[#737373] dark:text-[#808080]">
                            {item.downloads} dl
                            {item.revenue > 0 ? ` · ${formatPrice(item.revenue)}` : ''}
                          </span>
                        </div>
                        <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F5F5F5] dark:bg-[#262626]">
                          <div
                            className="h-full rounded-full bg-[#090909] dark:bg-white"
                            style={{ width: `${Math.max(4, pct)}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>

            {/* Category Breakdown */}
            <section className="rounded-[24px] border border-[#E5E5E5] bg-white p-5 dark:border-[#242424] dark:bg-[#141414]">
              <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">Breakdown by Product Type</h2>
              <div className="mt-4 space-y-3.5">
                {categoryPerformance.map((row) => {
                  const rawPct =
                    row.downloads > 0
                      ? Math.round((row.downloads / maxCategoryDownloads) * 100)
                      : 0;
                  const pct = Number.isFinite(rawPct) ? rawPct : 0;
                  return (
                    <div key={row.type}>
                      <div className="flex items-center justify-between gap-2 text-[12px]">
                        <span className="font-semibold capitalize text-[#090909] dark:text-white">
                          {row.type}{' '}
                          <span className="font-mono-tabular font-normal text-[#737373] dark:text-[#808080]">
                            ({row.listings} listings)
                          </span>
                        </span>
                        <span className="font-mono-tabular text-[#737373] dark:text-[#808080]">
                          {row.downloads} dl
                          {row.revenue > 0 ? ` · ${formatPrice(row.revenue)}` : ''}
                        </span>
                      </div>
                      <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-[#F5F5F5] dark:bg-[#262626]">
                        <div
                          className={`h-full rounded-full ${CATEGORY_BAR_COLORS[row.type]}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </>
      )}
    </div>
  );
};
