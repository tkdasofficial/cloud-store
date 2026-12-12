import React, { useEffect, useState } from 'react';
import type { Product, ProductCategory } from '../types/store';
import { DriveMediaImage } from './DriveMediaImage';

interface ProductArtworkProps {
  product: Pick<Product, 'name' | 'category' | 'artworkUrl' | 'artworkVariant' | 'subCategory'>;
  className?: string;
  aspect?: 'square' | 'landscape' | 'portrait' | 'wide';
}

const CATEGORY_PALETTE: Record<
  ProductCategory,
  { bg: string; accent: string; secondary: string; soft: string }
> = {
  apps: { bg: '#111111', accent: '#FFFFFF', secondary: '#737373', soft: '#D4D4D4' },
  games: { bg: '#0A0A0A', accent: '#F5F5F5', secondary: '#525252', soft: '#A3A3A3' },
  books: { bg: '#171717', accent: '#FAFAFA', secondary: '#737373', soft: '#E5E5E5' },
  assets: { bg: '#141414', accent: '#FFFFFF', secondary: '#666666', soft: '#CCCCCC' },
};

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  product,
  className = '',
  aspect = 'square',
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [product.artworkUrl]);

  const aspectClass =
    aspect === 'landscape'
      ? 'aspect-[4/3]'
      : aspect === 'wide'
      ? 'aspect-[16/9]'
      : aspect === 'portrait'
      ? 'aspect-[3/4]'
      : 'aspect-square';

  if (product.artworkUrl && !imgError) {
    return (
      <div
        className={`relative overflow-hidden bg-[#EBEBEB] dark:bg-[#1E1E1E] ${aspectClass} ${className}`}
      >
        <DriveMediaImage
          src={product.artworkUrl}
          alt={`${product.name} artwork`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  const palette = CATEGORY_PALETTE[product.category] ?? CATEGORY_PALETTE.apps;

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden text-white ${aspectClass} ${className}`}
      style={{ backgroundColor: palette.bg }}
      aria-label={`${product.name} visual artwork`}
    >
      {product.artworkVariant === 'waveform' && (
        <svg viewBox="0 0 200 140" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="140" fill={palette.bg} />
          {[22, 36, 50, 64, 78, 92, 106, 120, 134, 148, 162, 176].map((x, idx) => {
            const h = [26, 48, 72, 38, 92, 62, 84, 42, 68, 52, 32, 20][idx];
            return (
              <rect
                key={x}
                x={x - 3}
                y={(140 - h) / 2}
                width="6"
                height={h}
                rx="3"
                fill={idx % 3 === 0 ? palette.accent : idx % 3 === 1 ? palette.soft : palette.secondary}
              />
            );
          })}
        </svg>
      )}

      {product.artworkVariant === 'grid' && (
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="200" fill={palette.bg} />
          <g stroke="#ffffff22" strokeWidth="1">
            <line x1="50" y1="0" x2="50" y2="200" />
            <line x1="100" y1="0" x2="100" y2="200" />
            <line x1="150" y1="0" x2="150" y2="200" />
            <line x1="0" y1="50" x2="200" y2="50" />
            <line x1="0" y1="100" x2="200" y2="100" />
            <line x1="0" y1="150" x2="200" y2="150" />
          </g>
          <rect x="50" y="50" width="50" height="50" rx="12" fill={palette.accent} />
          <rect x="100" y="100" width="50" height="50" rx="12" fill={palette.secondary} />
          <circle cx="125" cy="75" r="20" stroke={palette.soft} strokeWidth="3" fill="none" />
        </svg>
      )}

      {product.artworkVariant === 'monolith' && (
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="200" fill={palette.bg} />
          <polygon points="100,28 164,65 164,135 100,172 36,135 36,65" fill={palette.secondary} opacity="0.25" />
          <polygon points="100,28 164,65 100,102 36,65" fill={palette.soft} />
          <polygon points="100,102 164,65 164,135 100,172" fill={palette.accent} />
          <polygon points="36,65 100,102 100,172 36,135" fill={palette.secondary} />
        </svg>
      )}

      {product.artworkVariant === 'wireframe' && (
        <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="160" fill={palette.bg} />
          <ellipse cx="100" cy="80" rx="54" ry="54" stroke="#ffffff33" strokeWidth="1.5" fill="none" />
          <ellipse cx="100" cy="80" rx="54" ry="20" stroke={palette.soft} strokeWidth="1.75" fill="none" />
          <ellipse cx="100" cy="80" rx="20" ry="54" stroke={palette.accent} strokeWidth="1.75" fill="none" />
          <line x1="46" y1="80" x2="154" y2="80" stroke={palette.secondary} strokeWidth="1.25" />
          <line x1="100" y1="26" x2="100" y2="134" stroke={palette.secondary} strokeWidth="1.25" />
        </svg>
      )}

      {(product.artworkVariant === 'typography' || product.artworkVariant === 'image') && (
        <div
          className="flex h-full w-full flex-col justify-between p-4 text-left"
          style={{
            background: `linear-gradient(135deg, ${palette.bg} 0%, ${palette.accent}55 100%)`,
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <span
              className="h-2 w-8 rounded-full"
              style={{ backgroundColor: palette.soft }}
            />
            <span className="rounded-full bg-white/15 px-2.5 py-0.5 text-[10px] font-semibold text-white">
              {product.subCategory}
            </span>
          </div>
          <div className="my-auto py-2">
            <svg viewBox="0 0 120 48" className="w-full opacity-70" aria-hidden="true">
              <circle cx="24" cy="24" r="18" stroke={palette.soft} strokeWidth="1.5" fill="none" />
              <rect x="48" y="6" width="36" height="36" rx="8" stroke={palette.secondary} strokeWidth="1.5" fill="none" />
              <line x1="12" y1="24" x2="108" y2="24" stroke="#ffffff40" strokeWidth="1" />
            </svg>
          </div>
          <div>
            <p className="font-display text-sm font-bold leading-snug tracking-[-0.01em] text-white line-clamp-2">
              {product.name}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
