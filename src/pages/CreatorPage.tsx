import React, { useMemo } from 'react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
import { ProductCard } from '../components/ProductCard';
import { PublicFooter } from '../components/PublicFooter';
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

  const roleLabel = kind === 'author' ? 'Author' : 'Developer';
  const parentPath = kind === 'author' ? '/books' : '/apps';
  const parentLabel = kind === 'author' ? 'eBooks' : 'Apps';

  const onLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <div className="min-h-screen bg-white text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader
        title={displayName}
        onBack={() => goBack({ preferTarget: parentPath })}
        backAriaLabel={`Back to ${parentLabel}`}
        hideDefaultActions
      />

      <main className="mx-auto max-w-[1200px] px-4 pt-5 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-4 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
          <ol className="flex items-center gap-1.5">
            <li>
              <a
                href="/"
                onClick={(e) => onLinkClick(e, '/')}
                className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
              >
                Home
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <a
                href={parentPath}
                onClick={(e) => onLinkClick(e, parentPath)}
                className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
              >
                {parentLabel}
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <span aria-current="page" className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                {displayName}
              </span>
            </li>
          </ol>
        </nav>

        <header className="mb-6">
          <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-[#0071E3] dark:text-[#0A84FF]">
            {roleLabel}
          </p>
          <h1 className="mt-1 font-display text-[26px] font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[32px]">
            {displayName}
          </h1>
          <p className="mt-1.5 text-[14.5px] text-[#6E6E73] dark:text-[#98989D]">
            Published releases by {displayName} available to download on Cloud Store by HEAVEN.
          </p>
        </header>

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

      <PublicFooter />
    </div>
  );
};

export default CreatorPage;
