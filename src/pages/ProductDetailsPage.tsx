import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Box,
  Check,
  ChevronRight,
  Flag,
  Maximize2,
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
import { DriveMediaImage } from '../components/DriveMediaImage';
import { ProductArtwork } from '../components/ProductArtwork';
import { ProductCard } from '../components/ProductCard';
import { ModalDialog, SectionHeader } from '../components/StorePrimitives';
import { getExtensionUpper } from '../utils/productFormats';
import { getAvailableCompilationTargets, isDirectInstallFormat } from '../utils/formatCompiler';
import { supabase } from '../../supabase/config/index.ts';

const PlatformGlyph: React.FC<{ platform: 'Android' | 'Windows' | 'macOS' }> = ({ platform }) => {
  if (platform === 'Android') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="h-[16px] w-[16px] shrink-0"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M17.523 15.341a1.003 1.003 0 0 1-1.004-1.004c0-.554.45-1.003 1.004-1.003.555 0 1.004.45 1.004 1.003 0 .555-.45 1.004-1.004 1.004m-11.046 0a1.003 1.003 0 0 1-1.004-1.004c0-.554.45-1.003 1.004-1.003.555 0 1.004.45 1.004 1.003 0 .555-.45 1.004-1.004 1.004m11.405-6.02 1.997-3.46a.416.416 0 0 0-.152-.567.416.416 0 0 0-.568.152l-2.022 3.503C15.63 8.262 13.88 7.88 12 7.88s-3.63.382-5.137 1.069L4.841 5.446a.416.416 0 0 0-.568-.152.416.416 0 0 0-.152.567l1.997 3.46C2.688 11.186.343 14.658 0 18.761h24c-.344-4.103-2.688-7.575-6.118-9.44" />
      </svg>
    );
  }

  if (platform === 'Windows') {
    return (
      <svg
        viewBox="0 0 24 24"
        className="h-[14px] w-[14px] shrink-0"
        fill="currentColor"
        aria-hidden="true"
      >
        <path d="M3 3h8.4v8.4H3V3zm9.6 0H21v8.4h-8.4V3zM3 12.6h8.4V21H3v-8.4zm9.6 0H21V21h-8.4v-8.4z" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 24 24"
      className="h-[15px] w-[15px] shrink-0"
      fill="currentColor"
      aria-hidden="true"
    >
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
  const [viewerImage, setViewerImage] = useState<string | null>(null);
  const [asset3dMode, setAsset3dMode] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);
  const [reviewStats, setReviewStats] = useState<ReviewStats>({ average: null, count: 0 });
  const [selectedTargetFormat, setSelectedTargetFormat] = useState<string>('');

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const primaryCtaRef = useRef<HTMLDivElement | null>(null);
  const moreMenuRef = useRef<HTMLDivElement | null>(null);

  const sourcePackageFormat = useMemo(() => {
    if (!product) return '';
    return getExtensionUpper(product.fileName || '') || product.formats[0]?.toUpperCase() || '';
  }, [product]);

  const compilationTargets = useMemo(() => {
    if (!product || !sourcePackageFormat) return [];
    return getAvailableCompilationTargets(sourcePackageFormat, product.category);
  }, [product, sourcePackageFormat]);

  useEffect(() => {
    setAboutPageOpen(false);
    setMoreOpen(false);
    if (product && sourcePackageFormat && !isDirectInstallFormat(sourcePackageFormat, product.category)) {
      const rec = getAvailableCompilationTargets(sourcePackageFormat, product.category).find(
        (t) => t.recommended
      );
      setSelectedTargetFormat(rec ? rec.targetFormat : '');
    } else {
      setSelectedTargetFormat('');
    }
  }, [productId, product?.id, product?.category, sourcePackageFormat]);

  useEffect(() => {
    setFullscreenViewer(Boolean(viewerImage || asset3dMode || aboutPageOpen));
    return () => setFullscreenViewer(false);
  }, [viewerImage, asset3dMode, aboutPageOpen, setFullscreenViewer]);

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

  // Interactive 3D wireframe inspector for Assets (strictly monochrome palette)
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
      [-1, -1, -1],
      [1, -1, -1],
      [1, 1, -1],
      [-1, 1, -1],
      [-1, -1, 1],
      [1, -1, 1],
      [1, 1, 1],
      [-1, 1, 1],
      [0, 1.55, 0],
      [0, -1.55, 0],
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
      ctx.fillStyle = '#090909';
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

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 1.6;
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
        ctx.stroke();
      });

      ctx.fillStyle = '#A3A3A3';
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
    return [...bySameDeveloper, ...bySameCategory].slice(0, 4);
  }, [product, publishedProducts]);

  const tagList = useMemo(() => {
    if (!product) return [];
    const merged = [...(product.tags ?? []), ...(product.keywords ?? [])]
      .map((item) => item.trim())
      .filter(Boolean);
    return Array.from(new Set(merged));
  }, [product]);

  if (!product) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <div className="rounded-[28px] border border-[#E5E5E5] bg-[#F5F5F5] p-8 dark:border-[#242424] dark:bg-[#141414]">
          <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
            Product Not Found
          </h1>
          <p className="mt-2 text-[14px] text-[#525252] dark:text-[#A3A3A3]">
            This listing may have been unpublished or removed.
          </p>
          <button
            type="button"
            onClick={() => navigate('/apps')}
            className="mt-6 min-h-[44px] rounded-full bg-[#090909] px-6 py-2.5 text-xs font-semibold text-white hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Browse Apps
          </button>
        </div>
      </main>
    );
  }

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
      showToast('Product link copied to clipboard.');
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
    triggerDownload(product, undefined, selectedTargetFormat || undefined);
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
      ? 'About this game'
      : product.category === 'books'
      ? 'About this book'
      : product.category === 'assets'
      ? 'About this asset'
      : 'About this app';

  const supportedPlatforms = normalizeSupportedPlatforms(product.platforms);
  const platformsSummary =
    supportedPlatforms.length > 0 ? supportedPlatforms.join('/') : '—';

  const latestReleaseDate = product.versionHistory?.[0]?.releaseDate;

  const hasMoreFromDeveloper = relatedProducts.some(
    (p) => p.developerOrAuthor === product.developerOrAuthor
  );

  // Dedicated "About this App" Page View (Version, Permissions, Compatibility, License, Privacy, Developer, Version History)
  if (aboutPageOpen) {
    return (
      <div className="min-h-screen bg-white pb-16 text-[#090909] dark:bg-[#090909] dark:text-white">
        <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
          <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4 sm:px-6">
            <button
              type="button"
              onClick={() => {
                setAboutPageOpen(false);
                window.scrollTo({ top: 0 });
              }}
              aria-label={`Back to ${product.name}`}
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1E1E1E]"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate font-display text-[15px] font-bold leading-tight">
                {aboutHeading}
              </p>
              <p className="truncate text-[12px] text-[#525252] dark:text-[#A3A3A3]">
                {product.name}
              </p>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-4xl space-y-6 px-4 pt-6 sm:px-6">
          {/* Description */}
          <section className="rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
            <h1 className="font-display text-[17px] font-bold tracking-[-0.015em]">
              Overview
            </h1>
            {product.shortDescription && (
              <p className="mt-2.5 text-[14px] font-medium leading-relaxed text-[#090909] dark:text-white">
                {product.shortDescription}
              </p>
            )}
            {product.about && product.about !== product.shortDescription && (
              <p className="mt-2 whitespace-pre-line text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                {product.about}
              </p>
            )}
          </section>

          {/* What's New */}
          {product.whatsNew && (
            <section className="rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
              <div className="flex items-center justify-between gap-3">
                <h2 className="font-display text-[17px] font-bold tracking-[-0.015em]">
                  What&apos;s new
                </h2>
                <span className="font-mono-tabular rounded-full bg-[#090909] px-3 py-1 text-[11px] font-semibold text-white dark:bg-white dark:text-[#090909]">
                  v{product.version}
                </span>
              </div>
              <p className="mt-2.5 whitespace-pre-line text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                {product.whatsNew}
              </p>
            </section>
          )}

          {/* Package & Release Details */}
          <section className="rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
            <h2 className="font-display text-[17px] font-bold tracking-[-0.015em]">
              App &amp; package info
            </h2>
            <dl className="mt-3 divide-y divide-[#E5E5E5] text-[13px] dark:divide-[#242424]">
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#525252] dark:text-[#A3A3A3]">Version</dt>
                <dd className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                  {product.version}
                </dd>
              </div>
              {latestReleaseDate && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Updated on</dt>
                  <dd className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                    {latestReleaseDate}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#525252] dark:text-[#A3A3A3]">Download size</dt>
                <dd className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                  {product.downloadSize || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#525252] dark:text-[#A3A3A3]">Downloads</dt>
                <dd className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                  {actualDownloadCount}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#525252] dark:text-[#A3A3A3]">Platforms</dt>
                <dd className="text-right font-semibold text-[#090909] dark:text-white">
                  {platformsSummary}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#525252] dark:text-[#A3A3A3]">Category</dt>
                <dd className="font-semibold text-[#090909] dark:text-white">
                  {product.subCategory}
                </dd>
              </div>
              {product.formats.length > 0 && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Formats</dt>
                  <dd className="font-mono-tabular text-right font-semibold text-[#090909] dark:text-white">
                    {product.formats.join(' / ')}
                  </dd>
                </div>
              )}
              {product.languages && product.languages.length > 0 && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Languages</dt>
                  <dd className="text-right font-semibold text-[#090909] dark:text-white">
                    {product.languages.join(', ')}
                  </dd>
                </div>
              )}
              {typeof product.pageCount === 'number' &&
                Number.isFinite(product.pageCount) &&
                product.pageCount > 0 && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Length</dt>
                  <dd className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                    {product.pageCount} pages
                  </dd>
                </div>
              )}
              {product.polygonCount && (
                <div className="flex items-center justify-between gap-4 py-3">
                  <dt className="text-[#525252] dark:text-[#A3A3A3]">Geometry</dt>
                  <dd className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                    {product.polygonCount}
                  </dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-4 py-3">
                <dt className="text-[#525252] dark:text-[#A3A3A3]">Offered by</dt>
                <dd className="text-right font-semibold text-[#090909] dark:text-white">
                  {product.developerOrAuthor}
                </dd>
              </div>
            </dl>
          </section>

          {/* Permissions & Compatibility */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            {product.permissions && product.permissions.length > 0 && (
              <section className="rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
                <div className="flex items-center gap-2">
                  <Shield className="h-4 w-4 text-[#090909] dark:text-white" />
                  <h2 className="font-display text-[16px] font-bold tracking-[-0.015em]">
                    App permissions
                  </h2>
                </div>
                <ul className="mt-3 space-y-2 text-[14px] text-[#525252] dark:text-[#B3B3B3]">
                  {product.permissions.map((perm) => (
                    <li key={perm} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#090909] dark:bg-white" />
                      <span>{perm}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {product.requirements.length > 0 && (
              <section className="rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
                <h2 className="font-display text-[16px] font-bold tracking-[-0.015em]">
                  Compatibility &amp; requirements
                </h2>
                <ul className="mt-3 space-y-2 text-[14px] text-[#525252] dark:text-[#B3B3B3]">
                  {product.requirements.map((req) => (
                    <li key={req} className="flex items-start gap-2.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#090909] dark:bg-white" />
                      <span>{req}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* License, Privacy & Publisher */}
          {(product.licenseInfo || product.privacyPolicySummary || product.publisherInfo) && (
            <section className="space-y-4 rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
              {product.licenseInfo && (
                <div>
                  <h2 className="font-display text-[16px] font-bold tracking-[-0.015em]">
                    License
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                    {product.licenseInfo}
                  </p>
                </div>
              )}

              {product.privacyPolicySummary && (
                <div className="border-t border-[#E5E5E5] pt-4 dark:border-[#242424]">
                  <h2 className="font-display text-[16px] font-bold tracking-[-0.015em]">
                    Data safety &amp; privacy
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                    {product.privacyPolicySummary}
                  </p>
                </div>
              )}

              {product.publisherInfo && (
                <div className="border-t border-[#E5E5E5] pt-4 dark:border-[#242424]">
                  <h2 className="font-display text-[16px] font-bold tracking-[-0.015em]">
                    Developer information
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                    {product.publisherInfo}
                  </p>
                </div>
              )}
            </section>
          )}

          {/* Version History */}
          {product.versionHistory.length > 0 && (
            <section className="rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
              <h2 className="font-display text-[16px] font-bold tracking-[-0.015em]">
                Version history
              </h2>
              <div className="mt-2 divide-y divide-[#E5E5E5] dark:divide-[#242424]">
                {product.versionHistory.map((ver) => (
                  <div key={ver.version} className="py-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono-tabular rounded-full bg-white px-2.5 py-0.5 text-[11px] font-bold text-[#090909] dark:bg-[#1E1E1E] dark:text-white">
                        v{ver.version}
                      </span>
                      <span className="font-mono-tabular text-[12px] text-[#737373] dark:text-[#808080]">
                        {ver.releaseDate} · {ver.fileSize}
                      </span>
                    </div>
                    <p className="mt-1.5 text-[13px] text-[#525252] dark:text-[#B3B3B3]">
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
    <div className="min-h-screen bg-white pb-28 text-[#090909] dark:bg-[#090909] dark:text-white">
      {/* Sticky Top App Bar */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={() => goBack()}
            aria-label="Go back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1E1E1E]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div ref={moreMenuRef} className="relative flex items-center gap-1.5">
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
              className={`flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full transition-colors ${
                inWishlist
                  ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                  : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] dark:hover:text-white'
              }`}
            >
              <Bookmark className="h-4 w-4" fill={inWishlist ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={`Share ${product.name}`}
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] dark:hover:text-white"
            >
              <Share2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label="More options"
              aria-expanded={moreOpen}
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] transition-colors hover:bg-[#EBEBEB] hover:text-[#090909] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] dark:hover:text-white"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>

            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-12 z-50 w-56 overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-white p-1.5 shadow-xl dark:border-[#242424] dark:bg-[#141414]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setAboutPageOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-xs font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#1E1E1E]"
                >
                  <ArrowRight className="h-4 w-4 text-[#525252] dark:text-[#A3A3A3]" />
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
                  className="flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-xs font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#1E1E1E]"
                >
                  <Bookmark className="h-4 w-4 text-[#525252] dark:text-[#A3A3A3]" />
                  <span>{inWishlist ? 'Remove from Wishlist' : 'Save to Wishlist'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setReportOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 rounded-full px-4 py-2.5 text-left text-xs font-semibold text-[#525252] hover:bg-[#F5F5F5] hover:text-[#090909] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] dark:hover:text-white"
                >
                  <Flag className="h-4 w-4" />
                  <span>Report Listing</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">
        {/* Clean Monochrome Hero Lockup (Published = inherently verified, no extra verification badge) */}
        <section className="flex items-start gap-4 sm:items-center">
          <div
            className={`shrink-0 overflow-hidden border border-[#E5E5E5] shadow-xs dark:border-[#242424] ${
              product.category === 'books'
                ? 'w-20 rounded-[14px] sm:w-24'
                : 'h-20 w-20 rounded-[22px] sm:h-24 sm:w-24'
            }`}
          >
            <ProductArtwork
              product={product}
              aspect={product.category === 'books' ? 'portrait' : 'square'}
              className="h-full w-full"
            />
          </div>

          <div className="min-w-0 flex-1">
            <h1 className="font-display text-[22px] font-bold leading-tight tracking-[-0.025em] text-[#090909] dark:text-white sm:text-[28px] line-clamp-2 text-balance">
              {product.name}
            </h1>
            <button
              type="button"
              onClick={() => handleSearchTerm(product.developerOrAuthor)}
              className="mt-1 inline-flex items-center rounded-full text-left text-[14px] font-semibold text-[#090909] hover:underline dark:text-white"
            >
              {product.developerOrAuthor}
            </button>
          </div>
        </section>

        {/* Clean Horizontal Scrolling Capsule Package Details Strip */}
        <section
          aria-label="App package details"
          className="mt-6 overflow-hidden rounded-full border border-[#E5E5E5] bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414]"
        >
          <div className="flex flex-nowrap items-stretch divide-x divide-[#E5E5E5] overflow-x-auto px-2 py-3 no-scrollbar dark:divide-[#242424]">
            {/* 1. Ratings */}
            <div className="flex shrink-0 flex-col items-center justify-center pl-6 pr-5 text-center">
              <span className="font-mono-tabular inline-flex items-center gap-1 whitespace-nowrap text-[14px] font-bold text-[#090909] dark:text-white">
                {reviewStats.average !== null && Number.isFinite(reviewStats.average)
                  ? reviewStats.average.toFixed(1)
                  : '—'}
                <Star
                  className={`h-3.5 w-3.5 shrink-0 ${
                    reviewStats.average !== null && Number.isFinite(reviewStats.average)
                      ? 'fill-current'
                      : 'text-[#737373]'
                  }`}
                />
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                {reviewStats.count > 0
                  ? `${reviewStats.count} ${reviewStats.count === 1 ? 'review' : 'reviews'}`
                  : 'Ratings'}
              </span>
            </div>

            {/* 2. Size */}
            <div className="flex shrink-0 flex-col items-center justify-center px-5 text-center">
              <span className="font-mono-tabular whitespace-nowrap text-[14px] font-bold text-[#090909] dark:text-white">
                {product.downloadSize || '—'}
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                Size
              </span>
            </div>

            {/* 3. Downloads */}
            <div className="flex shrink-0 flex-col items-center justify-center px-5 text-center">
              <span className="font-mono-tabular whitespace-nowrap text-[14px] font-bold text-[#090909] dark:text-white">
                {actualDownloadCount}
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                Downloads
              </span>
            </div>

            {/* 4. Platforms (Official Android, Windows, macOS Icons) */}
            <div
              className="flex shrink-0 flex-col items-center justify-center px-5 text-center"
              title={platformsSummary}
            >
              {supportedPlatforms.length > 0 ? (
                <div
                  aria-label={platformsSummary}
                  className="flex h-[20px] items-center justify-center gap-1.5 text-[#090909] dark:text-white"
                >
                  {supportedPlatforms.map((platform) => (
                    <span
                      key={platform}
                      title={platform}
                      aria-label={platform}
                      className="inline-flex items-center justify-center"
                    >
                      <PlatformGlyph platform={platform} />
                    </span>
                  ))}
                </div>
              ) : (
                <span className="whitespace-nowrap text-[14px] font-bold text-[#090909] dark:text-white">
                  —
                </span>
              )}
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                {supportedPlatforms.length === 1 ? 'Platform' : 'Platforms'}
              </span>
            </div>

            {/* 5. App Category */}
            <div className="flex shrink-0 flex-col items-center justify-center pl-5 pr-6 text-center">
              <span className="whitespace-nowrap text-[14px] font-bold text-[#090909] dark:text-white">
                {product.subCategory || '—'}
              </span>
              <span className="mt-0.5 whitespace-nowrap text-[11px] font-medium text-[#737373] dark:text-[#808080]">
                Category
              </span>
            </div>
          </div>
        </section>

        {/* Primary "Get" CTA + Format Compiler Selector + Contextual Viewers */}
        <section
          ref={primaryCtaRef}
          className="mt-5 flex flex-col gap-2.5 sm:flex-row sm:items-center"
        >
          <button
            type="button"
            disabled={isDownloading || isUnavailable}
            onClick={handlePrimaryAction}
            className={`relative flex min-h-[48px] w-full items-center justify-center overflow-hidden rounded-full px-8 py-2.5 font-bold transition-all active:scale-[0.99] sm:flex-1 ${
              isUnavailable
                ? 'bg-[#EBEBEB] text-[14px] text-[#737373] dark:bg-[#1E1E1E] dark:text-[#737373]'
                : 'bg-[#090909] text-[17px] tracking-normal text-white hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]'
            }`}
          >
            <span className="relative z-10 font-mono-tabular">
              {isUnavailable
                ? 'Unavailable'
                : isPaidLocked
                ? formatPrice(product.priceCents)
                : selectedTargetFormat
                ? `Get (.${selectedTargetFormat.toLowerCase()})`
                : 'Get'}
            </span>
            {isDownloading && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 top-0 bg-white/25 dark:bg-black/20 transition-all duration-150"
                style={{
                  width: `${
                    typeof progress === 'number' && Number.isFinite(progress) ? progress : 20
                  }%`,
                }}
              />
            )}
          </button>

          {!isUnavailable && !isPaidLocked && compilationTargets.length > 0 && (
            <select
              aria-label="Download format"
              value={selectedTargetFormat}
              onChange={(e) => setSelectedTargetFormat(e.target.value)}
              disabled={isDownloading}
              className="min-h-[48px] w-full shrink-0 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-2 text-xs font-semibold text-[#090909] focus:outline-2 focus:outline-[#090909] dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:focus:outline-white sm:w-auto"
            >
              <option value="">
                Original (.{sourcePackageFormat.toLowerCase()})
              </option>
              {compilationTargets.map((target) => (
                <option key={target.targetFormat} value={target.targetFormat}>
                  {target.label}
                </option>
              ))}
            </select>
          )}

          {product.category === 'books' &&
            product.readingPreview &&
            product.readingPreview.length > 0 && (
              <button
                type="button"
                onClick={() => setReadingPreviewOpen(true)}
                className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-6 py-2 text-xs font-bold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1E1E1E]"
              >
                <BookOpen className="h-4 w-4" />
                <span>Reading Preview</span>
              </button>
            )}

          {product.category === 'assets' && (
            <button
              type="button"
              onClick={() => setAsset3dMode(true)}
              className="inline-flex min-h-[48px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-6 py-2 text-xs font-bold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1E1E1E]"
            >
              <Box className="h-4 w-4" />
              <span>3D Wireframe Viewer</span>
            </button>
          )}
        </section>

        {/* Screenshots Carousel */}
        {product.screenshots.length > 0 && (
          <section className="mt-7">
            <SectionHeader title="Screenshots" />
            <div className="mt-3.5 flex gap-3.5 overflow-x-auto pb-1 no-scrollbar">
              {product.screenshots.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setViewerImage(src)}
                  aria-label={`Open screenshot ${idx + 1} fullscreen`}
                  className="group relative aspect-[16/9] w-[270px] shrink-0 overflow-hidden rounded-[22px] border border-[#E5E5E5] bg-[#EBEBEB] dark:border-[#242424] dark:bg-[#141414] sm:w-[360px]"
                >
                  <DriveMediaImage
                    src={src}
                    alt={`${product.name} screenshot ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/75 text-white backdrop-blur-xs">
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* About this App Trigger + Horizontal Scrolling Tag Details */}
        <section className="mt-7 rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
          <button
            type="button"
            onClick={() => setAboutPageOpen(true)}
            className="flex w-full items-center justify-between gap-4 text-left group"
          >
            <div className="min-w-0">
              <h2 className="font-display text-[18px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
                {aboutHeading}
              </h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Version, permissions, compatibility &amp; release notes
              </p>
            </div>
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white text-[#090909] transition-colors group-hover:bg-[#090909] group-hover:text-white dark:bg-[#1E1E1E] dark:text-white dark:group-hover:bg-white dark:group-hover:text-[#090909]">
              <ArrowRight className="h-4 w-4" />
            </span>
          </button>

          {product.shortDescription && (
            <p className="mt-3 text-[14px] font-medium leading-relaxed text-[#090909] dark:text-white">
              {product.shortDescription}
            </p>
          )}
          {product.about && product.about !== product.shortDescription && (
            <p className="mt-1.5 text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3] line-clamp-3">
              {product.about}
            </p>
          )}

          {/* Horizontal Scrolling Tags Row (Always horizontally scrolling) */}
          {tagList.length > 0 && (
            <div
              aria-label="Tags"
              className="mt-4 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
            >
              {tagList.map((tag) => (
                <button
                  key={tag}
                  type="button"
                  onClick={() => handleSearchTerm(tag)}
                  className="inline-flex h-8 shrink-0 items-center whitespace-nowrap rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:border-[#242424] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
                >
                  {tag}
                </button>
              ))}
            </div>
          )}

          <button
            type="button"
            onClick={() => setAboutPageOpen(true)}
            className="mt-4 flex w-full items-center justify-between rounded-full border border-[#E5E5E5] bg-white px-4 py-2.5 text-[12px] font-semibold text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:border-[#242424] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
          >
            <span>Open full details &amp; permissions</span>
            <ChevronRight className="h-4 w-4 shrink-0" />
          </button>
        </section>

        {/* Key Features */}
        {product.features.length > 0 && (
          <section className="mt-6 rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-5 dark:border-[#242424] dark:bg-[#141414]">
            <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
              Key features
            </h2>
            <ul className="mt-3 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {product.features.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2.5 text-[14px] text-[#525252] dark:text-[#B3B3B3]"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#090909] text-white dark:bg-white dark:text-[#090909]">
                    <Check className="h-3 w-3" strokeWidth={2.5} />
                  </span>
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </section>
        )}

        {/* Similar / More by Developer */}
        {relatedProducts.length > 0 && (
          <section className="mt-8">
            <SectionHeader
              title={
                hasMoreFromDeveloper
                  ? `More by ${product.developerOrAuthor}`
                  : `Similar ${product.category}`
              }
              actionLabel="Explore related releases"
              onAction={() => handleSearchTerm(product.developerOrAuthor)}
            />
            <div className="mt-3 grid grid-cols-1 gap-x-8 md:grid-cols-2">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} variant="app-row" />
              ))}
            </div>
          </section>
        )}

        {/* License & Store Policies */}
        <section className="mt-8 border-t border-[#E5E5E5] pt-5 dark:border-[#242424]">
          <p className="text-[12px] font-medium text-[#090909] dark:text-white">
            {product.licenseType || storeConfig.defaultLicenseType}
          </p>
          {product.licenseInfo && (
            <p className="mt-1 text-[12px] leading-relaxed text-[#737373] dark:text-[#8A8A8A]">
              {product.licenseInfo}
            </p>
          )}
          <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12px] text-[#737373] dark:text-[#8A8A8A]">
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
                className="transition-colors hover:text-[#090909] dark:hover:text-white"
              >
                {item.label}
              </button>
            ))}
          </div>
        </section>

      </main>

      {/* Floating Bottom Bar (never touches bottom viewport edge) */}
      {showStickyBar && (
        <div className="pointer-events-none fixed inset-x-4 bottom-4 z-40 pb-safe">
          <div className="pointer-events-auto mx-auto flex max-w-4xl items-center justify-between gap-4 rounded-full border border-[#E5E5E5] bg-white/95 p-1.5 shadow-xl backdrop-blur-md dark:border-[#242424] dark:bg-[#141414]/95 sm:pl-4">
            <div className="hidden min-w-0 sm:flex sm:items-center sm:gap-3">
              <div className="h-10 w-10 shrink-0 overflow-hidden rounded-full border border-[#E5E5E5] dark:border-[#242424]">
                <ProductArtwork product={product} aspect="square" className="h-full w-full" />
              </div>
              <div className="min-w-0">
                <p className="truncate font-display text-[14px] font-bold text-[#090909] dark:text-white">
                  {product.name}
                </p>
                <p className="font-mono-tabular text-[12px] text-[#525252] dark:text-[#A3A3A3]">
                  {product.downloadSize} · {product.subCategory}
                  {product.priceCents > 0 ? ` · ${formatPrice(product.priceCents)}` : ''}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={isDownloading || isUnavailable}
              onClick={handlePrimaryAction}
              className={`relative flex min-h-[44px] w-full items-center justify-center overflow-hidden rounded-full px-8 py-2 font-bold transition-colors sm:w-auto sm:min-w-[180px] ${
                isUnavailable
                  ? 'bg-[#EBEBEB] text-[13px] text-[#737373] dark:bg-[#1E1E1E] dark:text-[#737373]'
                  : 'bg-[#090909] text-[16px] text-white hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]'
              }`}
            >
              <span className="relative z-10 font-mono-tabular">
                {isUnavailable
                  ? 'Unavailable'
                  : isPaidLocked
                  ? formatPrice(product.priceCents)
                  : 'Get'}
              </span>
              {isDownloading && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 top-0 bg-white/25 dark:bg-black/20 transition-all duration-150"
                  style={{
                    width: `${
                      typeof progress === 'number' && Number.isFinite(progress) ? progress : 20
                    }%`,
                  }}
                />
              )}
            </button>
          </div>
        </div>
      )}

      {/* Fullscreen Image Viewer */}
      {viewerImage && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Fullscreen preview viewer"
          className="fixed inset-0 z-50 flex flex-col bg-black text-white"
        >
          <div className="flex items-center justify-between p-4">
            <span className="font-display text-sm font-bold">{product.name}</span>
            <button
              type="button"
              onClick={() => setViewerImage(null)}
              aria-label="Close fullscreen viewer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#141414] text-white hover:bg-[#262626]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center p-4">
            <DriveMediaImage
              src={viewerImage}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full rounded-[20px] object-contain"
            />
          </div>
        </div>
      )}

      {/* Fullscreen Interactive 3D Wireframe Viewer (Assets) */}
      {asset3dMode && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="3D Asset Wireframe Inspector"
          className="fixed inset-0 z-50 flex flex-col bg-[#090909] text-white"
        >
          <div className="flex items-center justify-between p-4">
            <div>
              <p className="font-display text-sm font-bold">{product.name}</p>
              <p className="font-mono-tabular text-xs text-[#A3A3A3]">
                Drag horizontally to orbit · {product.polygonCount ?? 'Quad Mesh'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAsset3dMode(false)}
              aria-label="Close 3D viewer"
              className="flex h-11 w-11 items-center justify-center rounded-full bg-[#141414] text-white hover:bg-[#262626]"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center p-4">
            <canvas
              ref={canvasRef}
              width={720}
              height={480}
              className="max-h-full max-w-full cursor-grab rounded-[24px]"
            />
          </div>
        </div>
      )}

      {/* Book Reading Preview Modal */}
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
                className="text-[14px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]"
              >
                {para}
              </p>
            ))}
          </div>
        </ModalDialog>
      )}

      {/* Checkout Notice Dialog for Paid Products */}
      {checkoutNoticeOpen && (
        <ModalDialog
          title="Checkout Configuration Required"
          ariaLabel="Purchase verification required"
          closeLabel="Close checkout dialog"
          onClose={() => setCheckoutNoticeOpen(false)}
        >
          <div className="rounded-[20px] bg-[#F5F5F5] p-4 dark:bg-[#1E1E1E]">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-semibold text-[#090909] dark:text-white">
                {product.name}
              </span>
              <span className="font-mono-tabular font-bold text-[#090909] dark:text-white">
                {formatPrice(product.priceCents)}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-[#525252] dark:text-[#A3A3A3]">
              v{product.version} · {product.downloadSize}
            </p>
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
            Paid product access requires server-verified purchase completion before the Google Drive
            package download unlocks for your account.
          </p>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setCheckoutNoticeOpen(false)}
              className="min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-[12px] font-bold text-white hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
              className="w-full rounded-[20px] border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[14px] text-[#090909] focus:outline-2 focus:outline-[#090909] dark:border-[#242424] dark:bg-[#1E1E1E] dark:text-white dark:focus:outline-white"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="min-h-[40px] rounded-full bg-[#F5F5F5] px-4 py-2 text-[12px] font-semibold text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-full bg-[#090909] px-5 py-2 text-[12px] font-semibold text-white hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
