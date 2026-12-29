import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, Maximize2, X } from 'lucide-react';
import { DriveMediaImage } from './DriveMediaImage';
import { SectionHeader } from './StorePrimitives';

type AspectKind = 'landscape' | 'portrait' | 'square';

interface AppPreviewCarouselProps {
  productName: string;
  images: string[];
  onOpenViewer: (index: number) => void;
  title?: string;
}

export const AppPreviewCarousel: React.FC<AppPreviewCarouselProps> = ({
  productName,
  images,
  onOpenViewer,
  title = 'Preview',
}) => {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const slideRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [canScrollLeft, setCanScrollLeft] = useState(false);
  const [canScrollRight, setCanScrollRight] = useState(false);
  const [aspectMap, setAspectMap] = useState<Record<string, AspectKind>>({});
  const [failedUrls, setFailedUrls] = useState<Record<string, true>>({});

  const visibleImages = useMemo(
    () => images.filter((src) => Boolean(src) && !failedUrls[src]),
    [images, failedUrls]
  );

  useEffect(() => {
    setActiveIndex(0);
    setFailedUrls({});
  }, [images.join('|')]);

  const updateScrollState = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    const { scrollLeft, scrollWidth, clientWidth } = track;
    setCanScrollLeft(scrollLeft > 8);
    setCanScrollRight(scrollLeft + clientWidth < scrollWidth - 8);

    // Determine active slide closest to the track's left edge
    const trackRect = track.getBoundingClientRect();
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    slideRefs.current.forEach((el, idx) => {
      if (!el) return;
      const dist = Math.abs(el.getBoundingClientRect().left - trackRect.left);
      if (dist < bestDist) {
        bestDist = dist;
        bestIdx = idx;
      }
    });
    setActiveIndex(bestIdx);
  }, []);

  useEffect(() => {
    updateScrollState();
    const track = trackRef.current;
    if (!track) return;

    const handleScroll = () => updateScrollState();
    track.addEventListener('scroll', handleScroll, { passive: true });
    window.addEventListener('resize', updateScrollState);

    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      observer = new ResizeObserver(updateScrollState);
      observer.observe(track);
    }

    return () => {
      track.removeEventListener('scroll', handleScroll);
      window.removeEventListener('resize', updateScrollState);
      observer?.disconnect();
    };
  }, [visibleImages.length, updateScrollState]);

  const scrollToSlide = (targetIdx: number) => {
    const clamped = Math.max(0, Math.min(visibleImages.length - 1, targetIdx));
    const el = slideRefs.current[clamped];
    const track = trackRef.current;
    if (!el || !track) return;
    const offset = el.offsetLeft - track.offsetLeft;
    track.scrollTo({ left: offset, behavior: 'smooth' });
    setActiveIndex(clamped);
  };

  const handleStep = (direction: -1 | 1) => {
    const track = trackRef.current;
    if (!track) return;
    const step = Math.max(260, Math.round(track.clientWidth * 0.72));
    track.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const handleImageLoad = (src: string, event: React.SyntheticEvent<HTMLImageElement>) => {
    const { naturalWidth, naturalHeight } = event.currentTarget;
    if (!naturalWidth || !naturalHeight) return;
    const ratio = naturalWidth / naturalHeight;
    const kind: AspectKind = ratio < 0.85 ? 'portrait' : ratio > 1.15 ? 'landscape' : 'square';
    setAspectMap((prev) => (prev[src] === kind ? prev : { ...prev, [src]: kind }));
    // Re-evaluate overflow once intrinsic width settles
    window.requestAnimationFrame(updateScrollState);
  };

  const handleImageError = (src: string) => {
    setFailedUrls((prev) => (prev[src] ? prev : { ...prev, [src]: true }));
  };

  if (visibleImages.length === 0) return null;

  return (
    <section
      aria-label={`${productName} preview gallery`}
      className="pt-8"
    >
      <SectionHeader
        title={title}
        rightSlot={
          visibleImages.length > 1 ? (
            <span className="font-mono-tabular text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">
              {activeIndex + 1} / {visibleImages.length}
            </span>
          ) : undefined
        }
      />

      <div className="group/carousel relative mt-4">
        {/* Scroll Track */}
        <div
          ref={trackRef}
          role="region"
          aria-roledescription="carousel"
          aria-label={`${productName} preview images`}
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === 'ArrowRight') {
              e.preventDefault();
              scrollToSlide(activeIndex + 1);
            } else if (e.key === 'ArrowLeft') {
              e.preventDefault();
              scrollToSlide(activeIndex - 1);
            }
          }}
          className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-4 pb-3 pt-1 no-scrollbar focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF] sm:mx-0 sm:px-0"
        >
          {visibleImages.map((src, idx) => {
            const aspectKind = aspectMap[src] ?? 'landscape';
            const frameClass =
              aspectKind === 'portrait'
                ? 'aspect-[9/19] h-[300px] sm:h-[340px] md:h-[360px]'
                : aspectKind === 'square'
                ? 'aspect-square h-[240px] sm:h-[280px] md:h-[320px]'
                : 'aspect-[16/10] h-[220px] sm:h-[260px] md:h-[300px]';

            return (
              <button
                key={`${src}-${idx}`}
                ref={(node) => {
                  slideRefs.current[idx] = node;
                }}
                type="button"
                onClick={() => {
                  const originalIdx = images.indexOf(src);
                  onOpenViewer(originalIdx >= 0 ? originalIdx : idx);
                }}
                aria-label={`Open preview ${idx + 1} of ${visibleImages.length} fullscreen`}
                className={`store-card-shadow group relative shrink-0 snap-start overflow-hidden rounded-[20px] bg-[#F5F5F7] ring-1 ring-black/[0.06] transition-transform duration-200 hover:scale-[1.012] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:bg-[#1C1C1E] dark:ring-white/[0.1] dark:focus-visible:outline-[#0A84FF] ${frameClass}`}
              >
                <DriveMediaImage
                  src={src}
                  alt={`${productName} preview ${idx + 1}`}
                  referrerPolicy="no-referrer"
                  loading={idx < 2 ? 'eager' : 'lazy'}
                  onLoad={(e) => handleImageLoad(src, e)}
                  onError={() => handleImageError(src)}
                  className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                />
                <span
                  aria-hidden="true"
                  className="absolute bottom-3 right-3 flex h-8 w-8 items-center justify-center rounded-full bg-black/55 text-white opacity-90 backdrop-blur-md transition-all duration-200 group-hover:scale-105 group-hover:bg-black/70"
                >
                  <Maximize2 className="h-3.5 w-3.5" strokeWidth={2.2} />
                </span>
              </button>
            );
          })}
        </div>

        {/* Desktop Previous / Next Floating Controls */}
        {canScrollLeft && (
          <button
            type="button"
            onClick={() => handleStep(-1)}
            aria-label="Scroll preview left"
            className="store-glass store-card-shadow absolute left-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/[0.08] text-[#1D1D1F] transition-all hover:scale-105 active:scale-95 dark:border-white/[0.12] dark:text-[#F5F5F7] sm:flex"
          >
            <ChevronLeft className="h-5 w-5" strokeWidth={2.25} />
          </button>
        )}

        {canScrollRight && (
          <button
            type="button"
            onClick={() => handleStep(1)}
            aria-label="Scroll preview right"
            className="store-glass store-card-shadow absolute right-2 top-1/2 z-10 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full border border-black/[0.08] text-[#1D1D1F] transition-all hover:scale-105 active:scale-95 dark:border-white/[0.12] dark:text-[#F5F5F7] sm:flex"
          >
            <ChevronRight className="h-5 w-5" strokeWidth={2.25} />
          </button>
        )}
      </div>

      {/* Pagination Dots */}
      {visibleImages.length > 1 && (
        <div
          className="mt-2 flex items-center justify-center gap-1.5"
          role="tablist"
          aria-label="Preview slides"
        >
          {visibleImages.map((_, idx) => {
            const isActive = idx === activeIndex;
            return (
              <button
                key={`dot-${idx}`}
                type="button"
                role="tab"
                aria-selected={isActive}
                aria-label={`Jump to preview ${idx + 1}`}
                onClick={() => scrollToSlide(idx)}
                className={`h-1.5 rounded-full transition-all duration-200 ${
                  isActive
                    ? 'w-5 bg-[#0071E3] dark:bg-[#0A84FF]'
                    : 'w-1.5 bg-black/20 hover:bg-black/35 dark:bg-white/25 dark:hover:bg-white/45'
                }`}
              />
            );
          })}
        </div>
      )}
    </section>
  );
};

interface PreviewLightboxProps {
  productName: string;
  images: string[];
  initialIndex: number;
  onClose: () => void;
}

export const PreviewLightbox: React.FC<PreviewLightboxProps> = ({
  productName,
  images,
  initialIndex,
  onClose,
}) => {
  const safeInitial = Math.max(0, Math.min(images.length - 1, initialIndex));
  const [currentIndex, setCurrentIndex] = useState(safeInitial);
  const trackRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    track.scrollTo({ left: safeInitial * track.clientWidth, behavior: 'auto' });
  }, [safeInitial]);

  const goTo = useCallback(
    (nextIdx: number) => {
      const clamped = Math.max(0, Math.min(images.length - 1, nextIdx));
      setCurrentIndex(clamped);
      const track = trackRef.current;
      if (track) {
        track.scrollTo({ left: clamped * track.clientWidth, behavior: 'smooth' });
      }
    },
    [images.length]
  );

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      } else if (e.key === 'ArrowRight') {
        goTo(currentIndex + 1);
      } else if (e.key === 'ArrowLeft') {
        goTo(currentIndex - 1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentIndex, goTo, onClose]);

  const handleTrackScroll = () => {
    const track = trackRef.current;
    if (!track || !track.clientWidth) return;
    const idx = Math.round(track.scrollLeft / track.clientWidth);
    if (idx !== currentIndex && idx >= 0 && idx < images.length) {
      setCurrentIndex(idx);
    }
  };

  if (images.length === 0) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${productName} fullscreen preview gallery`}
      className="fixed inset-0 z-50 flex flex-col bg-black/95 text-white backdrop-blur-xl pt-safe pb-safe"
    >
      {/* Top Bar */}
      <div className="flex shrink-0 items-center justify-between px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <p className="truncate font-display text-[15px] font-semibold">{productName}</p>
          {images.length > 1 && (
            <p className="font-mono-tabular text-[12px] text-[#98989D]">
              {currentIndex + 1} / {images.length}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close fullscreen viewer"
          className="flex h-10 w-10 items-center justify-center rounded-full bg-white/15 text-white transition-colors hover:bg-white/25"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Horizontal Swipeable Main Stage */}
      <div className="relative flex min-h-0 flex-1 items-center">
        <div
          ref={trackRef}
          onScroll={handleTrackScroll}
          className="flex h-full w-full snap-x snap-mandatory overflow-x-auto scroll-smooth no-scrollbar"
        >
          {images.map((src, idx) => (
            <div
              key={`lightbox-${src}-${idx}`}
              className="flex h-full w-full shrink-0 snap-center items-center justify-center px-4 py-2 sm:px-16"
            >
              <DriveMediaImage
                src={src}
                alt={`${productName} preview ${idx + 1}`}
                referrerPolicy="no-referrer"
                className="max-h-full max-w-full rounded-[16px] object-contain shadow-2xl"
              />
            </div>
          ))}
        </div>

        {images.length > 1 && currentIndex > 0 && (
          <button
            type="button"
            onClick={() => goTo(currentIndex - 1)}
            aria-label="Previous preview image"
            className="absolute left-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-all hover:bg-white/25 sm:flex"
          >
            <ChevronLeft className="h-6 w-6" />
          </button>
        )}

        {images.length > 1 && currentIndex < images.length - 1 && (
          <button
            type="button"
            onClick={() => goTo(currentIndex + 1)}
            aria-label="Next preview image"
            className="absolute right-3 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-white backdrop-blur-md transition-all hover:bg-white/25 sm:flex"
          >
            <ChevronRight className="h-6 w-6" />
          </button>
        )}
      </div>

      {/* Bottom Horizontal Thumbnail Strip */}
      {images.length > 1 && (
        <div className="flex shrink-0 items-center justify-center gap-2 overflow-x-auto px-4 py-4 no-scrollbar">
          {images.map((src, idx) => {
            const isActive = idx === currentIndex;
            return (
              <button
                key={`thumb-${src}-${idx}`}
                type="button"
                onClick={() => goTo(idx)}
                aria-label={`View preview ${idx + 1}`}
                aria-current={isActive ? 'true' : undefined}
                className={`h-12 w-16 shrink-0 overflow-hidden rounded-[10px] border-2 transition-all sm:h-14 sm:w-20 ${
                  isActive
                    ? 'scale-105 border-[#0A84FF] opacity-100'
                    : 'border-transparent opacity-50 hover:opacity-80'
                }`}
              >
                <DriveMediaImage
                  src={src}
                  alt=""
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};
