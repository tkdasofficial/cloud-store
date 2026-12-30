import React, { useEffect, useState } from 'react';
import type { Product } from '../types/store';
import { DriveMediaImage } from './DriveMediaImage';

export interface StudioPalette {
  from: string;
  via: string;
  to: string;
  glow: string;
  ambient: string;
  accent: string;
}

const STUDIO_PALETTES: StudioPalette[] = [
  // Ocean Sapphire
  {
    from: '#0A84FF',
    via: '#0055D4',
    to: '#08266E',
    glow: 'rgba(90, 200, 250, 0.55)',
    ambient: 'rgba(10, 132, 255, 0.28)',
    accent: '#7AD7FF',
  },
  // Sunset Coral
  {
    from: '#FF6B4A',
    via: '#E83B5E',
    to: '#6B133A',
    glow: 'rgba(255, 190, 130, 0.55)',
    ambient: 'rgba(255, 90, 95, 0.28)',
    accent: '#FFD08A',
  },
  // Emerald Mint
  {
    from: '#30D158',
    via: '#0B8F5F',
    to: '#063B2C',
    glow: 'rgba(140, 255, 200, 0.5)',
    ambient: 'rgba(48, 209, 88, 0.26)',
    accent: '#A4F5D1',
  },
  // Royal Indigo
  {
    from: '#6D6AFF',
    via: '#4530C9',
    to: '#1A1154',
    glow: 'rgba(180, 175, 255, 0.52)',
    ambient: 'rgba(94, 92, 230, 0.28)',
    accent: '#C9C6FF',
  },
  // Amber Gold
  {
    from: '#FFB340',
    via: '#E66E00',
    to: '#5E2700',
    glow: 'rgba(255, 230, 140, 0.55)',
    ambient: 'rgba(255, 159, 10, 0.26)',
    accent: '#FFE59B',
  },
  // Lagoon Teal
  {
    from: '#2AC9DE',
    via: '#007C9E',
    to: '#043247',
    glow: 'rgba(150, 240, 255, 0.5)',
    ambient: 'rgba(42, 201, 222, 0.26)',
    accent: '#A8F0FF',
  },
  // Electric Orchid
  {
    from: '#D95BFF',
    via: '#8F24C7',
    to: '#3B095B',
    glow: 'rgba(240, 170, 255, 0.52)',
    ambient: 'rgba(191, 90, 242, 0.28)',
    accent: '#F1C1FF',
  },
  // Graphite Titanium
  {
    from: '#525866',
    via: '#2A2F3A',
    to: '#111318',
    glow: 'rgba(170, 190, 220, 0.35)',
    ambient: 'rgba(100, 116, 139, 0.28)',
    accent: '#D1D9E6',
  },
  // Crimson Berry
  {
    from: '#FF4567',
    via: '#B81448',
    to: '#4A0821',
    glow: 'rgba(255, 165, 185, 0.5)',
    ambient: 'rgba(255, 55, 95, 0.28)',
    accent: '#FFC2CF',
  },
  // Forest Cyan
  {
    from: '#00BFA5',
    via: '#00697A',
    to: '#052A36',
    glow: 'rgba(130, 255, 232, 0.48)',
    ambient: 'rgba(0, 191, 165, 0.26)',
    accent: '#A3F7E8',
  },
];

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function getProductStudioPalette(name: string): StudioPalette {
  return STUDIO_PALETTES[hashString(name || 'HEAVEN') % STUDIO_PALETTES.length];
}

interface ProductArtworkProps {
  product: Pick<Product, 'name' | 'category' | 'artworkUrl' | 'artworkVariant' | 'subCategory'>;
  className?: string;
  aspect?: 'square' | 'landscape' | 'portrait' | 'wide' | 'none';
  compact?: boolean;
  priority?: boolean;
}

const StudioEmblem: React.FC<{
  variant: Product['artworkVariant'];
  accent: string;
  seed: number;
  isCompact: boolean;
}> = ({ variant, accent, seed, isCompact }) => {
  const mode =
    variant === 'waveform' ||
    variant === 'grid' ||
    variant === 'monolith' ||
    variant === 'wireframe'
      ? variant
      : (['monolith', 'waveform', 'grid', 'wireframe'] as const)[seed % 4];

  const svgClass = isCompact ? 'h-[62%] w-[62%] drop-shadow-[0_6px_14px_rgba(0,0,0,0.28)]' : 'h-[48%] w-[48%] drop-shadow-[0_14px_30px_rgba(0,0,0,0.32)]';

  if (mode === 'waveform') {
    const heights = [40, 68, 96, 56, 114, 78, 92, 46];
    return (
      <svg viewBox="0 0 160 160" className={svgClass} aria-hidden="true">
        {heights.map((h, i) => (
          <rect
            key={i}
            x={16 + i * 17}
            y={(160 - h) / 2}
            width="10"
            height={h}
            rx="5"
            fill={i % 2 === 0 ? '#FFFFFF' : accent}
            fillOpacity={i === 4 ? 1 : i % 2 === 0 ? 0.92 : 0.78}
          />
        ))}
      </svg>
    );
  }

  if (mode === 'grid') {
    return (
      <svg viewBox="0 0 160 160" className={svgClass} aria-hidden="true">
        <rect x="22" y="22" width="52" height="52" rx="16" fill="#FFFFFF" fillOpacity="0.96" />
        <rect x="86" y="22" width="52" height="52" rx="26" fill={accent} fillOpacity="0.86" />
        <rect x="22" y="86" width="52" height="52" rx="26" fill="#FFFFFF" fillOpacity="0.32" />
        <rect x="86" y="86" width="52" height="52" rx="16" fill="#FFFFFF" fillOpacity="0.72" />
      </svg>
    );
  }

  if (mode === 'wireframe') {
    return (
      <svg viewBox="0 0 160 160" className={svgClass} aria-hidden="true">
        <defs>
          <linearGradient id={`orb-${seed}`} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.96" />
            <stop offset="100%" stopColor={accent} stopOpacity="0.45" />
          </linearGradient>
        </defs>
        <circle cx="80" cy="80" r="52" fill={`url(#orb-${seed})`} fillOpacity="0.28" stroke="#FFFFFF" strokeWidth="4" strokeOpacity="0.85" />
        <ellipse cx="80" cy="80" rx="52" ry="20" fill="none" stroke="#FFFFFF" strokeWidth="3.5" strokeOpacity="0.9" />
        <ellipse cx="80" cy="80" rx="20" ry="52" fill="none" stroke={accent} strokeWidth="3.5" strokeOpacity="0.9" />
        <circle cx="80" cy="80" r="10" fill="#FFFFFF" />
      </svg>
    );
  }

  // monolith (faceted 3D translucent crystal cube)
  return (
    <svg viewBox="0 0 160 160" className={svgClass} aria-hidden="true">
      <polygon points="80,18 136,50 80,82 24,50" fill="#FFFFFF" fillOpacity="0.98" />
      <polygon points="80,82 136,50 136,112 80,144" fill={accent} fillOpacity="0.72" />
      <polygon points="24,50 80,82 80,144 24,112" fill="#FFFFFF" fillOpacity="0.38" />
      <line x1="80" y1="18" x2="80" y2="82" stroke="#FFFFFF" strokeWidth="1.5" strokeOpacity="0.45" />
    </svg>
  );
};

export const ProductArtwork: React.FC<ProductArtworkProps> = ({
  product,
  className = '',
  aspect = 'square',
  compact = false,
  priority = false,
}) => {
  const [imgError, setImgError] = useState(false);

  useEffect(() => {
    setImgError(false);
  }, [product.artworkUrl]);

  const aspectClass =
    aspect === 'none'
      ? ''
      : aspect === 'landscape'
      ? 'aspect-[4/3]'
      : aspect === 'wide'
      ? 'aspect-[16/9]'
      : aspect === 'portrait'
      ? 'aspect-[3/4]'
      : 'aspect-square';

  const dimensions =
    aspect === 'landscape'
      ? { width: 800, height: 600 }
      : aspect === 'wide' || aspect === 'none'
      ? { width: 960, height: 540 }
      : aspect === 'portrait'
      ? { width: 600, height: 800 }
      : compact
      ? { width: 128, height: 128 }
      : { width: 512, height: 512 };

  if (product.artworkUrl && !imgError) {
    return (
      <div
        className={`relative overflow-hidden bg-[#F2F2F7] dark:bg-[#1C1C1E] ${aspectClass} ${className}`}
      >
        <DriveMediaImage
          src={product.artworkUrl}
          alt={`${product.name} artwork`}
          width={dimensions.width}
          height={dimensions.height}
          referrerPolicy="no-referrer"
          loading={priority ? 'eager' : 'lazy'}
          decoding={priority ? 'sync' : 'async'}
          fetchPriority={priority ? 'high' : undefined}
          onError={() => setImgError(true)}
          className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.04]"
        />
      </div>
    );
  }

  const seed = hashString(product.name || 'HEAVEN');
  const palette = getProductStudioPalette(product.name || 'HEAVEN');

  return (
    <div
      className={`relative flex items-center justify-center overflow-hidden ${aspectClass} ${className}`}
      style={{
        background: `linear-gradient(145deg, ${palette.from} 0%, ${palette.via} 52%, ${palette.to} 100%)`,
      }}
      aria-label={`${product.name} visual artwork`}
    >
      {/* Ambient studio light bloom */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -right-[18%] -top-[22%] h-[78%] w-[78%] rounded-full blur-2xl"
        style={{ background: palette.glow, opacity: compact ? 0.52 : 0.44 }}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-[28%] -left-[22%] h-[72%] w-[72%] rounded-full blur-2xl"
        style={{ background: palette.accent, opacity: 0.25 }}
      />

      {/* Crisp iOS top specular glass sheen */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'linear-gradient(180deg, rgba(255,255,255,0.24) 0%, rgba(255,255,255,0.04) 38%, rgba(0,0,0,0.16) 100%)',
        }}
      />

      {/* Subtle architectural concentric ring for editorial banners */}
      {!compact && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute h-[135%] w-[135%] rounded-full border border-white/10"
        />
      )}

      {/* Layered translucent emblem */}
      <div className="relative z-10 flex h-full w-full items-center justify-center">
        <StudioEmblem
          variant={product.artworkVariant}
          accent={palette.accent}
          seed={seed}
          isCompact={compact}
        />
      </div>

      {/* Subtle inner glass border */}
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 rounded-[inherit] ring-1 ring-inset ring-white/20"
      />
    </div>
  );
};
