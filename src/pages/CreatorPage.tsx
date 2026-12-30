import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
import { ProductCard } from '../components/ProductCard';
import { CatalogStatePlaceholder } from '../components/StorePrimitives';
import { slugifySegment } from '../utils/productUrl';

interface CreatorPageProps {
  kind: 'developer' | 'author';
  slug: string;
}

export const CreatorPage: React.FC<CreatorPageProps> = ({ kind, slug }) => {
  const { publishedProducts, catalogLoading, goBack, navigate } = useStore();

  const items = useMemo(
    () => publishedProducts.filter((p) => slugifySegment(p.developerOrAuthor) === slug),
    [publishedProducts, slug]
  );

  const displayName =
    items[0]?.developerOrAuthor ||
    slug
      .split('-')
      .filter(Boolean)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');

  const parentPath = kind === 'author' ? '/books' : '/apps';
  const parentLabel = kind === 'author' ? 'eBooks' : 'Apps';

  return (
    <div className="min-h-screen bg-white text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader
        title={displayName}
        onBack={() => goBack({ preferTarget: parentPath })}
        backAriaLabel={`Back to ${parentLabel}`}
        hideDefaultActions
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-16 pt-3 sm:px-6 sm:pt-4 lg:px-8">
        <h1 className="sr-only">{displayName}</h1>

        {catalogLoading ? (
          <CatalogStatePlaceholder mode="loading" title={`Loading releases by ${displayName}`} />
        ) : items.length === 0 ? (
          <CatalogStatePlaceholder
            mode="empty"
            title="No published releases found"
            description={`There are currently no published listings by ${displayName}.`}
            actionLabel="Browse Cloud Store"
            onAction={() => navigate('/')}
          />
        ) : (
          <div className="grid grid-cols-1 gap-x-8 md:grid-cols-2 lg:grid-cols-3">
            {items.map((product, idx) => (
              <ProductCard
                key={product.id}
                product={product}
                variant="app-row"
                showDivider={idx < items.length - 1}
              />
            ))}
          </div>
        )}
      </main>
    </div>
  );
};

export default CreatorPage;
