import React, { useMemo, useState } from 'react';
import { Archive, Edit3, Eye, Globe, GlobeLock, Plus, RotateCcw, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type { Product, ProductCategory, PublishStatus } from '../../types/store';
import { formatPrice, normalizeSupportedPlatforms, validatePublishReadiness } from '../../utils/catalog';
import { ProductArtwork } from '../../components/ProductArtwork';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminSegmentedTabs,
  AdminStatusBadge,
  AdminSurface,
  formatShortDate,
} from './AdminShared';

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

  const statusTabs = useMemo(
    () => [
      { id: 'all' as const, label: 'All', count: products.length },
      {
        id: 'published' as const,
        label: 'Published',
        count: products.filter((p) => p.status === 'published').length,
      },
      {
        id: 'draft' as const,
        label: 'Drafts',
        count: products.filter((p) => p.status === 'draft').length,
      },
      {
        id: 'review' as const,
        label: 'Review',
        count: products.filter((p) => p.status === 'review').length,
      },
      {
        id: 'unpublished' as const,
        label: 'Unpublished',
        count: products.filter((p) => p.status === 'unpublished').length,
      },
      {
        id: 'archived' as const,
        label: 'Archived',
        count: products.filter((p) => p.status === 'archived').length,
      },
    ],
    [products]
  );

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
        subtitle="Manage catalog listings, binaries, and publication state."
        action={
          <button
            type="button"
            onClick={() => navigate('/admin/products/new')}
            className={ADMIN_BTN_PRIMARY}
          >
            <Plus className="h-4 w-4" />
            <span>Add Product</span>
          </button>
        }
      />

      <div className="space-y-3">
        <AdminSegmentedTabs
          layoutId="products-status-tab"
          items={statusTabs}
          value={statusFilter}
          onChange={setStatusFilter}
        />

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
            className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#121212] dark:text-white dark:focus:border-white"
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
            className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#121212] dark:text-white dark:focus:border-white"
          >
            <option value="all">All Categories</option>
            {subCategories.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
        </AdminFilterBar>
      </div>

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
              className={ADMIN_BTN_PRIMARY}
            >
              Create Product
            </button>
          }
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
            {filteredProducts.map((product) => {
              const busy = busyId === product.id;
              return (
                <article
                  key={product.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="h-11 w-11 shrink-0 overflow-hidden rounded-[12px] bg-[#F2F2F2] dark:bg-[#1E1E1E]">
                      <ProductArtwork product={product} aspect="square" className="h-full w-full" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="truncate text-[14px] font-bold text-[#090909] dark:text-white">
                          {product.name}
                        </h2>
                        <AdminStatusBadge
                          label={product.status}
                          emphasis={product.status === 'published' ? 'solid' : 'subtle'}
                        />
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                        <span className="capitalize">{product.category}</span> · {product.subCategory}{' '}
                        · <span className="font-mono-tabular">v{product.version}</span> ·{' '}
                        <span className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
                          {formatPrice(product.priceCents)}
                        </span>
                        {product.downloadAvailable
                          ? ` · ${product.downloadSize}`
                          : ' · Missing binary'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    <button
                      type="button"
                      onClick={() => setPreviewProduct(product)}
                      aria-label={`Preview ${product.name}`}
                      title="Preview"
                      className={ADMIN_ICON_BTN}
                    >
                      <Eye className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleStatusChange(
                          product,
                          product.status === 'published' ? 'unpublished' : 'published'
                        )
                      }
                      aria-label={
                        product.status === 'published'
                          ? `Unpublish ${product.name}`
                          : `Publish ${product.name}`
                      }
                      title={product.status === 'published' ? 'Unpublish' : 'Publish'}
                      className={ADMIN_ICON_BTN}
                    >
                      {product.status === 'published' ? (
                        <GlobeLock className="h-4 w-4" />
                      ) : (
                        <Globe className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleStatusChange(
                          product,
                          product.status === 'archived' ? 'draft' : 'archived'
                        )
                      }
                      aria-label={
                        product.status === 'archived'
                          ? `Restore ${product.name}`
                          : `Archive ${product.name}`
                      }
                      title={product.status === 'archived' ? 'Restore to draft' : 'Archive'}
                      className={ADMIN_ICON_BTN}
                    >
                      {product.status === 'archived' ? (
                        <RotateCcw className="h-4 w-4" />
                      ) : (
                        <Archive className="h-4 w-4" />
                      )}
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Delete ${product.name}`}
                      title="Delete"
                      onClick={() => setDeleteTarget(product)}
                      className={ADMIN_ICON_BTN}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => navigate(`/admin/products/${product.id}/edit`)}
                      className={`${ADMIN_BTN_SECONDARY} min-h-[36px] px-4`}
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </AdminSurface>
      )}

      {/* Product Preview Drawer */}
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
          <div className="space-y-5">
            <div className="flex items-center gap-4 border-b border-[#E5E5E5] pb-4 dark:border-[#242424]">
              <div className="h-14 w-14 shrink-0 overflow-hidden rounded-[16px] bg-[#F5F5F5] dark:bg-[#1E1E1E]">
                <ProductArtwork
                  product={previewProduct}
                  aspect="square"
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2.5">
                  <AdminStatusBadge label={previewProduct.status} emphasis="solid" />
                  <span className="font-mono-tabular text-[12px] font-bold text-[#090909] dark:text-white">
                    {formatPrice(previewProduct.priceCents)}
                  </span>
                </div>
                <p className="mt-1 truncate text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                  {previewProduct.developerOrAuthor} · {previewProduct.publisherInfo}
                </p>
              </div>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-[#737373] dark:text-[#8A8A8A]">
                Summary
              </p>
              <p className="mt-1 text-[13px] text-[#090909] dark:text-white">
                {previewProduct.shortDescription || '—'}
              </p>
            </div>

            <div>
              <p className="text-[11px] font-semibold text-[#737373] dark:text-[#8A8A8A]">
                About
              </p>
              <p className="mt-1 whitespace-pre-line text-[13px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                {previewProduct.about || '—'}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-4 border-t border-[#E5E5E5] pt-4 text-[12px] dark:border-[#242424]">
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Formats</p>
                <p className="mt-0.5 font-semibold">{previewProduct.formats.join(', ') || '—'}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Platforms</p>
                <p className="mt-0.5 font-semibold">
                  {normalizeSupportedPlatforms(previewProduct.platforms).join(', ') || '—'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Package</p>
                <p className="font-mono-tabular mt-0.5 truncate font-semibold">
                  {previewProduct.fileName || 'None uploaded'}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">Updated</p>
                <p className="font-mono-tabular mt-0.5 font-semibold">
                  {formatShortDate(previewProduct.updatedAt)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap justify-end gap-2 border-t border-[#E5E5E5] pt-4 dark:border-[#242424]">
              <button
                type="button"
                onClick={() => {
                  const id = previewProduct.id;
                  setPreviewProduct(null);
                  navigate(`/product/${id}`);
                }}
                className={ADMIN_BTN_SUBTLE}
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
                className={ADMIN_BTN_PRIMARY}
              >
                Open Editor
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
