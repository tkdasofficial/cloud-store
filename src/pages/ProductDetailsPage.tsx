import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  BookOpen,
  Box,
  Check,
  Download,
  Flag,
  Maximize2,
  MoreHorizontal,
  Share2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice, getProductActionState } from '../utils/catalog';
import { ProductArtwork } from '../components/ProductArtwork';
import { ProductCard } from '../components/ProductCard';
import { ModalDialog, SectionHeader } from '../components/StorePrimitives';

interface ProductDetailsPageProps {
  productId: string;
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
  } = useStore();

  const product = getProductById(productId);
  const [aboutExpanded, setAboutExpanded] = useState(false);
  const [moreOpen, setMoreOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [reportText, setReportText] = useState('');
  const [checkoutNoticeOpen, setCheckoutNoticeOpen] = useState(false);
  const [readingPreviewOpen, setReadingPreviewOpen] = useState(false);
  const [viewerImage, setViewerImage] = useState<string | null>(null);
  const [asset3dMode, setAsset3dMode] = useState(false);
  const [showStickyBar, setShowStickyBar] = useState(false);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const primaryCtaRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setFullscreenViewer(Boolean(viewerImage || asset3dMode));
    return () => setFullscreenViewer(false);
  }, [viewerImage, asset3dMode, setFullscreenViewer]);

  useEffect(() => {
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
  }, [product?.id]);

  // Interactive monochrome 3D wireframe inspector for Assets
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
      ctx.lineWidth = 1.4;
      edges.forEach(([a, b]) => {
        ctx.beginPath();
        ctx.moveTo(projected[a][0], projected[a][1]);
        ctx.lineTo(projected[b][0], projected[b][1]);
        ctx.stroke();
      });

      ctx.fillStyle = '#888888';
      projected.forEach(([px, py]) => {
        ctx.beginPath();
        ctx.arc(px, py, 2.5, 0, Math.PI * 2);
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

  if (!product) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16 text-center">
        <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-[#090909] dark:text-white">
          Product Not Found
        </h1>
        <p className="mt-2 text-[14px] text-[#888888]">
          This listing may have been unpublished or removed.
        </p>
        <button
          type="button"
          onClick={() => navigate('/')}
          className="mt-6 min-h-[44px] rounded-full bg-[#090909] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
        >
          Return Home
        </button>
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
        navigate('/auth');
        return;
      }
      setCheckoutNoticeOpen(true);
      return;
    }
    triggerDownload(product);
  };

  const handleDeveloperClick = () => {
    setSearchState({
      query: product.developerOrAuthor,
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

  const handleSubmitReport = (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportText.trim()) return;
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

  const devicesValue =
    product.platforms.length > 0
      ? product.platforms.length === 1
        ? product.platforms[0]
        : `${product.platforms.length} OS`
      : '—';

  const statsItems = [
    {
      label: 'Downloads',
      value: actualDownloadCount > 0 ? String(actualDownloadCount) : '—',
    },
    {
      label: 'Size',
      value: product.downloadSize || '—',
    },
    {
      label: 'Rating',
      value: '—',
    },
    {
      label: 'Devices',
      value: devicesValue,
    },
  ];

  const hasMoreFromDeveloper = relatedProducts.some(
    (p) => p.developerOrAuthor === product.developerOrAuthor
  );

  return (
    <div className="min-h-screen bg-white pb-24 dark:bg-[#090909]">
      {/* Compact Sticky Top Bar with 1-tap Wishlist, Share & More */}
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-4xl items-center justify-between px-4 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            aria-label="Go back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#252525]"
          >
            <ArrowLeft className="h-5 w-5" />
          </button>

          <div className="relative flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                const res = toggleWishlist(product.id);
                if (res.requiresAuth) navigate('/auth');
              }}
              aria-label={inWishlist ? 'Remove from Wishlist' : 'Save to Wishlist'}
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#252525]"
            >
              <Bookmark className="h-4 w-4" fill={inWishlist ? 'currentColor' : 'none'} />
            </button>

            <button
              type="button"
              onClick={handleShare}
              aria-label={`Share ${product.name}`}
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#252525]"
            >
              <Share2 className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-label="More options"
              aria-expanded={moreOpen}
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full text-[#090909] transition-colors hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#252525]"
            >
              <MoreHorizontal className="h-5 w-5" />
            </button>

            {moreOpen && (
              <div
                role="menu"
                className="absolute right-0 top-12 z-50 w-52 overflow-hidden rounded-2xl border border-[#E5E5E5] bg-white shadow-lg dark:border-[#252525] dark:bg-[#141414]"
              >
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    const res = toggleWishlist(product.id);
                    if (res.requiresAuth) navigate('/auth');
                  }}
                  className="flex w-full items-center gap-2.5 px-4 py-3 text-left text-xs font-medium text-[#090909] hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#252525]"
                >
                  <Bookmark className="h-4 w-4" />
                  <span>{inWishlist ? 'Remove from Wishlist' : 'Save to Wishlist'}</span>
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMoreOpen(false);
                    setReportOpen(true);
                  }}
                  className="flex w-full items-center gap-2.5 border-t border-[#E5E5E5] px-4 py-3 text-left text-xs font-medium text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
                >
                  <Flag className="h-4 w-4" />
                  <span>Report Listing</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-4 pt-5 sm:px-6 sm:pt-6">
        {/* Product Header: Icon + Name + Developer */}
        <section className="flex items-center gap-4">
          <div
            className={`shrink-0 overflow-hidden border border-[#E5E5E5] dark:border-[#252525] ${
              product.category === 'books'
                ? 'w-20 rounded-xl sm:w-24'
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
            <h1 className="text-[22px] font-semibold leading-tight tracking-[-0.025em] text-[#090909] dark:text-white sm:text-[28px] line-clamp-2 text-balance">
              {product.name}
            </h1>
            <button
              type="button"
              onClick={handleDeveloperClick}
              className="mt-1 block truncate text-left text-[14px] font-medium text-[#555555] hover:text-[#090909] hover:underline dark:text-[#AAAAAA] dark:hover:text-white"
            >
              {product.developerOrAuthor}
            </button>
            <p className="mt-1 font-mono-tabular text-[12px] text-[#888888]">
              {product.subCategory} · v{product.version} · {formatPrice(product.priceCents)}
            </p>
          </div>
        </section>

        {/* 4-Column Statistics Row: Downloads | Size | Rating | Devices */}
        <section
          aria-label="Product statistics"
          className="mt-4 border-y border-[#E5E5E5] py-3 dark:border-[#252525]"
        >
          <div className="grid grid-cols-4 items-center">
            {statsItems.map((stat, idx) => (
              <div
                key={stat.label}
                className={`flex flex-col items-center justify-center px-1.5 sm:px-4 text-center ${
                  idx > 0 ? 'border-l border-[#E5E5E5] dark:border-[#252525]' : ''
                }`}
              >
                <span className="font-mono-tabular max-w-full truncate text-[13px] sm:text-sm font-semibold text-[#090909] dark:text-white">
                  {stat.value}
                </span>
                <span className="mt-0.5 text-[11px] text-[#888888] whitespace-nowrap">
                  {stat.label}
                </span>
              </div>
            ))}
          </div>
        </section>

        {/* Full-Width Primary "Get" Action + Contextual Viewers */}
        <section ref={primaryCtaRef} className="mt-4 flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            disabled={isDownloading}
            onClick={handlePrimaryAction}
            className="relative flex min-h-[46px] w-full items-center justify-center overflow-hidden rounded-full bg-[#090909] px-8 py-2.5 text-sm font-semibold tracking-wide text-white transition-all hover:bg-[#252525] active:scale-[0.99] disabled:opacity-80 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5] sm:flex-1"
          >
            <span className="relative z-10">Get</span>
            {isDownloading && (
              <span
                aria-hidden="true"
                className="absolute bottom-0 left-0 top-0 bg-white/25 dark:bg-black/20 transition-all duration-150"
                style={{ width: `${progress ?? 20}%` }}
              />
            )}
          </button>

          {product.category === 'books' &&
            product.readingPreview &&
            product.readingPreview.length > 0 && (
              <button
                type="button"
                onClick={() => setReadingPreviewOpen(true)}
                className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#E5E5E5] px-5 py-2 text-xs font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#191919]"
              >
                <BookOpen className="h-4 w-4" />
                <span>Reading Preview</span>
              </button>
            )}

          {product.category === 'assets' && (
            <button
              type="button"
              onClick={() => setAsset3dMode(true)}
              className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-full border border-[#E5E5E5] px-5 py-2 text-xs font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#191919]"
            >
              <Box className="h-4 w-4" />
              <span>3D Wireframe Viewer</span>
            </button>
          )}
        </section>

        {/* Screenshots */}
        {product.screenshots.length > 0 && (
          <section className="mt-6 border-b border-[#E5E5E5] pb-6 dark:border-[#252525]">
            <SectionHeader title="Screenshots" />
            <div className="mt-3.5 flex gap-3.5 overflow-x-auto pb-1 no-scrollbar">
              {product.screenshots.map((src, idx) => (
                <button
                  key={`${src}-${idx}`}
                  type="button"
                  onClick={() => setViewerImage(src)}
                  aria-label={`Open screenshot ${idx + 1} fullscreen`}
                  className="group relative aspect-[16/9] w-[270px] shrink-0 overflow-hidden rounded-2xl border border-[#E5E5E5] bg-[#121212] sm:w-[360px] dark:border-[#252525]"
                >
                  <img
                    src={src}
                    alt={`${product.name} screenshot ${idx + 1}`}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                  />
                  <span className="absolute bottom-2.5 right-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-white">
                    <Maximize2 className="h-3.5 w-3.5" />
                  </span>
                </button>
              ))}
            </div>
          </section>
        )}

        {/* About */}
        <section className="border-b border-[#E5E5E5] py-6 dark:border-[#252525]">
          <div className="flex items-center justify-between gap-4">
            <h2 className="text-[17px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
              {aboutHeading}
            </h2>
            {product.about.length > 180 && (
              <button
                type="button"
                onClick={() => setAboutExpanded((v) => !v)}
                aria-label={aboutExpanded ? 'Collapse description' : 'Expand description'}
                className="flex h-8 w-8 items-center justify-center rounded-full text-[#090909] hover:bg-[#F5F5F5] dark:text-white dark:hover:bg-[#191919]"
              >
                <ArrowRight
                  className={`h-4 w-4 transition-transform ${aboutExpanded ? 'rotate-90' : ''}`}
                />
              </button>
            )}
          </div>
          <p className="mt-2.5 text-[14px] leading-relaxed text-[#252525] dark:text-[#CCCCCC]">
            {aboutExpanded
              ? product.about
              : product.about.length > 180
              ? `${product.about.slice(0, 180)}...`
              : product.about}
          </p>
          {product.keywords.length > 0 && (
            <p className="mt-3 text-[12px] text-[#888888]">
              {product.keywords.join(' · ')}
            </p>
          )}
        </section>

        {/* What's New Editorial Card + Key Features */}
        <section className="grid grid-cols-1 gap-6 border-b border-[#E5E5E5] py-6 dark:border-[#252525] md:grid-cols-2">
          <div className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-4.5 dark:border-[#252525] dark:bg-[#121212]">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                What&apos;s New
              </h2>
              <span className="font-mono-tabular text-[12px] text-[#888888]">
                v{product.version}
              </span>
            </div>
            <p className="mt-2.5 text-[14px] leading-relaxed text-[#252525] dark:text-[#CCCCCC]">
              {product.whatsNew}
            </p>
          </div>

          <div className="py-1">
            <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
              Key features
            </h2>
            <ul className="mt-3 space-y-2">
              {product.features.map((feat) => (
                <li
                  key={feat}
                  className="flex items-start gap-2.5 text-[14px] text-[#252525] dark:text-[#CCCCCC]"
                >
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#090909] dark:text-white" />
                  <span>{feat}</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* Compatibility, Permissions, Developer Info, Version History, Privacy */}
        <section className="grid grid-cols-1 gap-6 border-b border-[#E5E5E5] py-6 dark:border-[#252525] md:grid-cols-2">
          <div className="space-y-5">
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                Compatibility and requirements
              </h2>
              <ul className="mt-2 space-y-1 text-[14px] text-[#252525] dark:text-[#CCCCCC]">
                {product.requirements.map((req) => (
                  <li key={req}>{req}</li>
                ))}
              </ul>
              <p className="mt-2 font-mono-tabular text-[12px] text-[#888888]">
                {product.platforms.join(', ')} · {product.formats.join(', ')}
                {product.pageCount ? ` · ${product.pageCount} pages` : ''}
                {product.polygonCount ? ` · ${product.polygonCount}` : ''}
              </p>
            </div>

            {product.permissions && product.permissions.length > 0 && (
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                  Permissions
                </h2>
                <ul className="mt-2 space-y-1 text-[14px] text-[#252525] dark:text-[#CCCCCC]">
                  {product.permissions.map((perm) => (
                    <li key={perm}>{perm}</li>
                  ))}
                </ul>
              </div>
            )}

            {product.licenseInfo && (
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                  License
                </h2>
                <p className="mt-2 text-[14px] text-[#252525] dark:text-[#CCCCCC]">
                  {product.licenseInfo}
                </p>
              </div>
            )}

            {product.privacyPolicySummary && (
              <div>
                <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                  Privacy information
                </h2>
                <p className="mt-2 text-[14px] text-[#252525] dark:text-[#CCCCCC]">
                  {product.privacyPolicySummary}
                </p>
              </div>
            )}
          </div>

          <div className="space-y-6">
            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                Developer information
              </h2>
              <p className="mt-2 text-[14px] text-[#252525] dark:text-[#CCCCCC]">
                {product.publisherInfo}
              </p>
            </div>

            <div>
              <h2 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                Version history
              </h2>
              <div className="mt-2 divide-y divide-[#E5E5E5] border-t border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
                {product.versionHistory.map((ver) => (
                  <div key={ver.version} className="py-3">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-tabular text-[12px] font-medium text-[#090909] dark:text-white">
                        v{ver.version}
                      </span>
                      <span className="font-mono-tabular text-[12px] text-[#888888]">
                        {ver.releaseDate} · {ver.fileSize}
                      </span>
                    </div>
                    <p className="mt-1 text-[12px] text-[#252525] dark:text-[#CCCCCC]">
                      {ver.releaseNotes}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* More by Developer / Similar Releases */}
        {relatedProducts.length > 0 && (
          <section className="pt-6">
            <SectionHeader
              title={
                hasMoreFromDeveloper
                  ? `More by ${product.developerOrAuthor}`
                  : `Similar ${product.category}`
              }
              actionLabel="Explore related releases"
              onAction={handleDeveloperClick}
            />
            <div className="mt-3 grid grid-cols-1 gap-x-8 divide-y divide-[#E5E5E5] dark:divide-[#252525] md:grid-cols-2 md:divide-y-0">
              {relatedProducts.map((rel) => (
                <ProductCard key={rel.id} product={rel} variant="app-row" />
              ))}
            </div>
          </section>
        )}
      </main>

      {/* Sticky Bottom Download Action (appears once scrolled past main Get CTA, always shows "Get") */}
      {showStickyBar && (
        <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-[#E5E5E5] bg-white/95 px-4 py-3 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pb-safe">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
            <div className="hidden min-w-0 sm:block">
              <p className="truncate text-[14px] font-semibold text-[#090909] dark:text-white">
                {product.name}
              </p>
              <p className="font-mono-tabular text-[12px] text-[#888888]">
                {product.fileName} · {product.downloadSize}
                {product.priceCents > 0 ? ` · ${formatPrice(product.priceCents)}` : ''}
              </p>
            </div>

            <button
              type="button"
              disabled={isDownloading}
              onClick={handlePrimaryAction}
              className="relative flex min-h-[44px] w-full items-center justify-center gap-2 overflow-hidden rounded-full bg-[#090909] px-8 py-2 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] disabled:opacity-80 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5] sm:w-auto sm:min-w-[180px]"
            >
              <Download className="relative z-10 h-4 w-4" />
              <span className="relative z-10">Get</span>
              {isDownloading && (
                <span
                  aria-hidden="true"
                  className="absolute bottom-0 left-0 top-0 bg-white/25 dark:bg-black/20 transition-all duration-150"
                  style={{ width: `${progress ?? 20}%` }}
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
            <span className="font-display text-sm font-semibold">{product.name}</span>
            <button
              type="button"
              onClick={() => setViewerImage(null)}
              aria-label="Close fullscreen viewer"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#252525] bg-[#141414] text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center p-4">
            <img
              src={viewerImage}
              alt={product.name}
              referrerPolicy="no-referrer"
              className="max-h-full max-w-full rounded-xl object-contain"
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
          <div className="flex items-center justify-between border-b border-[#252525] p-4">
            <div>
              <p className="font-display text-sm font-semibold">{product.name}</p>
              <p className="font-mono-tabular text-xs text-[#888888]">
                Drag horizontally to orbit · {product.polygonCount ?? 'Quad Mesh'}
              </p>
            </div>
            <button
              type="button"
              onClick={() => setAsset3dMode(false)}
              aria-label="Close 3D viewer"
              className="flex h-11 w-11 items-center justify-center rounded-full border border-[#252525] bg-[#141414] text-white"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="flex flex-1 items-center justify-center p-4">
            <canvas
              ref={canvasRef}
              width={720}
              height={480}
              className="max-h-full max-w-full cursor-grab rounded-2xl border border-[#252525]"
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
                className="text-[14px] leading-relaxed text-[#252525] dark:text-[#CCCCCC]"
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
          <div className="rounded-2xl border border-[#E5E5E5] p-4 dark:border-[#252525]">
            <div className="flex items-center justify-between text-[14px]">
              <span className="font-medium text-[#090909] dark:text-white">{product.name}</span>
              <span className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                {formatPrice(product.priceCents)}
              </span>
            </div>
            <p className="mt-1 text-[12px] text-[#888888]">
              v{product.version} · {product.downloadSize}
            </p>
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-[#252525] dark:text-[#CCCCCC]">
            Paid product access requires server-side payment verification. Payment provider
            credentials are not configured in this frontend-only build.
          </p>
          <div className="mt-5 flex justify-end">
            <button
              type="button"
              onClick={() => setCheckoutNoticeOpen(false)}
              className="min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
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
              className="w-full rounded-2xl border border-[#E5E5E5] bg-white p-3 text-[14px] text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#191919] dark:text-white dark:focus:border-white"
            />
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReportOpen(false)}
                className="min-h-[40px] rounded-full border border-[#E5E5E5] px-4 py-2 text-[12px] font-medium text-[#090909] dark:border-[#252525] dark:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-full bg-[#090909] px-5 py-2 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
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
