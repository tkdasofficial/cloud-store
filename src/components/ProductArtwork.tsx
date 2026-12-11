import React, { useState } from 'react';
import type { Product } from '../types/store';

interface ProductArtworkProps {
  product: Pick<Product, 'name' | 'category' | 'artworkUrl' | 'artworkVariant' | 'subCategory'>;
  className?: string;
  aspect?: 'square' | 'landscape' | 'portrait' | 'wide';
}

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  product,
  className = '',
  aspect = 'square',
}) => {
  const [imgError, setImgError] = useState(false);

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
        className={`relative overflow-hidden bg-[#F2F2F2] dark:bg-[#1C1C1C] ${aspectClass} ${className}`}
      >
        <img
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

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden bg-[#121212] text-white dark:bg-[#181818] ${aspectClass} ${className}`}
      aria-label={`${product.name} visual artwork`}
    >
      {product.artworkVariant === 'waveform' && (
        <svg viewBox="0 0 200 140" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="140" fill="#111111" />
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
                fill={idx % 2 === 0 ? '#FFFFFF' : '#777777'}
              />
            );
          })}
        </svg>
      )}

      {product.artworkVariant === 'grid' && (
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="200" fill="#0D0D0D" />
          <g stroke="#252525" strokeWidth="1">
            <line x1="50" y1="0" x2="50" y2="200" />
            <line x1="100" y1="0" x2="100" y2="200" />
            <line x1="150" y1="0" x2="150" y2="200" />
            <line x1="0" y1="50" x2="200" y2="50" />
            <line x1="0" y1="100" x2="200" y2="100" />
            <line x1="0" y1="150" x2="200" y2="150" />
          </g>
          <rect x="50" y="50" width="50" height="50" fill="#FFFFFF" />
          <rect x="100" y="100" width="50" height="50" fill="#777777" />
          <circle cx="125" cy="75" r="20" stroke="#FFFFFF" strokeWidth="2" fill="none" />
        </svg>
      )}

      {product.artworkVariant === 'monolith' && (
        <svg viewBox="0 0 200 200" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="200" fill="#0D0D0D" />
          <polygon points="100,28 164,65 164,135 100,172 36,135 36,65" fill="#252525" />
          <polygon points="100,28 164,65 100,102 36,65" fill="#E5E5E5" />
          <polygon points="100,102 164,65 164,135 100,172" fill="#888888" />
          <polygon points="36,65 100,102 100,172 36,135" fill="#171717" />
        </svg>
      )}

      {product.artworkVariant === 'wireframe' && (
        <svg viewBox="0 0 200 160" className="h-full w-full" aria-hidden="true">
          <rect width="200" height="160" fill="#0D0D0D" />
          <ellipse cx="100" cy="80" rx="54" ry="54" stroke="#2A2A2A" strokeWidth="1" fill="none" />
          <ellipse cx="100" cy="80" rx="54" ry="20" stroke="#888888" strokeWidth="1.2" fill="none" />
          <ellipse cx="100" cy="80" rx="20" ry="54" stroke="#FFFFFF" strokeWidth="1.2" fill="none" />
          <line x1="46" y1="80" x2="154" y2="80" stroke="#777777" strokeWidth="1" />
          <line x1="100" y1="26" x2="100" y2="134" stroke="#777777" strokeWidth="1" />
        </svg>
      )}

      {(product.artworkVariant === 'typography' || product.artworkVariant === 'image') && (
        <div className="flex h-full w-full flex-col justify-between bg-[#141414] p-4 text-left">
          <div className="flex items-center justify-between">
            <span className="h-1.5 w-8 rounded-full bg-white/70" />
            <span className="text-[10px] font-medium text-[#888888]">{product.subCategory}</span>
          </div>
          <div className="my-auto py-2">
            <svg viewBox="0 0 120 48" className="w-full opacity-35" aria-hidden="true">
              <circle cx="24" cy="24" r="18" stroke="#FFFFFF" strokeWidth="1" fill="none" />
              <rect x="48" y="6" width="36" height="36" stroke="#888888" strokeWidth="1" fill="none" />
              <line x1="12" y1="24" x2="108" y2="24" stroke="#555555" strokeWidth="0.75" />
            </svg>
          </div>
          <div>
            <p className="text-sm font-semibold leading-snug tracking-[-0.01em] text-white line-clamp-2">
              {product.name}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};
