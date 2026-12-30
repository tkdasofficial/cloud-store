import React, { useEffect, useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, ChevronDown, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
import { ProductCard } from '../components/ProductCard';
import { PublicFooter } from '../components/PublicFooter';
import { CatalogStatePlaceholder } from '../components/StorePrimitives';
import {
  computeProductRankScore,
  filterAndSortCategoryProducts,
  getCategoryFilterOptions,
  getProductReleaseTimestamp,
  isCollectionFilter,
  matchesCategoryFilter,
  resolveFilterNameFromSlug,
  slugifyFilterName,
} from '../utils/catalogFilters';
import type { ProductCategory } from '../types/store';

interface CategoryFilterPageProps {
  category: ProductCategory;
  filterSlug: string;
}

type PricingMode = 'all' | 'free' | 'paid';
type ActivePicker = 'pricing' | 'categories' | null;

const CATEGORY_NOUN_PLURAL: Record<ProductCategory, string> = {
  apps: 'apps',
  games: 'games',
  books: 'books',
  assets: 'assets',
};

export const CategoryFilterPage: React.FC<CategoryFilterPageProps> = ({
  category,
  filterSlug,
}) => {
  const {
    publishedProducts,
    downloads,
    purchases,
    catalogLoading,
    catalogError,
    reloadCatalog,
    categoryConfig,
    goBack,
    navigate,
  } = useStore();

  const [pricingMode, setPricingMode] = useState<PricingMode>('all');
  const [selectedSubCategory, setSelectedSubCategory] = useState<string>('all');
  const [newOnly, setNewOnly] = useState<boolean>(false);
  const [activePicker, setActivePicker] = useState<ActivePicker>(null);

  const isTopCharts = slugifyFilterName(filterSlug) === 'top-charts';

  useEffect(() => {
    setPricingMode('all');
    setSelectedSubCategory('all');
    setNewOnly(false);
    setActivePicker(null);
  }, [category, filterSlug]);

  useEffect(() => {
    if (!activePicker) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActivePicker(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activePicker]);

  const filterOptions = useMemo(
    () => getCategoryFilterOptions(category, publishedProducts, categoryConfig[category] ?? []),
    [category, publishedProducts, categoryConfig]
  );

  const filterTitle = useMemo(
    () => resolveFilterNameFromSlug(filterSlug, filterOptions),
    [filterSlug, filterOptions]
  );

  const subCategoryOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    for (const opt of filterOptions) {
      const clean = opt.trim();
      const key = clean.toLowerCase();
      if (!clean || isCollectionFilter(clean) || seen.has(key)) continue;
      seen.add(key);
      list.push(clean);
    }
    return list;
  }, [filterOptions]);

  const items = useMemo(() => {
    let list = filterAndSortCategoryProducts(
      publishedProducts,
      category,
      filterTitle,
      downloads,
      purchases
    );

    if (isTopCharts) {
      if (pricingMode === 'free') {
        list = list.filter((p) => p.priceCents <= 0);
      } else if (pricingMode === 'paid') {
        list = list.filter((p) => p.priceCents > 0);
      }

      if (selectedSubCategory !== 'all') {
        list = list.filter((p) => matchesCategoryFilter(p, selectedSubCategory));
      }

      if (newOnly) {
        list = [...list].sort(
          (a, b) => getProductReleaseTimestamp(b) - getProductReleaseTimestamp(a)
        );
      } else {
        list = [...list].sort((a, b) => {
          const diff =
            computeProductRankScore(b, downloads, purchases) -
            computeProductRankScore(a, downloads, purchases);
          if (diff !== 0) return diff;
          return getProductReleaseTimestamp(b) - getProductReleaseTimestamp(a);
        });
      }
    }

    return list;
  }, [
    publishedProducts,
    category,
    filterTitle,
    downloads,
    purchases,
    isTopCharts,
    pricingMode,
    selectedSubCategory,
    newOnly,
  ]);

  const hasTopChartOverrides =
    pricingMode !== 'all' || selectedSubCategory !== 'all' || newOnly;

  const pricingLabel =
    pricingMode === 'free' ? 'Free' : pricingMode === 'paid' ? 'Paid' : 'All';

  const pickerConfig = useMemo(() => {
    if (!activePicker) return null;
    if (activePicker === 'pricing') {
      return {
        title: 'Price',
        options: [
          {
            id: 'all',
            label: 'All',
            selected: pricingMode === 'all',
            onSelect: () => setPricingMode('all'),
          },
          {
            id: 'free',
            label: 'Free',
            selected: pricingMode === 'free',
            onSelect: () => setPricingMode('free'),
          },
          {
            id: 'paid',
            label: 'Paid',
            selected: pricingMode === 'paid',
            onSelect: () => setPricingMode('paid'),
          },
        ],
      };
    }
    return {
      title: 'Categories',
      options: [
        {
          id: 'all',
          label: 'All Categories',
          selected: selectedSubCategory === 'all',
          onSelect: () => setSelectedSubCategory('all'),
        },
        ...subCategoryOptions.map((cat) => ({
          id: cat,
          label: cat,
          selected: selectedSubCategory.toLowerCase() === cat.toLowerCase(),
          onSelect: () => setSelectedSubCategory(cat),
        })),
      ],
    };
  }, [activePicker, pricingMode, selectedSubCategory, subCategoryOptions]);

  const nounPlural = CATEGORY_NOUN_PLURAL[category];

  return (
    <div className="min-h-screen bg-white text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader
        title={filterTitle}
        onBack={() => goBack({ preferTarget: `/${category}` })}
        backAriaLabel={`Back to ${category}`}
        hideDefaultActions
      />

      <main className="mx-auto max-w-[1200px] px-4 pb-8 pt-3 sm:px-6 sm:pt-4 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-2 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
          <ol className="flex items-center gap-1.5">
            <li>
              <a
                href="/"
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  navigate('/');
                }}
                className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
              >
                Home
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <a
                href={`/${category}`}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  navigate(`/${category}`);
                }}
                className="capitalize transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
              >
                {category === 'books' ? 'eBooks' : category === 'assets' ? 'Digital Assets' : category}
              </a>
            </li>
            <li aria-hidden="true">/</li>
            <li>
              <span aria-current="page" className="font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                {filterTitle}
              </span>
            </li>
          </ol>
        </nav>

        <h1 className="mb-3 font-display text-[22px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7] sm:text-[26px]">
          {filterTitle}
        </h1>

        {isTopCharts && (
          <div
            role="toolbar"
            aria-label="Top Charts filters"
            className="mb-3 flex flex-nowrap items-center gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            <button
              type="button"
              onClick={() => setActivePicker('pricing')}
              aria-expanded={activePicker === 'pricing'}
              className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
                pricingMode !== 'all'
                  ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                  : 'bg-black/[0.05] text-[#1D1D1F] hover:bg-black/[0.09] dark:bg-white/[0.1] dark:text-[#F5F5F7] dark:hover:bg-white/[0.16]'
              }`}
            >
              <span>{pricingLabel}</span>
              <ChevronDown className="h-3.5 w-3.5 opacity-80" strokeWidth={2.2} />
            </button>

            {subCategoryOptions.length > 0 && (
              <button
                type="button"
                onClick={() => setActivePicker('categories')}
                aria-expanded={activePicker === 'categories'}
                className={`inline-flex h-[34px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
                  selectedSubCategory !== 'all'
                    ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                    : 'bg-black/[0.05] text-[#1D1D1F] hover:bg-black/[0.09] dark:bg-white/[0.1] dark:text-[#F5F5F7] dark:hover:bg-white/[0.16]'
                }`}
              >
                <span>{selectedSubCategory !== 'all' ? selectedSubCategory : 'Categories'}</span>
                <ChevronDown className="h-3.5 w-3.5 opacity-80" strokeWidth={2.2} />
              </button>
            )}

            <button
              type="button"
              aria-pressed={newOnly}
              onClick={() => setNewOnly((prev) => !prev)}
              className={`inline-flex h-[34px] shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[13px] font-semibold transition-colors ${
                newOnly
                  ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                  : 'bg-black/[0.05] text-[#1D1D1F] hover:bg-black/[0.09] dark:bg-white/[0.1] dark:text-[#F5F5F7] dark:hover:bg-white/[0.16]'
              }`}
            >
              New
            </button>
          </div>
        )}

        {catalogLoading ? (
          <CatalogStatePlaceholder mode="loading" title={`Loading ${filterTitle}`} />
        ) : catalogError ? (
          <CatalogStatePlaceholder
            mode="error"
            title={`Unable to load ${nounPlural}`}
            description={catalogError}
            actionLabel="Retry"
            onAction={reloadCatalog}
          />
        ) : items.length === 0 ? (
          <CatalogStatePlaceholder
            mode="empty"
            title={`No ${nounPlural} in ${filterTitle}`}
            description={
              isTopCharts && hasTopChartOverrides
                ? 'No items match your selected filter options.'
                : `There are no published ${nounPlural} in this category yet.`
            }
            actionLabel={isTopCharts && hasTopChartOverrides ? 'Reset Filters' : undefined}
            onAction={
              isTopCharts && hasTopChartOverrides
                ? () => {
                    setPricingMode('all');
                    setSelectedSubCategory('all');
                    setNewOnly(false);
                  }
                : undefined
            }
          />
        ) : (
          <div className="flex flex-col">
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

      <AnimatePresence>
        {pickerConfig && (
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`Filter by ${pickerConfig.title}`}
            onClick={() => setActivePicker(null)}
            className="fixed inset-0 z-50 flex items-end justify-center bg-black/50 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
          >
            <motion.div
              initial={{ opacity: 0, y: 24, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 16, scale: 0.98 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-t-[28px] border border-black/[0.08] bg-white px-5 pb-8 pt-3 dark:border-white/[0.1] dark:bg-[#1C1C1E] sm:rounded-[28px] sm:py-5"
            >
              <div
                aria-hidden="true"
                className="mx-auto mb-3 h-1 w-10 rounded-full bg-black/[0.16] dark:bg-white/[0.2] sm:hidden"
              />
              <div className="flex items-center justify-between pb-3">
                <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {pickerConfig.title}
                </h2>
                <button
                  type="button"
                  onClick={() => setActivePicker(null)}
                  aria-label="Close filter menu"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-black/[0.05] text-[#515154] transition-colors hover:bg-black/[0.09] hover:text-[#1D1D1F] dark:bg-white/[0.1] dark:text-[#A1A1A6] dark:hover:bg-white/[0.16] dark:hover:text-[#F5F5F7]"
                >
                  <X className="h-4 w-4" strokeWidth={2} />
                </button>
              </div>

              <div className="max-h-[58vh] space-y-1.5 overflow-y-auto pt-1 no-scrollbar">
                {pickerConfig.options.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      opt.onSelect();
                      setActivePicker(null);
                    }}
                    className={`flex min-h-[46px] w-full items-center justify-between rounded-full px-4 text-left text-[13.5px] font-semibold transition-colors ${
                      opt.selected
                        ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                        : 'bg-black/[0.045] text-[#1D1D1F] hover:bg-black/[0.08] dark:bg-white/[0.08] dark:text-[#F5F5F7] dark:hover:bg-white/[0.14]'
                    }`}
                  >
                    <span>{opt.label}</span>
                    {opt.selected && <Check className="h-4 w-4 shrink-0" strokeWidth={2.3} />}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
