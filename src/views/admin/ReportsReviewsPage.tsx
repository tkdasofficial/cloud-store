import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Flag, Star, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { ProductReportItem, ProductReviewItem } from '../../types/store';
import { toFiniteNumber } from '../../utils/catalog';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  ADMIN_TEXTAREA_CLASS,
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminSegmentedTabs,
  AdminStatStrip,
  AdminStatusBadge,
  AdminStudioBadge,
  AdminSurface,
  formatShortDateTime,
} from './AdminShared';

export const ReportsReviewsPage: React.FC = () => {
  const { refreshAdminLogs, showToast } = useStore();

  const [tab, setTab] = useState<'reports' | 'reviews'>('reports');
  const [reports, setReports] = useState<ProductReportItem[]>([]);
  const [reviews, setReviews] = useState<ProductReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [reportStatusFilter, setReportStatusFilter] = useState<
    'all' | 'open' | 'reviewing' | 'resolved' | 'dismissed'
  >('all');
  const [reviewStatusFilter, setReviewStatusFilter] = useState<
    'all' | 'published' | 'hidden' | 'flagged'
  >('all');

  const [selectedReport, setSelectedReport] = useState<ProductReportItem | null>(null);
  const [reportStatusInput, setReportStatusInput] = useState<
    'open' | 'reviewing' | 'resolved' | 'dismissed'
  >('open');
  const [reportNoteInput, setReportNoteInput] = useState('');
  const [savingModeration, setSavingModeration] = useState(false);

  const [selectedReview, setSelectedReview] = useState<ProductReviewItem | null>(null);
  const [reviewStatusInput, setReviewStatusInput] = useState<'published' | 'hidden' | 'flagged'>(
    'published'
  );
  const [reviewNoteInput, setReviewNoteInput] = useState('');
  const [deleteReviewTarget, setDeleteReviewTarget] = useState<ProductReviewItem | null>(null);

  const loadModeration = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.listModerationData();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Could not load moderation queue.');
      return;
    }
    setReports(res.data.reports);
    setReviews(res.data.reviews);
  }, []);

  useEffect(() => {
    loadModeration();
  }, [loadModeration]);

  const filteredReports = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reports.filter((r) => {
      if (reportStatusFilter !== 'all' && r.status !== reportStatusFilter) return false;
      if (!q) return true;
      return (
        r.productName.toLowerCase().includes(q) ||
        r.reporter_email.toLowerCase().includes(q) ||
        r.details.toLowerCase().includes(q)
      );
    });
  }, [reportStatusFilter, reports, search]);

  const filteredReviews = useMemo(() => {
    const q = search.trim().toLowerCase();
    return reviews.filter((rv) => {
      if (reviewStatusFilter !== 'all' && rv.status !== reviewStatusFilter) return false;
      if (!q) return true;
      return (
        rv.productName.toLowerCase().includes(q) ||
        rv.user_email.toLowerCase().includes(q) ||
        rv.body.toLowerCase().includes(q) ||
        rv.title.toLowerCase().includes(q)
      );
    });
  }, [reviewStatusFilter, reviews, search]);

  const openReport = (r: ProductReportItem) => {
    setSelectedReport(r);
    setReportStatusInput(r.status);
    setReportNoteInput(r.resolution_note || '');
  };

  const handleSaveReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReport) return;
    setSavingModeration(true);
    const res = await adminApi.moderateReport(
      selectedReport.id,
      reportStatusInput,
      reportNoteInput
    );
    setSavingModeration(false);
    if (!res.ok) {
      showToast(res.error || 'Could not update report.');
      return;
    }
    setSelectedReport(null);
    showToast(`Report marked as ${reportStatusInput}.`);
    await Promise.all([loadModeration(), refreshAdminLogs()]);
  };

  const openReview = (rv: ProductReviewItem) => {
    setSelectedReview(rv);
    setReviewStatusInput(rv.status);
    setReviewNoteInput(rv.admin_note || '');
  };

  const handleSaveReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedReview) return;
    setSavingModeration(true);
    const res = await adminApi.moderateReview(
      selectedReview.id,
      reviewStatusInput,
      reviewNoteInput
    );
    setSavingModeration(false);
    if (!res.ok) {
      showToast(res.error || 'Could not update review.');
      return;
    }
    setSelectedReview(null);
    showToast(`Review set to ${reviewStatusInput}.`);
    await Promise.all([loadModeration(), refreshAdminLogs()]);
  };

  const handleConfirmDeleteReview = async () => {
    if (!deleteReviewTarget) return;
    setSavingModeration(true);
    const res = await adminApi.deleteReview(deleteReviewTarget.id);
    setSavingModeration(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to delete review.');
      return;
    }
    setDeleteReviewTarget(null);
    setSelectedReview(null);
    showToast('Deleted review.');
    await Promise.all([loadModeration(), refreshAdminLogs()]);
  };

  const openCount = reports.filter((r) => r.status === 'open' || r.status === 'reviewing').length;
  const flaggedReviews = reviews.filter((r) => r.status !== 'published').length;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Reports & Reviews"
        subtitle="Community listing reports and customer review moderation."
      />

      <AdminStatStrip
        columns={4}
        items={[
          { label: 'Total Reports', value: reports.length, accent: 'blue' },
          {
            label: 'Open / Reviewing',
            value: openCount,
            accent: openCount > 0 ? 'rose' : 'emerald',
          },
          { label: 'Total Reviews', value: reviews.length, accent: 'indigo' },
          {
            label: 'Hidden / Flagged',
            value: flaggedReviews,
            accent: flaggedReviews > 0 ? 'amber' : undefined,
          },
        ]}
      />

      {error && <AdminErrorBanner message={error} onRetry={loadModeration} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AdminSegmentedTabs
          layoutId="moderation-tab"
          value={tab}
          onChange={(id) => setTab(id as 'reports' | 'reviews')}
          items={[
            { id: 'reports', label: 'Reports', count: reports.length },
            { id: 'reviews', label: 'Reviews', count: reviews.length },
          ]}
        />

        <AdminFilterBar
          className="flex-1 sm:justify-end"
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search product, reporter, details..."
        >
          {tab === 'reports' ? (
            <select
              aria-label="Filter reports by status"
              value={reportStatusFilter}
              onChange={(e) =>
                setReportStatusFilter(
                  e.target.value as 'all' | 'open' | 'reviewing' | 'resolved' | 'dismissed'
                )
              }
              className={ADMIN_SELECT_CLASS}
            >
              <option value="all">All Reports</option>
              <option value="open">Open</option>
              <option value="reviewing">Reviewing</option>
              <option value="resolved">Resolved</option>
              <option value="dismissed">Dismissed</option>
            </select>
          ) : (
            <select
              aria-label="Filter reviews by status"
              value={reviewStatusFilter}
              onChange={(e) =>
                setReviewStatusFilter(e.target.value as 'all' | 'published' | 'hidden' | 'flagged')
              }
              className={ADMIN_SELECT_CLASS}
            >
              <option value="all">All Reviews</option>
              <option value="published">Published</option>
              <option value="flagged">Flagged</option>
              <option value="hidden">Hidden</option>
            </select>
          )}
        </AdminFilterBar>
      </div>

      {loading ? (
        <AdminLoadingState label="Loading moderation queue..." />
      ) : tab === 'reports' ? (
        filteredReports.length === 0 ? (
          <AdminEmptyState
            title="No reports found"
            description="User-submitted listing reports will appear here for review and resolution."
          />
        ) : (
          <AdminSurface>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {filteredReports.map((r) => (
                <article
                  key={r.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <AdminStudioBadge gradient="from-[#F43F5E] to-[#E11D48]" size="sm">
                      <Flag className="h-4 w-4" />
                    </AdminStudioBadge>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="truncate text-[14px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {r.productName}
                        </h2>
                        <AdminStatusBadge
                          label={r.status}
                          emphasis={r.status === 'open' ? 'solid' : 'subtle'}
                        />
                      </div>
                      <p className="mt-0.5 line-clamp-1 text-[12.5px] text-[#515154] dark:text-[#A1A1A6]">
                        {r.details}
                      </p>
                      <p className="font-mono-tabular mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                        By {r.reporter_email} · {formatShortDateTime(r.created_at)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openReport(r)}
                    className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-4`}
                  >
                    Review
                  </button>
                </article>
              ))}
            </div>
          </AdminSurface>
        )
      ) : filteredReviews.length === 0 ? (
        <AdminEmptyState
          title="No reviews submitted"
          description="Customer product reviews will appear here for moderation."
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {filteredReviews.map((rv) => (
              <article
                key={rv.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <AdminStudioBadge gradient="from-[#F59E0B] to-[#EA580C]" size="sm">
                    <Star className="h-4 w-4 fill-current" />
                  </AdminStudioBadge>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="truncate text-[14px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {rv.productName}
                      </h2>
                      <span className="font-mono-tabular text-[12px] font-semibold text-[#C25E00] dark:text-[#FFB340]">
                        {toFiniteNumber(rv.rating, 0)}/5
                      </span>
                      <AdminStatusBadge
                        label={rv.status}
                        emphasis={rv.status === 'flagged' ? 'solid' : 'subtle'}
                      />
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-[12.5px] text-[#515154] dark:text-[#A1A1A6]">
                      {rv.title ? `${rv.title} — ` : ''}
                      {rv.body}
                    </p>
                    <p className="font-mono-tabular mt-0.5 text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                      {rv.user_name} ({rv.user_email}) · {formatShortDateTime(rv.created_at)}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => openReview(rv)}
                    className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-4`}
                  >
                    Moderate
                  </button>
                  <button
                    type="button"
                    aria-label="Delete review"
                    title="Delete review"
                    onClick={() => setDeleteReviewTarget(rv)}
                    className={`${ADMIN_ICON_BTN} hover:bg-[#EF4444]/12 hover:text-[#DC2626] dark:hover:bg-[#EF4444]/20 dark:hover:text-[#FCA5A5]`}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </article>
            ))}
          </div>
        </AdminSurface>
      )}

      {/* Report Moderation Drawer */}
      <AdminDrawerModal
        open={Boolean(selectedReport)}
        title={selectedReport?.productName || 'Report'}
        subtitle={selectedReport ? `Reported by ${selectedReport.reporter_email}` : ''}
        onClose={() => setSelectedReport(null)}
        closeDisabled={savingModeration}
      >
        {selectedReport && (
          <form onSubmit={handleSaveReport} className="space-y-4">
            <div className="rounded-2xl bg-[#F5F5F7] p-4 text-[13.5px] leading-relaxed text-[#1D1D1F] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]">
              {selectedReport.details}
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                Resolution Status
              </label>
              <select
                value={reportStatusInput}
                onChange={(e) =>
                  setReportStatusInput(
                    e.target.value as 'open' | 'reviewing' | 'resolved' | 'dismissed'
                  )
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="open">Open</option>
                <option value="reviewing">Reviewing</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                Admin Resolution Note
              </label>
              <textarea
                rows={3}
                value={reportNoteInput}
                onChange={(e) => setReportNoteInput(e.target.value)}
                placeholder="Document findings or action taken..."
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingModeration}
                onClick={() => setSelectedReport(null)}
                className={ADMIN_BTN_SUBTLE}
              >
                Cancel
              </button>
              <button type="submit" disabled={savingModeration} className={ADMIN_BTN_PRIMARY}>
                {savingModeration ? 'Saving...' : 'Update Report'}
              </button>
            </div>
          </form>
        )}
      </AdminDrawerModal>

      {/* Review Moderation Drawer */}
      <AdminDrawerModal
        open={Boolean(selectedReview)}
        title={selectedReview?.productName || 'Review'}
        subtitle={
          selectedReview
            ? `${toFiniteNumber(selectedReview.rating, 0)}/5 · ${selectedReview.user_email}`
            : ''
        }
        onClose={() => setSelectedReview(null)}
        closeDisabled={savingModeration}
      >
        {selectedReview && (
          <form onSubmit={handleSaveReview} className="space-y-4">
            <div className="rounded-2xl bg-[#F5F5F7] p-4 text-[13.5px] leading-relaxed text-[#1D1D1F] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]">
              {selectedReview.title && <p className="font-bold">{selectedReview.title}</p>}
              <p className="mt-1">{selectedReview.body}</p>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                Visibility Status
              </label>
              <select
                value={reviewStatusInput}
                onChange={(e) =>
                  setReviewStatusInput(e.target.value as 'published' | 'hidden' | 'flagged')
                }
                className={ADMIN_INPUT_CLASS}
              >
                <option value="published">Published</option>
                <option value="hidden">Hidden</option>
                <option value="flagged">Flagged</option>
              </select>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                Moderation Note
              </label>
              <textarea
                rows={2}
                value={reviewNoteInput}
                onChange={(e) => setReviewNoteInput(e.target.value)}
                className={ADMIN_TEXTAREA_CLASS}
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={savingModeration}
                onClick={() => setSelectedReview(null)}
                className={ADMIN_BTN_SUBTLE}
              >
                Cancel
              </button>
              <button type="submit" disabled={savingModeration} className={ADMIN_BTN_PRIMARY}>
                {savingModeration ? 'Saving...' : 'Save Status'}
              </button>
            </div>
          </form>
        )}
      </AdminDrawerModal>

      <AdminConfirmDialog
        open={Boolean(deleteReviewTarget)}
        title="Delete customer review?"
        description="Permanently removes this review from the product page and moderation queue."
        confirmLabel="Delete Review"
        tone="danger"
        busy={savingModeration}
        onCancel={() => setDeleteReviewTarget(null)}
        onConfirm={handleConfirmDeleteReview}
      />
    </div>
  );
};
