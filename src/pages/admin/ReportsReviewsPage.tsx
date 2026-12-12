import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Flag, Star, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { ProductReportItem, ProductReviewItem } from '../../types/store';
import {
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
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
    <div className="space-y-5">
      <AdminPageHeader
        title="Reports & Reviews"
        subtitle="Review listing reports submitted by users and moderate customer feedback."
      />

      <AdminStatStrip
        columns={4}
        items={[
          { label: 'Total Reports', value: reports.length },
          { label: 'Open / Reviewing', value: openCount },
          { label: 'Total Reviews', value: reviews.length },
          { label: 'Hidden / Flagged', value: flaggedReviews },
        ]}
      />

      {error && <AdminErrorBanner message={error} onRetry={loadModeration} />}

      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setTab('reports')}
          className={`min-h-[38px] rounded-full px-4 text-[12px] font-semibold transition-colors ${
            tab === 'reports'
              ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
              : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E]'
          }`}
        >
          User Reports ({reports.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('reviews')}
          className={`min-h-[38px] rounded-full px-4 text-[12px] font-semibold transition-colors ${
            tab === 'reviews'
              ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
              : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E]'
          }`}
        >
          Product Reviews ({reviews.length})
        </button>
      </div>

      <AdminFilterBar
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
            className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white"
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
            className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white"
          >
            <option value="all">All Reviews</option>
            <option value="published">Published</option>
            <option value="flagged">Flagged</option>
            <option value="hidden">Hidden</option>
          </select>
        )}
      </AdminFilterBar>

      {loading ? (
        <AdminLoadingState label="Loading moderation queue..." />
      ) : tab === 'reports' ? (
        filteredReports.length === 0 ? (
          <AdminEmptyState
            title="No reports found"
            description="User-submitted listing reports will appear here for review and resolution."
          />
        ) : (
          <div className="space-y-2.5">
            {filteredReports.map((r) => (
              <article
                key={r.id}
                className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                    <Flag className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-[14px] font-bold text-[#090909] dark:text-white">{r.productName}</h2>
                      <AdminStatusBadge
                        label={r.status}
                        emphasis={r.status === 'open' ? 'solid' : 'subtle'}
                      />
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-[12px] text-[#525252] dark:text-[#B3B3B3]">
                      {r.details}
                    </p>
                    <p className="font-mono-tabular mt-1 text-[11px] text-[#737373] dark:text-[#808080]">
                      By {r.reporter_email} · {formatShortDateTime(r.created_at)}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openReport(r)}
                  className="min-h-[38px] shrink-0 rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                >
                  Review
                </button>
              </article>
            ))}
          </div>
        )
      ) : filteredReviews.length === 0 ? (
        <AdminEmptyState
          title="No reviews submitted"
          description="Customer product reviews will appear here for moderation."
        />
      ) : (
        <div className="space-y-2.5">
          {filteredReviews.map((rv) => (
            <article
              key={rv.id}
              className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                  <Star className="h-4 w-4 fill-current" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="truncate text-[14px] font-bold text-[#090909] dark:text-white">{rv.productName}</h2>
                    <span className="font-mono-tabular rounded-full bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
                      {rv.rating}/5 ★
                    </span>
                    <AdminStatusBadge
                      label={rv.status}
                      emphasis={rv.status === 'flagged' ? 'solid' : 'subtle'}
                    />
                  </div>
                  <p className="mt-0.5 line-clamp-2 text-[12px] text-[#525252] dark:text-[#B3B3B3]">
                    {rv.title ? `${rv.title} — ` : ''}
                    {rv.body}
                  </p>
                  <p className="font-mono-tabular mt-1 text-[11px] text-[#737373] dark:text-[#808080]">
                    {rv.user_name} ({rv.user_email}) · {formatShortDateTime(rv.created_at)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:shrink-0">
                <button
                  type="button"
                  onClick={() => openReview(rv)}
                  className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                >
                  Moderate
                </button>
                <button
                  type="button"
                  aria-label="Delete review"
                  onClick={() => setDeleteReviewTarget(rv)}
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#090909] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Report Moderation Drawer */}
      <AdminDrawerModal
        open={Boolean(selectedReport)}
        title={selectedReport?.productName || 'Report'}
        subtitle={selectedReport ? `Reported by ${selectedReport.reporter_email}` : ''}
        onClose={() => setSelectedReport(null)}
      >
        {selectedReport && (
          <form onSubmit={handleSaveReport} className="space-y-4">
            <div className="rounded-[20px] bg-[#F5F5F5] p-4 text-[13px] leading-relaxed text-[#090909] dark:bg-[#1E1E1E] dark:text-white">
              {selectedReport.details}
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Resolution Status
              </label>
              <select
                value={reportStatusInput}
                onChange={(e) =>
                  setReportStatusInput(
                    e.target.value as 'open' | 'reviewing' | 'resolved' | 'dismissed'
                  )
                }
                className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
              >
                <option value="open">Open</option>
                <option value="reviewing">Reviewing</option>
                <option value="resolved">Resolved</option>
                <option value="dismissed">Dismissed</option>
              </select>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Admin Resolution Note
              </label>
              <textarea
                rows={3}
                value={reportNoteInput}
                onChange={(e) => setReportNoteInput(e.target.value)}
                placeholder="Document findings or action taken..."
                className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedReport(null)}
                className="min-h-[42px] rounded-full bg-[#F5F5F5] px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingModeration}
                className="min-h-[42px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
              >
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
        subtitle={selectedReview ? `${selectedReview.rating}/5 · ${selectedReview.user_email}` : ''}
        onClose={() => setSelectedReview(null)}
      >
        {selectedReview && (
          <form onSubmit={handleSaveReview} className="space-y-4">
            <div className="rounded-[20px] bg-[#F5F5F5] p-4 text-[13px] leading-relaxed text-[#090909] dark:bg-[#1E1E1E] dark:text-white">
              {selectedReview.title && <p className="font-bold">{selectedReview.title}</p>}
              <p className="mt-1">{selectedReview.body}</p>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Visibility Status
              </label>
              <select
                value={reviewStatusInput}
                onChange={(e) =>
                  setReviewStatusInput(e.target.value as 'published' | 'hidden' | 'flagged')
                }
                className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
              >
                <option value="published">Published</option>
                <option value="hidden">Hidden</option>
                <option value="flagged">Flagged</option>
              </select>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Moderation Note
              </label>
              <textarea
                rows={2}
                value={reviewNoteInput}
                onChange={(e) => setReviewNoteInput(e.target.value)}
                className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
              />
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setSelectedReview(null)}
                className="min-h-[42px] rounded-full bg-[#F5F5F5] px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingModeration}
                className="min-h-[42px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
              >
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
        busy={savingModeration}
        onCancel={() => setDeleteReviewTarget(null)}
        onConfirm={handleConfirmDeleteReview}
      />
    </div>
  );
};
