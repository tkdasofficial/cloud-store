import React, { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  Bookmark,
  BookOpen,
  Box,
  Check,
  ChevronRight,
  Flag,
  MoreHorizontal,
  Share2,
  Shield,
  Star,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  formatPrice,
  getProductActionState,
  normalizeSupportedPlatforms,
  toFiniteNumber,
} from '../utils/catalog';
import { GlobalHeader } from '../components/GlobalHeader';
import { AppPreviewCarousel, PreviewLightbox } from '../components/AppPreviewCarousel';
import { getProductStudioPalette, ProductArtwork } from '../components/ProductArtwork';
import { ProductCard } from '../components/ProductCard';
import { ModalDialog, SectionHeader } from '../components/StorePrimitives';
import { supabase, SUPABASE_LINK_CONFIG } from '../../supabase/config/index.ts';

const PlatformGlyph: React.FC<{ platform: 'Android' | 'Windows' | 'macOS' }> = ({ platform }) => {
  if (platform === 'Android') {
    return (
      <svg viewBox="0 0 24 24" className="h-[16px] w-[16px] shrink-0" fill="currentColor" aria-hidden="true">
        <path d="M17.523 15.341a1.003 1.003 0 0 1-1.004-1.004c0-.554.45-1.003 1.004-1.003.555 0 1.004.45 1.004 1.003 0 .555-.45 1.004-1.004 1.004m-11.046 0a1.003 1.003 0 0 1-1.004-1.004c0-.554.45-1.003 1.004-1.003.555 0 1.004.45 1.004 1.003 0 .555-.45 1.004-1.004 1.004m11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152l-2.022 3.503C15.63 8.262 13.88 7.88 12 7.88s-3.63.382-5.137 1.069L4.841 5.446a.416.416 0 0 0-.568-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.186.343 14.658 0 18.761h24c-.344-4.103-2.688-7.575-6.118-9.44" />
      </svg>
    );
  }
  if (platform === 'Windows') {
    return (
      <svg viewBox="0 0 24 24" className="h-[14px] w-[14px] shrink-0" fill="currentColor" aria-hidden="true">
        <path d="M3 3h8.4v8.4H3V3zm9.6 0H21v8.4h-8.4V3zM3 12.6h8.4V21H3v-8.4zm9.6 0H21V21h-8.4v-8.4z" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="h-[15px] w-[15px] shrink-0" fill="currentColor" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M13 3.5c.73-.83 1.94-1.46 2.94-1.5.13 1.17-.34 2.35-1.04 3.19-.69.85-1.83 1.51-2.95 1.42-.15-1.15.41-2.35 1.05-3.11z" />
    </svg>
  );
};

interface ProductDetailsPageProps {
  productId: string;
}

interface ReviewStats {
  average: number | null;
  count: number;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({ productId }) => {
  const {
    getProductById,
    publishedProducts,
    goBack,
    navigate,
    downloads,
    purchases,
    activeDownloads,
    triggerDownload,
    wishlistIds,
    toggleWishlist,
    currentUser,
    setSearchState,
    showToast,
    setFullscreenViewer,
    storeConfig,
    requestAuthRedirect,
  } = useStore();

  const product = getProductById(productId);
  const [aboutPageOpen, setAboutPageOpen] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [checkoutNoticeOpen, setCheckoutNoticeOpen] = useState(false);
  const [readingPreviewOpen, setReadingPreviewOpen] = useState(false);
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);
  const [mediaPreviewUrls, setMediaPreviewUrls] = useState<string[]>([]);
  const [asset3dMode, setAsset3dMode] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [reviewStats, setReviewStats] = useState<ReviewStats>({ average: null, count: 0 });

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const primaryCtaRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setAboutPageOpen(false);
    setMoreOpen(false);
    setViewerIndex(null);
  }, [productId, product?.id]);

  useEffect(() => {
    let active = true;
    if (!product?.id) {
      setMediaPreviewUrls([]);
      return;
    }

    supabase
      .from('product_media')
      .select('id, media_type, sort_order, created_at')
      .eq('product_id', product.id)
      .in('media_type', ['screenshot', 'preview'])
      .order('sort_order', { ascending: true })
      .order('created_at', { ascending: true })
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !Array.isArray(data) || data.length === 0) {
          setMediaPreviewUrls([]);
          return;
        }
        const urls = data
          .filter((row) => typeof row.id === 'string' && row.id.trim().length > 0)
          .map((row) => `${SUPABASE_LINK_CONFIG.url}/functions/v1/drive-media?id=${row.id}`);
        setMediaPreviewUrls(urls);
      });

    return () => {
      active = false;
    };
  }, [product?.id]);

  useEffect(() => {
    setFullscreenViewer(Boolean(viewerIndex !== null || asset3dMode || aboutPageOpen));
    return () => setFullscreenViewer(false);
  }, [viewerIndex, asset3dMode, aboutPageOpen, setFullscreenViewer]);

  useEffect(() => {
    if (!moreOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (moreMenuRef.current && !moreMenuRef.current.contains(event.target as Node)) {
        setMoreOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [moreOpen]);

  useEffect(() => {
    let active = true;
    if (!product?.id) {
      setReviewStats({ average: null, count: 0 });
      return;
    }

    supabase
      .from('product_reviews')
      .select('rating')
      .eq('product_id', product.id)
      .eq('status', 'published')
      .then(({ data, error }) => {
        if (!active) return;
        if (error || !Array.isArray(data) || data.length === 0) {
          setReviewStats({ average: null, count: 0 });
          return;
        }
        const validRatings = data
          .map((row) => toFiniteNumber(row.rating, Number.NaN))
          .filter((val) => Number.isFinite(val) && val > 0);
        if (validRatings.length === 0) {
          setReviewStats({ average: null, count: 0 });
          return;
        }
        const sum = validRatings.reduce((acc, val) => acc + val, 0);
        setReviewStats({
          average: sum / validRatings.length,
          count: validRatings.length,
        });
      });

    return () => {
      active = false;
    };
  }, [product?.id]);

  useEffect(() => {
    if (aboutPageOpen) {
      setShowStickyBar(false);
      return;
    }
    const el = primaryCtaRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const obs = new IntersectionObserver(
      ([entry]) => {
        setShowStickyBar(!entry.isIntersecting);
      },
      { threshold: 0.1 }
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [product?.id, aboutPageOpen]);

  useEffect(() => {
    if (!asset3dMode || !canvasRef.current) return;
    const canvas = canvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    let angle = 0;
    let dragging = false;
    let lastX = 0;

    const vertices: [number, number, number][] = [
      [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1],
      [-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1],
      [0, 1.55, 0], [0, -1.55, 0],
    ];
    const edges: [number, number][] = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7],
      [2, 8], [3, 8], [6, 8], [7, 8],
      [0, 9], [1, 9], [4, 9], [5, 9],
    ];

    const onDown = (e: PointerEvent) => {
      dragging = true;
      lastX = e.clientX;
    };
    const onMove = (e: PointerEvent) => {
      if (!dragging) return;
      angle += (e.clientX - lastX) * 0.01;
      lastX = e.clientX;
    };
    const onUp = () => {
      dragging = false;
    };

    canvas.addEventListener('pointerdown', onDown);
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);

    const draw = () => {
      const w = canvas.width;
      const h = canvas.height;
      ctx.fillStyle = '#0B0B0D';
      ctx.fillRect(0, 0, w, h);

      if (!dragging) angle += 0.008;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const tilt = 0.35;
      const cosT = Math.cos(tilt);
      const sinT = Math.sin(tilt);

      const projected = vertices.map(([x, y, z]) => {
        const rx = x * cos - z * sin;
        const rz = x * sin + z * cos;
        const ry = y * cosT - rz * sinT;
        const fz = y * sinT + rz * cosT + 4.5;
        const scale = 220 / fz;
        return [w / 2 + rx * scale, h / 2 - ry * scale];
      });

      ctx.strokeStyle = '#0A84FF';
      ctx.lineWidth = 1.8;
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
        ctx.stroke();
      });

      ctx.fillStyle = '#FFFFFF';
      projected.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 3, 0, Math.PI * 2);
        ctx.fill();
      });

      animId = window.requestAnimationFrame(draw);
    };

    draw();

    return () => {
      window.cancelAnimationFrame(animId);
      canvas.removeEventListener('pointerdown', onDown);
      window.removeEventListener('pointermove', onMove);
      window.removeEventListener('pointerup', onUp);
    };
  }, [asset3dMode]);

  const actualDownloadCount = useMemo(() => {
    if (!product) return 0;
    return downloads.filter((d) => d.productId === product.id && d.status === 'ready').length;
  }, [downloads, product]);

  const relatedProducts = useMemo(() => {
    if (!product) return [];
    const bySameDeveloper = publishedProducts.filter(
      (p) => p.id !== product.id && p.developerOrAuthor === product.developerOrAuthor
    );
    const bySameCategory = publishedProducts.filter(
      (p) =>
        p.id !== product.id &&
        p.category === product.category &&
        p.developerOrAuthor !== product.developerOrAuthor
    );
    return [...bySameDeveloper, ...bySameCategory].slice(0, 6);
  }, [product, publishedProducts]);

  const tagList = useMemo(() => {
    if (!product) return [];
    const merged = [...(product.tags ?? []), ...(product.keywords ?? [])]
      .map((item) => item.trim())
      .filter(Boolean);
    return Array.from(new Set(merged));
  }, [product]);

  const previewImages = useMemo(() => {
    if (!product) return [];
    const combined = [...(product.screenshots ?? []), ...mediaPreviewUrls]
      .map((url) => url.trim())
      .filter(Boolean);
    return Array.from(new Set(combined));
  }, [product, mediaPreviewUrls]);

  if (!product) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-20 text-center">
        <div className="rounded-[24px] bg-[#F5F5F7] p-12 dark:bg-[#1C1C1E]">
          <h1 className="font-display text-[24px] font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Item Not Found
          </h1>
          <p className="mt-2 text-[14.5px] text-[#6E6E73] dark:text-[#98989D]">
            This listing may have been unpublished or removed.
          </p>
          <button
            type="button"
            onClick={() => navigate('/apps')}
            className="mt-6 inline-flex h-[42px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[14px] font-semibold text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF]"
          >
            Browse Apps
          </button>
        </div>
      </main>
    );
  }

  const studioPalette = getProductStudioPalette(product.name);
  const progress = activeDownloads[product.id];
  const actionState = getProductActionState(
    product,
    downloads,
    purchases,
    progress !== undefined
  );
  const isDownloading = actionState === 'DOWNLOADING';
  const isPaidLocked = actionState === 'PURCHASE';
  const isUnavailable = actionState === 'UNAVAILABLE';
  const inWishlist = wishlistIds.includes(product.id);

  // STRICT rule: primary free-item button shows strictly "GET" only (no format text).
  const primaryButtonText = isUnavailable
    ? 'UNAVAILABLE'
    : isPaidLocked
    ? formatPrice(product.priceCents)
    : 'GET';

  const handleShare = async () => {
    const shareUrl = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({
          title: product.name,
          text: product.shortDescription,
          url: shareUrl,
        });
        return;
      } catch {
        // Fallback to clipboard
      }
    }
    try {
      await navigator.clipboard.writeText(shareUrl);
      showToast('Link copied.');
    } catch {
      showToast('Share URL ready in browser address bar.');
    }
  };

  const handlePrimaryAction = () => {
    if (actionState === 'PURCHASE') {
      if (!currentUser) {
        showToast('Sign in with your email to purchase products.');
        requestAuthRedirect({
          returnPath: `/product/${product.slug || product.id}`,
          actionType: 'purchase',
          productId: product.id,
        });
        return;
      }
      setCheckoutNoticeOpen(true);
      return;
    }
    triggerDownload(product);
  };

  const handleSearchTerm = (term: string) => {
    setSearchState({
      query: term,
      filters: {
        category: 'all',
        sortBy: 'relevance',
        pricing: 'all',
        format: 'all',
      },
      scrollY: 0,
    });
    navigate('/search/results');
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim() || !product) return;
    const { error } = await supabase.from('product_reports').insert({
      product_id: product.id,
      product_name: product.name,
      reporter_id: currentUser?.id ?? null,
      reporter_email: currentUser?.email ?? 'guest',
      reason: 'Listing report',
      details: reportText.trim(),
      status: 'open',
    });
    if (error) {
      showToast('Could not submit report right now.');
      return;
    }
    setReportOpen(false);
    setReportText('');
    showToast('Report submitted.');
  };

  const aboutHeading =
    product.category === 'games'
      ? 'About this Game'
      : product.category === 'books'
      ? 'About this Book'
      : product.category === 'assets'
      ? 'About this Asset'
      : 'About this App';

  const supportedPlatforms = normalizeSupportedPlatforms(product.platforms);
  const platformsSummary = supportedPlatforms.length > 0 ? supportedPlatforms.join(', ') : '—';
  const latestReleaseDate = product.versionHistory?.[0]?.releaseDate;
  const hasMoreFromDeveloper = relatedProducts.some(
    (p) => p.developerOrAuthor === product.developerOrAuthor
  );

  const informationRows = [
    { label: 'Provider', value: product.developerOrAuthor },
    { label: 'Category', value: product.subCategory || '—' },
    { label: 'Version', value: product.version ? `v${product.version}` : '—', tabular: true },
    ...(latestReleaseDate ? [{ label: 'Updated', value: latestReleaseDate, tabular: true }] : []),
    { label: 'Size', value: product.downloadSize || '—', tabular: true },
    { label: 'Compatibility', value: platformsSummary },
    ...(product.formats.length > 0
      ? [{ label: 'Formats', value: product.formats.join(' / '), tabular: true }]
      : []),
    ...(product.languages && product.languages.length > 0
      ? [{ label: 'Languages', value: product.languages.join(', ') }]
      : []),
    ...(typeof product.pageCount === 'number' &&
    Number.isFinite(product.pageCount) &&
    product.pageCount > 0
      ? [{ label: 'Length', value: `${product.pageCount} pages`, tabular: true }]
      : []),
    ...(product.polygonCount
      ? [{ label: 'Geometry', value: product.polygonCount, tabular: true }]
      : []),
    { label: 'License', value: product.licenseType || storeConfig.defaultLicenseType },
  ];

  const renderPrimaryButton = (size: 'hero' | 'dock') => (
    <button
      type="button"
      disabled={isDownloading || isUnavailable}
      onClick={handlePrimaryAction}
      aria-label={
        isUnavailable
          ? `${product.name} unavailable`
          : isPaidLocked
          ? `Purchase ${product.name} for ${formatPrice(product.priceCents)}`
          : `Get ${product.name}`
      }
      className={`font-mono-tabular relative inline-flex items-center justify-center overflow-hidden rounded-full font-bold tracking-[0.025em] transition-all duration-150 active:scale-[0.95] whitespace-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF] ${
        size === 'hero'
          ? 'h-[36px] min-w-[96px] px-7 text-[14px] sm:h-[38px] sm:min-w-[116px]'
          : 'h-[34px] min-w-[80px] px-5 text-[13px]'
      } ${
        isUnavailable
          ? 'bg-black/[0.06] text-[#8E8E93] dark:bg-white/[0.1] dark:text-[#636366]'
          : 'bg-[#0071E3] text-white shadow-[0_6px_16px_-4px_rgba(0,113,227,0.45)] hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:shadow-[0_6px_18px_-4px_rgba(10,132,255,0.5)] dark:hover:bg-[#2D95FF]'
      }`}
    >
      <span className="relative z-10 leading-none">{primaryButtonText}</span>
      {isDownloading && (
        <span
          aria-hidden="true"
          className="absolute bottom-0 left-0 top-0 bg-white/30 transition-all duration-150"
          style={{
            width: `${
              typeof progress === 'number' && Number.isFinite(progress) ? Math.max(15, progress) : 28
            }%`,
          }}
        />
      )}
    </button>
  );

  // Full Details View (iOS Settings grouped card aesthetic)
  if (aboutPageOpen) {
    return (
      <div className="min-h-screen bg-[#F5F5F7] pb-20 text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
        <GlobalHeader
          title={aboutHeading}
          backAriaLabel={`Back to ${product.name}`}
          onBack={() => {
            setAboutPageOpen(false);
            window.scrollTo({ top: 0 });
          }}
          maxWidthClassName="max-w-4xl"
        />

        <main className="mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-6">
          <section className="rounded-[22px] bg-white p-6 shadow-xs dark:bg-[#1C1C1E]">
            <h1 className="font-display text-[20px] font-bold tracking-[-0.02em]">Overview</h1>
            {product.shortDescription && (
              <p className="mt-2.5 text-[15px] font-medium leading-relaxed text-[#1D1D1F] dark:text-[#F5F5F7]">
                {product.shortDescription}
              </p>
            )}
            {product.about && product.about !== product.shortDescription && (
              <p className="mt-2.5 whitespace-pre-line text-[14.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
                {product.about}
              </p>
            )}
          </section>

          {product.whatsNew && (
            <section className="rounded-[22px] bg-white p-6 shadow-xs dark:bg-[#1C1C1E]">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-[19px] font-bold tracking-[-0.02em]">
                  What&apos;s New
                </h2>
                <span className="font-mono-tabular text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Version {product.version}
                </span>
              </div>
              <p className="mt-2.5 whitespace-pre-line text-[14.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
                {product.whatsNew}
              </p>
            </section>
          )}

          <section className="rounded-[22px] bg-white px-6 py-5 shadow-xs dark:bg-[#1C1C1E]">
            <h2 className="font-display text-[19px] font-bold tracking-[-0.02em] pb-2">
              Information
            </h2>
            <dl className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {informationRows.map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-4 py-3 text-[14px]"
                >
                  <dt className="shrink-0 text-[#6E6E73] dark:text-[#98989D]">{row.label}</dt>
                  <dd
                    className={`text-right font-medium text-[#1D1D1F] dark:text-[#F5F5F7] ${
                      row.tabular ? 'font-mono-tabular' : ''
                    }`}
                  >
                    {row.value}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          {((product.permissions && product.permissions.length > 0) ||
            product.requirements.length > 0) && (
            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
              {product.permissions && product.permissions.length > 0 && (
                <section className="rounded-[22px] bg-white p-6 shadow-xs dark:bg-[#1C1C1E]">
                  <div className="flex items-center gap-2">
                    <Shield className="h-4.5 w-4.5 text-[#0071E3] dark:text-[#0A84FF]" strokeWidth={2.2} />
                    <h2 className="font-display text-[17px] font-bold">Permissions</h2>
                  </div>
                  <ul className="mt-3 space-y-2 text-[14px] text-[#515154] dark:text-[#A1A1A6]">
                    {product.permissions.map((perm) => (
                      <li key={perm} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3] dark:text-[#0A84FF]" />
                        <span>{perm}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}

              {product.requirements.length > 0 && (
                <section className="rounded-[22px] bg-white p-6 shadow-xs dark:bg-[#1C1C1E]">
                  <h2 className="font-display text-[17px] font-bold">Compatibility</h2>
                  <ul className="mt-3 space-y-2 text-[14px] text-[#515154] dark:text-[#A1A1A6]">
                    {product.requirements.map((req) => (
                      <li key={req} className="flex items-start gap-2.5">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#0071E3] dark:text-[#0A84FF]" />
                        <span>{req}</span>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}

          {product.versionHistory.length > 0 && (
            <section className="rounded-[22px] bg-white px-6 py-5 shadow-xs dark:bg-[#1C1C1E]">
              <h2 className="font-display text-[19px] font-bold pb-2">Version History</h2>
              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {product.versionHistory.map((ver) => (
                  <div key={ver.version} className="py-3.5">
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-mono-tabular text-[14.5px] font-semibold">
                        Version {ver.version}
                      </span>
                      <span className="font-mono-tabular text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                        {ver.releaseDate} · {ver.fileSize}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[14px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
                      {ver.releaseNotes}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}
        </main>
      </div>
    );
  }

  return (
    <div className="relative min-h-screen overflow-x-clip bg-white pb-28 text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      {/* Atmospheric App Store Ambient Backdrop Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[360px] opacity-65 dark:opacity-50"
        style={{
          background: `radial-gradient(ellipse 75% 60% at 50% -10%, ${studioPalette.ambient}, transparent 72%)`,
        }}
      />

      {/* Unified Global Header (no centered title on item details page) */}
      <GlobalHeader
        onBack={() => goBack()}
        backAriaLabel="Go back"
        maxWidthClassName="max-w-[1040px]"
        rightSlot={
          <div ref={moreMenuRef} className="relative flex items-center gap-0.5">
            <button
              type="button"
              onClick={() => {
                const res = toggleWishlist(product.id);
                if (res.requiresAuth) {
                  requestAuthRedirect({
                    returnPath: `/product/${product.slug || product.id}`,
                    actionType: 'wishlist',
                    productId: product.id,
                  });
                }
              }}
              aria-label={inWishlist ? 'Remove from Wishlist' : 'Save to Wishlist'}
              className={`flex h-9 w-9 items-center justify-center rounded-full transition-colors ${
                inWishlist
                  ? 'bg-[#0071E3]/15 text-[#0071E3] dark:bg-[#0A84FF]/25 dark:text-[#0A84FF]'
                  : 'text-[#0071E3] hover:bg-black/[0.05] dark:text-[#0A84FF] dark:hover:bg-white/[0.1]'
              }`}
            >
              <Bookmark className="h-[18px] w-[18px]" fill={inWishlist ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={`Share ${product.name}`}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#0071E3] transition-colors hover:bg-black/[0.05] dark:text-[#0A84FF] dark:hover:bg-white/[0.1]"
            >
              <Share2 className="h-[18px] w-[18px]" />
            </button>

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label="More options"
              aria-expanded={moreOpen}
              className="flex h-9 w-9 items-center justify-center rounded-full text-[#0071E3] transition-colors hover:bg-black/[0.05] dark:text-[#0A84FF] dark:hover:bg-white/[0.1]"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>

            <AnimatePresence>
              {moreOpen && (
                <motion.div
                  initial={{ opacity: 0, y: -6, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -6, scale: 0.96 }}
                  transition={{ duration: 0.14 }}
                  role="menu"
                  className="store-card-shadow absolute right-0 top-11 z-50 w-52 overflow-hidden rounded-[16px] bg-white/95 p-1.5 backdrop-blur-xl dark:bg-[#1C1C1E]/95"
                >
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      setAboutPageOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-medium text-[#1D1D1F] hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                  >
                    <ChevronRight className="h-4 w-4 text-[#8E8E93]" />
                    <span>{aboutHeading}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      const res = toggleWishlist(product.id);
                      if (res.requiresAuth) {
                        requestAuthRedirect({
                          returnPath: `/product/${product.slug || product.id}`,
                          actionType: 'wishlist',
                          productId: product.id,
                        });
                      }
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-medium text-[#1D1D1F] hover:bg-black/[0.05] dark:text-[#F5F5F7] dark:hover:bg-white/[0.08]"
                  >
                    <Bookmark className="h-4 w-4 text-[#8E8E93]" />
                    <span>{inWishlist ? 'Remove from Wishlist' : 'Save to Wishlist'}</span>
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setMoreOpen(false);
                      setReportOpen(true);
                    }}
                    className="flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-left text-[13.5px] font-medium text-[#515154] hover:bg-black/[0.05] dark:text-[#A1A1A6] dark:hover:bg-white/[0.08]"
                  >
                    <Flag className="h-4 w-4" />
                    <span>Report Listing</span>
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        }
      />

      <main className="relative z-10 mx-auto max-w-[1040px] px-4 pt-7 sm:px-6 sm:pt-10 lg:px-8">
        {/* Iconic Apple App Store Hero Header */}
        <section className="flex items-start gap-5 sm:gap-7">
          <div
            className={`store-icon-shadow shrink-0 overflow-hidden ${
              product.category === 'books'
                ? 'w-[96px] rounded-[14px] sm:w-[116px] sm:rounded-[16px]'
                : 'h-[104px] w-[104px] rounded-[24px] sm:h-[128px] sm:w-[128px] sm:rounded-[29px]'
            }`}
          >
            <ProductArtwork
              product={product}
              aspect={product.category === 'books' ? 'portrait' : 'square'}
              compact={product.category !== 'books'}
              className="h-full w-full"
            />
          </div>

          <div className="flex min-w-0 flex-1 flex-col justify-between self-stretch py-0.5">
            <div>
              <h1 className="font-display text-[23px] font-bold leading-[1.12] tracking-[-0.03em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[30px] lg:text-[34px] text-balance">
                {product.name}
              </h1>
              <button
                type="button"
                onClick={() => handleSearchTerm(product.developerOrAuthor)}
                className="mt-1 inline-block text-left text-[15px] font-medium text-[#0071E3] transition-opacity hover:opacity-75 dark:text-[#0A84FF] sm:text-[16px]"
              >
                {product.developerOrAuthor}
              </button>
              {product.shortDescription && (
                <p className="mt-1.5 hidden max-w-[54ch] text-[14.5px] leading-snug text-[#6E6E73] dark:text-[#98989D] line-clamp-2 sm:block">
                  {product.shortDescription}
                </p>
              )}
            </div>

            <div
              ref={primaryCtaRef}
              className="mt-4 flex flex-wrap items-center gap-2.5 sm:mt-5"
            >
              {renderPrimaryButton('hero')}

              {product.category === 'books' &&
                product.readingPreview &&
                product.readingPreview.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setReadingPreviewOpen(true)}
                    className="inline-flex h-[36px] items-center gap-1.5 rounded-full bg-[#F2F2F7] px-4 text-[13px] font-semibold text-[#0071E3] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-[#0A84FF] sm:h-[38px]"
                  >
                    <BookOpen className="h-4 w-4" />
                    <span>Preview</span>
                  </button>
                )}

              {product.category === 'assets' && (
                <button
                  type="button"
                  onClick={() => setAsset3dMode(true)}
                  className="inline-flex h-[36px] items-center gap-1.5 rounded-full bg-[#F2F2F7] px-4 text-[13px] font-semibold text-[#0071E3] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-[#0A84FF] sm:h-[38px]"
                >
                  <Box className="h-4 w-4" />
                  <span>3D View</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Signature App Store Metadata Ribbon */}
        <section
          aria-label="Item specifications"
          className="mt-8 border-y border-black/[0.08] py-4 dark:border-white/[0.1]"
        >
          <div className="flex flex-nowrap items-center divide-x divide-black/[0.08] overflow-x-auto no-scrollbar dark:divide-white/[0.1] sm:grid sm:grid-cols-5">
            <div className="flex min-w-[104px] shrink-0 flex-col items-center px-4 text-center sm:min-w-0">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#8E8E93]">
                {reviewStats.count > 0
                  ? `${reviewStats.count} ${reviewStats.count === 1 ? 'Rating' : 'Ratings'}`
                  : 'Ratings'}
              </span>
              <span className="font-mono-tabular mt-1 inline-flex items-center gap-1 text-[18px] font-bold text-[#6E6E73] dark:text-[#98989D]">
                {reviewStats.average !== null && Number.isFinite(reviewStats.average)
                  ? reviewStats.average.toFixed(1)
                  : '—'}
                <Star
                  className={`h-3.5 w-3.5 ${
                    reviewStats.average !== null && Number.isFinite(reviewStats.average)
                      ? 'fill-[#FF9F0A] text-[#FF9F0A]'
                      : 'fill-current opacity-40'
                  }`}
                />
              </span>
            </div>

            <div className="flex min-w-[104px] shrink-0 flex-col items-center px-4 text-center sm:min-w-0">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#8E8E93]">
                Size
              </span>
              <span className="font-mono-tabular mt-1 text-[18px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {product.downloadSize || '—'}
              </span>
            </div>

            <div className="flex min-w-[104px] shrink-0 flex-col items-center px-4 text-center sm:min-w-0">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#8E8E93]">
                Version
              </span>
              <span className="font-mono-tabular mt-1 text-[18px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {product.version ? `${product.version}` : '—'}
              </span>
            </div>

            <div className="flex min-w-[116px] shrink-0 flex-col items-center px-4 text-center sm:min-w-0">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#8E8E93]">
                Platforms
              </span>
              {supportedPlatforms.length > 0 ? (
                <div
                  aria-label={platformsSummary}
                  className="mt-1.5 flex h-[24px] items-center gap-2 text-[#1D1D1F] dark:text-[#F5F5F7]"
                >
                  {supportedPlatforms.map((platform) => (
                    <span key={platform} title={platform} aria-label={platform}>
                      <PlatformGlyph platform={platform} />
                    </span>
                  ))}
                </div>
              ) : (
                <span className="mt-1 text-[18px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">—</span>
              )}
            </div>

            <div className="flex min-w-[116px] shrink-0 flex-col items-center px-4 text-center sm:min-w-0">
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.07em] text-[#8E8E93]">
                Downloads
              </span>
              <span className="font-mono-tabular mt-1 text-[18px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {actualDownloadCount}
              </span>
            </div>
          </div>
        </section>

        {/* App Preview Images Horizontal Scrolling Gallery */}
        {previewImages.length > 0 && (
          <AppPreviewCarousel
            productName={product.name}
            images={previewImages}
            onOpenViewer={(idx) => setViewerIndex(idx)}
          />
        )}

        {/* What's New Elevated Card */}
        {product.whatsNew && (
          <section className="pt-8">
            <div className="rounded-[22px] bg-[#F5F5F7] p-6 dark:bg-[#1C1C1E]">
              <div className="flex items-baseline justify-between gap-3">
                <h2 className="font-display text-[20px] font-bold tracking-[-0.02em]">
                  What&apos;s New
                </h2>
                <span className="font-mono-tabular text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Version {product.version}
                  {latestReleaseDate ? ` · ${latestReleaseDate}` : ''}
                </span>
              </div>
              <p className="mt-2.5 max-w-[68ch] whitespace-pre-line text-[14.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
                {product.whatsNew}
              </p>
            </div>
          </section>
        )}

        {/* Editorial About Card */}
        <section className="pt-8">
          <div className="rounded-[22px] bg-[#F5F5F7] p-6 dark:bg-[#1C1C1E]">
            <div className="flex items-center justify-between gap-4">
              <h2 className="font-display text-[20px] font-bold tracking-[-0.02em]">
                {aboutHeading}
              </h2>
              <button
                type="button"
                onClick={() => setAboutPageOpen(true)}
                className="inline-flex items-center gap-0.5 text-[14px] font-medium text-[#0071E3] transition-opacity hover:opacity-75 dark:text-[#0A84FF]"
              >
                <span>More</span>
                <ChevronRight className="h-4 w-4" strokeWidth={2.25} />
              </button>
            </div>

            {product.shortDescription && (
              <p className="mt-3 max-w-[68ch] text-[15px] font-medium leading-relaxed text-[#1D1D1F] dark:text-[#F5F5F7] sm:hidden">
                {product.shortDescription}
              </p>
            )}
            {product.about && product.about !== product.shortDescription ? (
              <p className="mt-3 max-w-[68ch] whitespace-pre-line text-[14.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
                {product.about}
              </p>
            ) : (
              product.shortDescription && (
                <p className="mt-3 hidden max-w-[68ch] text-[14.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6] sm:block">
                  {product.shortDescription}
                </p>
              )
            )}

            {tagList.length > 0 && (
              <div className="mt-5 flex flex-wrap gap-2">
                {tagList.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleSearchTerm(tag)}
                    className="rounded-full bg-white px-3.5 py-1.5 text-[12.5px] font-medium text-[#515154] shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors hover:text-[#0071E3] dark:bg-[#2C2C2E] dark:text-[#D1D1D6] dark:hover:text-[#0A84FF]"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        </section>

        {/* Key Features Bento Grid */}
        {product.features.length > 0 && (
          <section className="pt-8">
            <SectionHeader title="Highlights" />
            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {product.features.map((feat) => (
                <div
                  key={feat}
                  className="flex items-start gap-3 rounded-[16px] bg-[#F5F5F7] px-4 py-3.5 dark:bg-[#1C1C1E]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#0071E3]/15 text-[#0071E3] dark:bg-[#0A84FF]/25 dark:text-[#0A84FF]">
                    <Check className="h-3 w-3" strokeWidth={2.75} />
                  </span>
                  <span className="text-[14px] leading-snug text-[#1D1D1F] dark:text-[#E5E5EA]">
                    {feat}
                  </span>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* iOS App Store Information Table */}
        <section className="pt-9">
          <SectionHeader title="Information" />
          <dl className="mt-4 grid grid-cols-1 gap-x-12 sm:grid-cols-2">
            {informationRows.map((row) => (
              <div
                key={row.label}
                className="flex items-baseline justify-between gap-4 border-b border-black/[0.07] py-3.5 text-[14px] dark:border-white/[0.09]"
              >
                <dt className="shrink-0 text-[#6E6E73] dark:text-[#98989D]">{row.label}</dt>
                <dd
                  className={`text-right font-medium text-[#1D1D1F] dark:text-[#F5F5F7] ${
                    row.tabular ? 'font-mono-tabular' : ''
                  }`}
                >
                  {row.value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* You Might Also Like */}
        {relatedProducts.length > 0 && (
          <section className="pt-10">
            <SectionHeader
              title={
                hasMoreFromDeveloper
                  ? `More by ${product.developerOrAuthor}`
                  : 'You Might Also Like'
              }
              actionLabel="See All"
              onAction={() => handleSearchTerm(product.developerOrAuthor)}
            />
            <div className="mt-3 grid grid-cols-1 gap-x-8 md:grid-cols-2">
              {relatedProducts.map((rel, idx) => (
                <ProductCard
                  key={rel.id}
                  product={rel}
                  variant="app-row"
                  showDivider={idx < relatedProducts.length - 1}
                />
              ))}
            </div>
          </section>
        )}

        {/* Quiet Policy Footer */}
        <footer className="mt-10 border-t border-black/[0.07] pt-6 dark:border-white/[0.09]">
          <div className="flex flex-wrap items-center justify-between gap-4 text-[12.5px] text-[#6E6E73] dark:text-[#8E8E93]">
            <span>{product.licenseType || storeConfig.defaultLicenseType}</span>
            <div className="flex flex-wrap items-center gap-x-5 gap-y-1">
              {[
                { label: 'Terms', path: '/terms-service' },
                { label: 'Privacy', path: '/privacy-policy' },
                { label: 'Support', path: '/support' },
                { label: 'FAQ', path: '/faq' },
              ].map((item) => (
                <button
                  key={item.path}
                  type="button"
                  onClick={() => navigate(item.path)}
                  className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </footer>
      </main>

      {/* Frosted Glass Sticky Action Dock (strictly "GET" button text) */}
      <AnimatePresence>
        {showStickyBar && (
          <motion.div
            initial={{ y: 72, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 72, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="store-glass fixed bottom-0 left-0 right-0 z-40 border-t border-black/[0.08] dark:border-white/[0.1] pb-safe"
          >
            <div className="mx-auto flex h-[66px] max-w-[1040px] items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
              <div className="flex min-w-0 items-center gap-3">
                <div className="store-icon-shadow h-10 w-10 shrink-0 overflow-hidden rounded-[10px]">
                  <ProductArtwork product={product} aspect="square" compact className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-[14.5px] font-semibold leading-tight text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {product.name}
                  </p>
                  <p className="font-mono-tabular truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                    {product.subCategory} · {product.downloadSize}
                  </p>
                </div>
              </div>

              {renderPrimaryButton('dock')}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Fullscreen Horizontal Swipeable Preview Viewer */}
      {viewerIndex !== null && previewImages.length > 0 && (
        <PreviewLightbox
          productName={product.name}
          images={previewImages}
          initialIndex={viewerIndex}
          onClose={() => setViewerIndex(null)}
        />
      )}

      {/* Fullscreen 3D Wireframe Viewer (Assets) */}
      {asset3dMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="3D Asset Wireframe Inspector"
          className="fixed inset-0 z-50 flex flex-col bg-[#0B0B0D] text-white"
        >
          <div className="flex items-center justify-between p-4">
            <div>
              <p className="font-display text-sm font-semibold">{product.name}</p>
              <p className="font-mono-tabular text-xs text-[#98989D]">
                Drag horizontally to orbit · {product.polygonCount ?? 'Quad Mesh'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAsset3dMode(false)}
              aria-label="Close 3D viewer"
              className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center p-4">
            <canvas
              ref={canvasRef}
              width={720}
              height={480}
              className="max-h-full max-w-full cursor-grab rounded-[20px]"
            />
          </div>
        </div>
      )}

      {/* Reading Preview Modal */}
      {readingPreviewOpen && (
        <ModalDialog
          title={product.name}
          subtitle={product.developerOrAuthor}
          ariaLabel="Book reading preview"
          closeLabel="Close reading preview"
          onClose={() => setReadingPreviewOpen(false)}
        >
          <div className="space-y-4">
            {product.readingPreview?.map((para, idx) => (
              <p
                key={idx}
                className="text-[14.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]"
              >
                {para}
              </p>
            ))}
          </div>
        </ModalDialog>
      )}

      {/* Checkout Notice Modal */}
      {checkoutNoticeOpen && (
        <ModalDialog
          title="Checkout Configuration Required"
          ariaLabel="Purchase verification required"
          closeLabel="Close checkout dialog"
          onClose={() => setCheckoutNoticeOpen(false)}
        >
          <div className="rounded-[16px] bg-[#F5F5F7] p-4 dark:bg-[#2C2C2E]">
            <div className="flex items-center justify-between text-[14.5px]">
              <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {product.name}
              </span>
              <span className="font-mono-tabular font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                {formatPrice(product.priceCents)}
              </span>
            </div>
            <p className="mt-1 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
              v{product.version} · {product.downloadSize}
            </p>
          </div>
          <p className="mt-4 text-[13.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
            Paid product access requires server-verified purchase completion before the package
            download unlocks for your account.
          </p>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setCheckoutNoticeOpen(false)}
              className="inline-flex h-[40px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[13.5px] font-semibold text-white hover:bg-[#0077ED] dark:bg-[#0A84FF]"
            >
              Understood
            </button>
          </div>
        </ModalDialog>
      )}

      {/* Report Modal */}
      {reportOpen && (
        <ModalDialog
          title={`Report ${product.name}`}
          subtitle="Describe any broken package, licensing issue, or policy concern."
          ariaLabel="Report listing"
          onClose={() => setReportOpen(false)}
        >
          <form onSubmit={handleSubmitReport}>
            <label htmlFor="report-reason" className="sr-only">
              Report details
            </label>
            <textarea
              id="report-reason"
              required
              rows={4}
              value={reportText}
              onChange={(e) => setReportText(e.target.value)}
              placeholder="Provide details..."
              className="w-full rounded-[14px] border border-black/[0.1] bg-[#F5F5F7] p-3.5 text-[14px] text-[#1D1D1F] focus:outline-2 focus:outline-[#0071E3] dark:border-white/[0.12] dark:bg-[#2C2C2E] dark:text-[#F5F5F7] dark:focus:outline-[#0A84FF]"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="h-[38px] rounded-full bg-[#F2F2F7] px-4 text-[13px] font-medium text-[#1D1D1F] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="h-[38px] rounded-full bg-[#0071E3] px-5 text-[13px] font-semibold text-white hover:bg-[#0077ED] dark:bg-[#0A84FF]"
              >
                Submit Report
              </button>
            </div>
          </form>
        </ModalDialog>
      )}
    </div>
  );
};
