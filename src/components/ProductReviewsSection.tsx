import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronRight, Edit3, Star, Trash2 } from 'lucide-react';
import { supabase } from '../../supabase/config/index.ts';
import { useStore } from '../context/StoreContext';
import { toFiniteNumber } from '../utils/catalog';
import { playSound } from '../utils/soundEffects';
import { ModalDialog } from './StorePrimitives';

export interface PublicProductReview {
  id: string;
  product_id: string;
  user_id: string | null;
  user_name: string;
  rating: number;
  title: string;
  body: string;
  status: 'published' | 'hidden' | 'flagged';
  created_at: string;
  updated_at: string;
}

export interface ProductReviewSummaryData {
  average: number | null;
  count: number;
  counts: Record<1 | 2 | 3 | 4 | 5, number>;
}

interface ProductReviewsSectionProps {
  productId: string;
  productName: string;
  returnPath: string;
  onSummaryChange?: (stats: { average: number | null; count: number }) => void;
}

const EMPTY_SUMMARY: ProductReviewSummaryData = {
  average: null,
  count: 0,
  counts: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
};

const MAX_BODY_LENGTH = 2000;
const MAX_TITLE_LENGTH = 120;
const STAR_LEVELS = [5, 4, 3, 2, 1] as const;

function getInitials(name: string): string {
  const clean = name.trim();
  if (!clean) return 'M';
  const parts = clean.split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function formatReviewDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  const diffMs = Date.now() - date.getTime();
  const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 30) return `${diffDays}d ago`;
  return date.toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: date.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  });
}

function parseSummaryPayload(raw: unknown): ProductReviewSummaryData {
  if (!raw || typeof raw !== 'object') return EMPTY_SUMMARY;
  const obj = raw as Record<string, unknown>;
  const count = Math.max(0, Math.round(toFiniteNumber(obj.count, 0)));
  const avgRaw = toFiniteNumber(obj.average, 0);
  const rawCounts = (obj.counts ?? {}) as Record<string, unknown>;
  return {
    average: count > 0 && avgRaw > 0 ? avgRaw : null,
    count,
    counts: {
      5: Math.max(0, Math.round(toFiniteNumber(rawCounts['5'], 0))),
      4: Math.max(0, Math.round(toFiniteNumber(rawCounts['4'], 0))),
      3: Math.max(0, Math.round(toFiniteNumber(rawCounts['3'], 0))),
      2: Math.max(0, Math.round(toFiniteNumber(rawCounts['2'], 0))),
      1: Math.max(0, Math.round(toFiniteNumber(rawCounts['1'], 0))),
    },
  };
}

const StarRow: React.FC<{ value: number; sizeClass?: string }> = ({
  value,
  sizeClass = 'h-3.5 w-3.5',
}) => (
  <span className="inline-flex items-center gap-0.5" aria-label={`${value} out of 5 stars`}>
    {[1, 2, 3, 4, 5].map((star) => (
      <Star
        key={star}
        className={`${sizeClass} ${
          star <= Math.round(value)
            ? 'fill-[#FF9F0A] text-[#FF9F0A]'
            : 'fill-black/[0.08] text-transparent dark:fill-white/[0.14]'
        }`}
      />
    ))}
  </span>
);

export const ProductReviewsSection: React.FC<ProductReviewsSectionProps> = ({
  productId,
  productName,
  returnPath,
  onSummaryChange,
}) => {
  const { currentUser, requestAuthRedirect, showToast, reloadCatalog } = useStore();

  const [summary, setSummary] = useState<ProductReviewSummaryData>(EMPTY_SUMMARY);
  const [latestReviews, setLatestReviews] = useState<PublicProductReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [myReview, setMyReview] = useState<PublicProductReview | null>(null);

  const [composerOpen, setComposerOpen] = useState(false);
  const [ratingInput, setRatingInput] = useState(5);
  const [titleInput, setTitleInput] = useState('');
  const [bodyInput, setBodyInput] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [allOpen, setAllOpen] = useState(false);
  const [allReviews, setAllReviews] = useState<PublicProductReview[]>([]);
  const [allLoading, setAllLoading] = useState(false);
  const [starFilter, setStarFilter] = useState<number>(0);

  const loadReviews = useCallback(async () => {
    if (!productId) return;
    setLoading(true);
    const [sumRes, listRes] = await Promise.all([
      supabase.rpc('get_product_review_summary', { p_product_id: productId }),
      supabase.rpc('get_product_public_reviews', {
        p_product_id: productId,
        p_limit: 3,
        p_offset: 0,
      }),
    ]);

    const nextSummary = !sumRes.error ? parseSummaryPayload(sumRes.data) : EMPTY_SUMMARY;
    setSummary(nextSummary);
    onSummaryChange?.({ average: nextSummary.average, count: nextSummary.count });

    if (!listRes.error && Array.isArray(listRes.data)) {
      setLatestReviews(listRes.data as PublicProductReview[]);
    } else {
      setLatestReviews([]);
    }

    if (currentUser?.id) {
      const ownRes = await supabase
        .from('product_reviews')
        .select('id, product_id, user_id, user_name, rating, title, body, status, created_at, updated_at')
        .eq('product_id', productId)
        .eq('user_id', currentUser.id)
        .maybeSingle();

      if (!ownRes.error && ownRes.data) {
        setMyReview(ownRes.data as PublicProductReview);
      } else {
        setMyReview(null);
      }
    } else {
      setMyReview(null);
    }

    setLoading(false);
  }, [productId, currentUser?.id, onSummaryChange]);

  const loadAllReviews = useCallback(async () => {
    if (!productId) return;
    setAllLoading(true);
    const { data, error } = await supabase.rpc('get_product_public_reviews', {
      p_product_id: productId,
      p_limit: 50,
      p_offset: 0,
    });
    if (!error && Array.isArray(data)) {
      setAllReviews(data as PublicProductReview[]);
    } else {
      setAllReviews([]);
    }
    setAllLoading(false);
  }, [productId]);

  useEffect(() => {
    loadReviews();
  }, [loadReviews]);

  useEffect(() => {
    if (allOpen) {
      loadAllReviews();
    }
  }, [allOpen, loadAllReviews]);

  const openComposer = (reviewToEdit?: PublicProductReview | null) => {
    if (!currentUser) {
      showToast('Sign in to leave a review.');
      requestAuthRedirect({
        returnPath,
        actionType: 'review',
        productId,
      });
      return;
    }
    const existing = reviewToEdit ?? myReview;
    setFormError('');
    setRatingInput(existing ? existing.rating : 5);
    setTitleInput(existing ? existing.title : '');
    setBodyInput(existing ? existing.body : '');
    setComposerOpen(true);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser) return;

    const cleanTitle = titleInput.trim();
    const cleanBody = bodyInput.trim();
    if (ratingInput < 1 || ratingInput > 5) {
      setFormError('Select a rating from 1 to 5 stars.');
      return;
    }
    if (!cleanBody) {
      setFormError('Write a brief review before submitting.');
      return;
    }
    if (cleanBody.length > MAX_BODY_LENGTH) {
      setFormError(`Review must be ${MAX_BODY_LENGTH} characters or fewer.`);
      return;
    }

    const displayName =
      currentUser.fullName?.trim() || currentUser.email?.split('@')[0] || 'Member';

    setSubmitting(true);
    setFormError('');

    if (myReview) {
      const { error } = await supabase
        .from('product_reviews')
        .update({
          user_name: displayName.slice(0, 80),
          rating: ratingInput,
          title: cleanTitle.slice(0, MAX_TITLE_LENGTH),
          body: cleanBody,
        })
        .eq('id', myReview.id)
        .eq('user_id', currentUser.id);

      setSubmitting(false);
      if (error) {
        setFormError(error.message || 'Could not update your review.');
        return;
      }
      setComposerOpen(false);
      playSound('success');
      showToast('Review updated.');
    } else {
      const { error } = await supabase.from('product_reviews').insert({
        product_id: productId,
        user_id: currentUser.id,
        user_name: displayName.slice(0, 80),
        user_email: currentUser.email ?? '',
        rating: ratingInput,
        title: cleanTitle.slice(0, MAX_TITLE_LENGTH),
        body: cleanBody,
        status: 'published',
      });

      setSubmitting(false);
      if (error) {
        playSound('error');
        setFormError(
          error.code === '23505'
            ? 'You already reviewed this item. Reload to edit your review.'
            : error.message || 'Could not submit your review.'
        );
        return;
      }
      setComposerOpen(false);
      playSound('success');
      showToast('Review posted.');
    }

    await loadReviews();
    if (allOpen) await loadAllReviews();
    reloadCatalog();
  };

  const handleDeleteReview = async (reviewId: string) => {
    if (!currentUser) return;
    setDeleting(true);
    const { error } = await supabase
      .from('product_reviews')
      .delete()
      .eq('id', reviewId)
      .eq('user_id', currentUser.id);

    setDeleting(false);
    setConfirmDeleteId(null);

    if (error) {
      showToast('Could not delete review.');
      return;
    }

    showToast('Review deleted.');
    await loadReviews();
    if (allOpen) await loadAllReviews();
    reloadCatalog();
  };

  const filteredAllReviews = useMemo(() => {
    if (starFilter === 0) return allReviews;
    return allReviews.filter((r) => r.rating === starFilter);
  }, [allReviews, starFilter]);

  const renderReviewCard = (review: PublicProductReview) => {
    const isOwner = Boolean(currentUser?.id && review.user_id === currentUser.id);
    const isPendingDelete = confirmDeleteId === review.id;
    const isModerated = review.status !== 'published';

    return (
      <article
        key={review.id}
        className="rounded-[18px] bg-white p-4 shadow-[0_1px_2px_rgba(0,0,0,0.04)] dark:bg-[#2C2C2E]"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#0071E3]/12 text-[12px] font-bold text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#0A84FF]">
              {getInitials(review.user_name)}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {review.user_name || 'Member'}
                </p>
                {isOwner && (
                  <span className="shrink-0 text-[11px] font-semibold text-[#0071E3] dark:text-[#0A84FF]">
                    You
                  </span>
                )}
                {isOwner && isModerated && (
                  <span className="shrink-0 rounded-full bg-[#FF9F0A]/15 px-2 py-0.5 text-[10.5px] font-semibold capitalize text-[#B26B00] dark:text-[#FFB340]">
                    {review.status}
                  </span>
                )}
              </div>
              <div className="mt-0.5 flex items-center gap-2">
                <StarRow value={review.rating} sizeClass="h-3 w-3" />
                <span className="font-mono-tabular text-[11.5px] text-[#8E8E93]">
                  {formatReviewDate(review.created_at)}
                </span>
              </div>
            </div>
          </div>

          {isOwner && !isPendingDelete && (
            <div className="flex shrink-0 items-center gap-1">
              <button
                type="button"
                onClick={() => openComposer(review)}
                aria-label="Edit your review"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E6E73] transition-colors hover:bg-black/[0.06] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.1] dark:hover:text-white"
              >
                <Edit3 className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setConfirmDeleteId(review.id)}
                aria-label="Delete your review"
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#6E6E73] transition-colors hover:bg-[#DC2626]/10 hover:text-[#DC2626] dark:text-[#A1A1A6] dark:hover:bg-[#FF453A]/15 dark:hover:text-[#FF453A]"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        </div>

        {review.title && (
          <h3 className="mt-2.5 text-[14px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
            {review.title}
          </h3>
        )}
        <p className="mt-1 whitespace-pre-line text-[13.5px] leading-relaxed text-[#515154] dark:text-[#D1D1D6]">
          {review.body}
        </p>

        {isPendingDelete && (
          <div className="mt-3 flex items-center justify-between gap-2 border-t border-black/[0.06] pt-3 dark:border-white/[0.08]">
            <span className="text-[12.5px] font-medium text-[#6E6E73] dark:text-[#A1A1A6]">
              Delete this review?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDeleteId(null)}
                className="h-[30px] rounded-full bg-[#F2F2F7] px-3 text-[12px] font-semibold text-[#1D1D1F] dark:bg-[#3A3A3C] dark:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => handleDeleteReview(review.id)}
                className="h-[30px] rounded-full bg-[#DC2626] px-3 text-[12px] font-semibold text-white hover:bg-[#B91C1C]"
              >
                {deleting ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        )}
      </article>
    );
  };

  return (
    <section
      aria-label="Ratings and Reviews"
      className="rounded-[22px] bg-[#F5F5F7] p-5 dark:bg-[#1C1C1E] sm:p-6"
    >
      {/* Header */}
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[20px]">
          Reviews
        </h2>
        {summary.count > 3 && (
          <button
            type="button"
            onClick={() => {
              setStarFilter(0);
              setAllOpen(true);
            }}
            className="inline-flex shrink-0 items-center gap-0.5 text-[13.5px] font-semibold text-[#0071E3] transition-opacity hover:opacity-75 dark:text-[#0A84FF]"
          >
            <span>See All</span>
            <ChevronRight className="h-4 w-4" strokeWidth={2.4} />
          </button>
        )}
      </div>

      {/* Rating Summary + Distribution Bars */}
      <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-center sm:gap-8">
        <div className="flex shrink-0 items-baseline gap-3 sm:flex-col sm:items-center sm:gap-1">
          <span className="font-mono-tabular text-[40px] font-bold leading-none tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            {summary.average !== null ? summary.average.toFixed(1) : '—'}
          </span>
          <div className="flex flex-col sm:items-center">
            <StarRow value={summary.average ?? 0} sizeClass="h-3.5 w-3.5" />
            <span className="mt-1 font-mono-tabular text-[12px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              {summary.count} {summary.count === 1 ? 'Review' : 'Reviews'}
            </span>
          </div>
        </div>

        <div className="flex-1 space-y-1.5">
          {STAR_LEVELS.map((star) => {
            const count = summary.counts[star] ?? 0;
            const pct = summary.count > 0 ? Math.round((count / summary.count) * 100) : 0;
            return (
              <div key={star} className="flex items-center gap-2.5">
                <span className="font-mono-tabular w-3 text-right text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                  {star}
                </span>
                <div className="h-2 flex-1 overflow-hidden rounded-full bg-black/[0.07] dark:bg-white/[0.1]">
                  <div
                    className="h-full rounded-full bg-[#FF9F0A] transition-all duration-300"
                    style={{ width: `${pct}%` }}
                  />
                </div>
                <span className="font-mono-tabular w-7 text-right text-[11px] text-[#8E8E93]">
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Write / Edit Review Action */}
      <div className="mt-5 flex flex-wrap items-center gap-2.5">
        <button
          type="button"
          onClick={() => openComposer()}
          className="inline-flex h-[40px] items-center gap-2 rounded-full bg-[#0071E3] px-5 text-[13.5px] font-semibold text-white shadow-sm transition-all hover:bg-[#0077ED] active:scale-[0.97] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
        >
          <Edit3 className="h-4 w-4" strokeWidth={2.2} />
          <span>{myReview ? 'Edit Your Review' : 'Write a Review'}</span>
        </button>
        {summary.count > 0 && summary.count <= 3 && (
          <span className="text-[12.5px] text-[#8E8E93]">
            Showing latest {latestReviews.length}
          </span>
        )}
      </div>

      {/* Latest 3 Reviews */}
      <div className="mt-5 space-y-3">
        {loading ? (
          [1, 2].map((idx) => (
            <div
              key={idx}
              className="h-[104px] animate-pulse rounded-[18px] bg-white/70 dark:bg-[#2C2C2E]/70"
            />
          ))
        ) : latestReviews.length === 0 ? (
          <div className="rounded-[18px] bg-white px-5 py-7 text-center dark:bg-[#2C2C2E]">
            <p className="text-[14.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
              No reviews yet
            </p>
            <p className="mt-1 text-[13px] text-[#6E6E73] dark:text-[#98989D]">
              Share your experience with {productName}.
            </p>
          </div>
        ) : (
          latestReviews.map(renderReviewCard)
        )}
      </div>

      {/* Write / Edit Review Modal */}
      {composerOpen && (
        <ModalDialog
          title={myReview ? 'Edit Your Review' : 'Write a Review'}
          subtitle={productName}
          ariaLabel={myReview ? 'Edit review' : 'Write a review'}
          onClose={() => setComposerOpen(false)}
        >
          <form onSubmit={handleSubmitReview} className="space-y-4">
            <div>
              <p className="text-[12.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                Your Rating
              </p>
              <div className="mt-2 flex items-center gap-1.5" role="radiogroup" aria-label="Star rating">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    role="radio"
                    aria-checked={ratingInput === star}
                    aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
                    onClick={() => setRatingInput(star)}
                    className="flex h-11 w-11 items-center justify-center rounded-full transition-transform hover:scale-110 active:scale-95"
                  >
                    <Star
                      className={`h-7 w-7 ${
                        star <= ratingInput
                          ? 'fill-[#FF9F0A] text-[#FF9F0A]'
                          : 'fill-black/[0.08] text-transparent dark:fill-white/[0.14]'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label
                htmlFor="review-title-input"
                className="block text-[12.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]"
              >
                Title (optional)
              </label>
              <input
                id="review-title-input"
                type="text"
                maxLength={MAX_TITLE_LENGTH}
                value={titleInput}
                onChange={(e) => setTitleInput(e.target.value)}
                placeholder="Summarize your thoughts"
                className="mt-1.5 w-full rounded-[14px] border border-black/[0.1] bg-[#F5F5F7] px-3.5 py-2.5 text-[14px] text-[#1D1D1F] focus:outline-2 focus:outline-[#0071E3] dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:focus:outline-[#0A84FF]"
              />
            </div>

            <div>
              <div className="flex items-baseline justify-between gap-2">
                <label
                  htmlFor="review-body-input"
                  className="text-[12.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]"
                >
                  Review
                </label>
                <span className="font-mono-tabular text-[11px] text-[#8E8E93]">
                  {bodyInput.length}/{MAX_BODY_LENGTH}
                </span>
              </div>
              <textarea
                id="review-body-input"
                required
                rows={4}
                maxLength={MAX_BODY_LENGTH}
                value={bodyInput}
                onChange={(e) => setBodyInput(e.target.value)}
                placeholder="What did you like or dislike?"
                className="mt-1.5 w-full rounded-[14px] border border-black/[0.1] bg-[#F5F5F7] p-3.5 text-[14px] text-[#1D1D1F] focus:outline-2 focus:outline-[#0071E3] dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:focus:outline-[#0A84FF]"
              />
            </div>

            {formError && (
              <p role="alert" className="text-[13px] font-medium text-[#DC2626] dark:text-[#FF453A]">
                {formError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                disabled={submitting}
                onClick={() => setComposerOpen(false)}
                className="h-[40px] rounded-full bg-[#F2F2F7] px-4 text-[13.5px] font-medium text-[#1D1D1F] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="h-[40px] rounded-full bg-[#0071E3] px-5 text-[13.5px] font-semibold text-white hover:bg-[#0077ED] disabled:opacity-60 dark:bg-[#0A84FF]"
              >
                {submitting ? 'Saving...' : myReview ? 'Update Review' : 'Post Review'}
              </button>
            </div>
          </form>
        </ModalDialog>
      )}

      {/* All Reviews Modal */}
      {allOpen && (
        <ModalDialog
          title={`Reviews (${summary.count})`}
          subtitle={productName}
          ariaLabel="All reviews"
          onClose={() => setAllOpen(false)}
        >
          <div className="-mx-1 mb-4 flex flex-nowrap gap-2 overflow-x-auto px-1 pb-1 no-scrollbar">
            <button
              type="button"
              onClick={() => setStarFilter(0)}
              className={`h-[32px] shrink-0 rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                starFilter === 0
                  ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                  : 'bg-[#F2F2F7] text-[#3A3A3C] dark:bg-[#2C2C2E] dark:text-[#E5E5EA]'
              }`}
            >
              All ({summary.count})
            </button>
            {STAR_LEVELS.map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setStarFilter(star)}
                className={`h-[32px] shrink-0 rounded-full px-3.5 text-[12.5px] font-semibold transition-colors ${
                  starFilter === star
                    ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                    : 'bg-[#F2F2F7] text-[#3A3A3C] dark:bg-[#2C2C2E] dark:text-[#E5E5EA]'
                }`}
              >
                {star}★ ({summary.counts[star] ?? 0})
              </button>
            ))}
          </div>

          <div className="space-y-3">
            {allLoading ? (
              [1, 2, 3].map((idx) => (
                <div
                  key={idx}
                  className="h-[100px] animate-pulse rounded-[18px] bg-[#F5F5F7] dark:bg-[#2C2C2E]/70"
                />
              ))
            ) : filteredAllReviews.length === 0 ? (
              <p className="py-8 text-center text-[13.5px] text-[#6E6E73] dark:text-[#98989D]">
                No reviews match this rating filter.
              </p>
            ) : (
              filteredAllReviews.map(renderReviewCard)
            )}
          </div>
        </ModalDialog>
      )}
    </section>
  );
};
