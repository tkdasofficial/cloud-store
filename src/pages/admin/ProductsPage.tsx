import React, { useMemo, useState } from 'react';
import { Archive, Edit3, Eye, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product, ProductCategory, PublishStatus } from '../../types/store';
import { formatPrice, normalizeSupportedPlatforms, validatePublishReadiness } from '../../utils/catalog';
import { ProductArtwork } from '../../components/ProductArtwork';
import {
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
  formatShortDate,
} from './AdminShared';

const STATUS_TABS: Array<{ id: 'all' | PublishStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'published', label: 'Published' },
  { id: 'draft', label: 'Drafts' },
  { id: 'review', label: 'Review' },
  { id: 'unpublished', label: 'Unpublished' },
  { id: 'archived', label: 'Archived' },
];

export const ProductsPage: React.FC = () => {
  const {
    products,
    catalogLoading,
    setProductStatus,
    deleteProduct,
    navigate,
    showToast,
  } = useStore();

  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductCategory>('all');
  const [subCategoryFilter, setSubCategoryFilter] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [previewProduct, setPreviewProduct] = useState<Product | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);

  const subCategories = useMemo(() => {
    const set = new Set<string>();
    for (const p of products) {
      if (typeFilter !== 'all' && p.category !== typeFilter) continue;
      if (p.subCategory) set.add(p.subCategory);
    }
    return Array.from(set).sort();
  }, [products, typeFilter]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return products.filter((p) => {
      if (statusFilter !== 'all' && p.status !== statusFilter) return false;
      if (typeFilter !== 'all' && p.category !== typeFilter) return false;
      if (subCategoryFilter !== 'all' && p.subCategory !== subCategoryFilter) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.developerOrAuthor.toLowerCase().includes(q) ||
        p.subCategory.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q)
      );
    });
  }, [products, searchQuery, statusFilter, subCategoryFilter, typeFilter]);

  const handleStatusChange = async (product: Product, next: PublishStatus) => {
    if (next === 'published') {
      const check = validatePublishReadiness(product);
      if (!check.ready) {
        showToast(check.errors[0]);
        return;
      }
      if (!product.downloadAvailable) {
        showToast('Upload a release package before publishing.');
        return;
      }
    }
    setBusyId(product.id);
    const res = await setProductStatus(product.id, next);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error || 'Could not update listing status.');
      return;
    }
    showToast(`${product.name} marked as ${next}.`);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await deleteProduct(deleteTarget.id);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error || 'Failed to delete product.');
      return;
    }
    showToast(`Deleted ${deleteTarget.name}.`);
    setDeleteTarget(null);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Products"
        subtitle={`${products.length} catalog listings synced with Supabase & Google Drive.`}
        action={
          <button
            type="button"
            onClick={() => navigate('/admin/products/new')}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        }
      />

      {/* Status Filter Row */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {STATUS_TABS.map((tab) => {
          const active = statusFilter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-4 text-[12px] font-semibold transition-colors ${
                active
                  ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                  : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Search + Type & Category Selects */}
      <AdminFilterBar
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search name, developer, slug..."
      >
        <select
          aria-label="Filter by product type"
          value={typeFilter}
          onChange={(e) => {
            setTypeFilter(e.target.value as 'all' | ProductCategory);
            setSubCategoryFilter('all');
          }}
          className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:focus:border-white"
        >
          <option value="all">All Types</option>
          <option value="apps">Apps</option>
          <option value="games">Games</option>
          <option value="books">Books</option>
          <option value="assets">Assets</option>
        </select>

        <select
          aria-label="Filter by category"
          value={subCategoryFilter}
          onChange={(e) => setSubCategoryFilter(e.target.value)}
          className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#141414] dark:text-white dark:focus:border-white"
        >
          <option value="all">All Categories</option>
          {subCategories.map((sub) => (
            <option key={sub} value={sub}>
              {sub}
            </option>
          ))}
        </select>
      </AdminFilterBar>

      {catalogLoading ? (
        <AdminLoadingState label="Loading product catalog..." />
      ) : filteredProducts.length === 0 ? (
        <AdminEmptyState
          title="No matching products"
          description="Try clearing search filters or create a new listing."
          action={
            <button
              type="button"
              onClick={() => navigate('/admin/products/new')}
              className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              Create Product
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filteredProducts.map((product) => {
            const busy = busyId === product.id;
            return (
              <article
                key={product.id}
                className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="h-13 w-13 shrink-0 overflow-hidden rounded-[14px] bg-[#F5F5F5] dark:bg-[#1E1E1E]">
                    <ProductArtwork product={product} aspect="square" className="h-full w-full" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-[14px] font-bold text-[#090909] dark:text-white">
                        {product.name}
                      </h2>
                      <AdminStatusBadge
                        label={product.status}
                        emphasis={product.status === 'published' ? 'solid' : 'subtle'}
                      />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[#525252] dark:text-[#B3B3B3]">
                      <span className="capitalize">{product.category}</span> · {product.subCategory} ·{' '}
                      <span className="font-mono-tabular">v{product.version}</span> ·{' '}
                      <span className="font-semibold text-[#090909] dark:text-white">
                        {formatPrice(product.priceCents)}
                      </span>
                    </p>
                    <p className="mt-0.5 truncate text-[11px] text-[#737373] dark:text-[#808080]">
                      {product.downloadAvailable
                        ? `Package: ${product.fileName || 'Uploaded'} (${product.downloadSize})`
                        : 'No package binary uploaded'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewProduct(product)}
                    aria-label={`Preview ${product.name}`}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#F5F5F5] px-3.5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Preview</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => navigate(`/admin/products/${product.id}/edit`)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>

                  {product.status === 'published' ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(product, 'unpublished')}
                      className="min-h-[38px] rounded-full border border-[#E5E5E5] px-3.5 text-[12px] font-semibold text-[#525252] hover:bg-[#F5F5F5] disabled:opacity-50 dark:border-[#242424] dark:text-[#B3B3B3] dark:hover:bg-[#262626]"
                    >
                      Unpublish
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleStatusChange(product, 'published')}
                      className="min-h-[38px] rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                    >
                      Publish
                    </button>
                  )}

                  {product.status === 'archived' ? (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Restore ${product.name}`}
                      onClick={() => handleStatusChange(product, 'draft')}
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#EBEBEB] text-[#090909] hover:bg-[#DCDCDC] dark:bg-[#262626] dark:text-white"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Archive ${product.name}`}
                      onClick={() => handleStatusChange(product, 'archived')}
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-[#B3B3B3]"
                    >
                      <Archive className="h-3.5 w-3.5" />
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Delete ${product.name}`}
                    onClick={() => setDeleteTarget(product)}
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#090909] hover:bg-[#EBEBEB] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Product Preview Sheet */}
      <AdminDrawerModal
        open={Boolean(previewProduct)}
        title={previewProduct?.name || ''}
        subtitle={
          previewProduct
            ? `${previewProduct.category} · ${previewProduct.subCategory} · v${previewProduct.version}`
            : ''
        }
        onClose={() => setPreviewProduct(null)}
      >
        {previewProduct && (
          <div className="space-y-4">
            <div className="flex items-center gap-3.5">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[18px] bg-[#F5F5F5] dark:bg-[#1E1E1E]">
                <ProductArtwork
                  product={previewProduct}
                  aspect="square"
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <AdminStatusBadge label={previewProduct.status} emphasis="solid" />
                  <span className="font-mono-tabular rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
                    {formatPrice(previewProduct.priceCents)}
                  </span>
                </div>
                <p className="mt-1 text-[12px] text-[#737373] dark:text-[#808080]">
                  {previewProduct.developerOrAuthor} · {previewProduct.publisherInfo}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#737373] dark:text-[#808080]">
                Short Description
              </p>
              <p className="mt-1 text-[13px] text-[#090909] dark:text-white">
                {previewProduct.shortDescription || '—'}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#737373] dark:text-[#808080]">
                About
              </p>
              <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                {previewProduct.about || '—'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 rounded-[20px] bg-[#F5F5F5] p-4 text-[12px] dark:bg-[#1E1E1E]">
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Formats</p>
                <p className="mt-0.5 font-semibold">{previewProduct.formats.join(', ') || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Platforms</p>
                <p className="mt-0.5 font-semibold">
                  {normalizeSupportedPlatforms(previewProduct.platforms).join(', ') || '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Package</p>
                <p className="font-mono-tabular mt-0.5 truncate font-semibold">
                  {previewProduct.fileName || 'None uploaded'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Updated</p>
                <p className="font-mono-tabular mt-0.5 font-semibold">
                  {formatShortDate(previewProduct.updatedAt)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => {
                  const id = previewProduct.id;
                  setPreviewProduct(null);
                  navigate(`/product/${id}`);
                }}
                className="min-h-[40px] rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white"
              >
                Open Store Listing
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = previewProduct.id;
                  setPreviewProduct(null);
                  navigate(`/admin/products/${id}/edit`);
                }}
                className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
              >
                Open 8-Step Editor
              </button>
            </div>
          </div>
        )}
      </AdminDrawerModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name}"?`}
        description="This permanently removes the product from Supabase along with its Google Drive folder and artwork. This action cannot be undone."
        confirmLabel="Delete Product"
        busy={busyId !== null}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
