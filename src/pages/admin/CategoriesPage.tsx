import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Eye, EyeOff, FolderTree, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminCategoryItem, ProductCategory } from '../../types/store';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminSegmentedTabs,
  AdminStatusBadge,
  AdminSurface,
} from './AdminShared';

export const CategoriesPage: React.FC = () => {
  const { reloadCatalog, refreshAdminLogs, showToast } = useStore();

  const [categories, setCategories] = useState<AdminCategoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [typeFilter, setTypeFilter] = useState<'all' | ProductCategory>('all');
  const [search, setSearch] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AdminCategoryItem | null>(null);
  const [formType, setFormType] = useState<ProductCategory>('apps');
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formOrder, setFormOrder] = useState(0);
  const [formVisible, setFormVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminCategoryItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.listCategories();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Could not load categories.');
      return;
    }
    setCategories(res.data.categories);
  }, []);

  useEffect(() => {
    loadCategories();
  }, [loadCategories]);

  const typeTabs = useMemo(
    () => [
      { id: 'all' as const, label: 'All', count: categories.length },
      {
        id: 'apps' as const,
        label: 'Apps',
        count: categories.filter((c) => c.product_type === 'apps').length,
      },
      {
        id: 'games' as const,
        label: 'Games',
        count: categories.filter((c) => c.product_type === 'games').length,
      },
      {
        id: 'books' as const,
        label: 'Books',
        count: categories.filter((c) => c.product_type === 'books').length,
      },
      {
        id: 'assets' as const,
        label: 'Assets',
        count: categories.filter((c) => c.product_type === 'assets').length,
      },
    ],
    [categories]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return categories.filter((c) => {
      if (typeFilter !== 'all' && c.product_type !== typeFilter) return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        c.slug.toLowerCase().includes(q) ||
        (c.description || '').toLowerCase().includes(q)
      );
    });
  }, [categories, search, typeFilter]);

  const openCreate = () => {
    setEditing(null);
    setFormType(typeFilter === 'all' ? 'apps' : typeFilter);
    setFormName('');
    setFormDescription('');
    setFormOrder(0);
    setFormVisible(true);
    setModalOpen(true);
  };

  const openEdit = (item: AdminCategoryItem) => {
    setEditing(item);
    setFormType(item.product_type);
    setFormName(item.name);
    setFormDescription(item.description || '');
    setFormOrder(item.display_order || 0);
    setFormVisible(item.is_visible !== false);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      showToast('Category name is required.');
      return;
    }

    setSaving(true);
    if (!editing) {
      const createRes = await adminApi.createCategory(formType, formName.trim());
      if (!createRes.ok || !createRes.data) {
        setSaving(false);
        showToast(createRes.error || 'Failed to create category folder.');
        return;
      }
      if (formDescription.trim() || !formVisible || formOrder !== 0) {
        await adminApi.updateCategory({
          categoryId: createRes.data.categoryId,
          name: createRes.data.normalizedName || formName.trim(),
          productType: formType,
          description: formDescription.trim(),
          displayOrder: formOrder,
          isVisible: formVisible,
        });
      }
      setSaving(false);
      showToast(`Created ${formType} category "${formName.trim()}" with Google Drive folder.`);
    } else {
      const updRes = await adminApi.updateCategory({
        categoryId: editing.id,
        name: formName.trim(),
        productType: formType,
        description: formDescription.trim(),
        displayOrder: formOrder,
        isVisible: formVisible,
      });
      setSaving(false);
      if (!updRes.ok) {
        showToast(updRes.error || 'Failed to update category.');
        return;
      }
      showToast(`Updated category "${formName.trim()}".`);
    }

    setModalOpen(false);
    await Promise.all([loadCategories(), refreshAdminLogs()]);
    reloadCatalog();
  };

  const handleToggleVisible = async (item: AdminCategoryItem) => {
    const nextVisible = !item.is_visible;
    const res = await adminApi.updateCategory({
      categoryId: item.id,
      name: item.name,
      productType: item.product_type,
      description: item.description || '',
      displayOrder: item.display_order || 0,
      isVisible: nextVisible,
    });
    if (!res.ok) {
      showToast(res.error || 'Failed to update visibility.');
      return;
    }
    showToast(`${item.name} is now ${nextVisible ? 'visible' : 'hidden'} on storefront.`);
    await loadCategories();
    reloadCatalog();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const res = await adminApi.deleteCategory(deleteTarget.id);
    setDeleting(false);
    if (!res.ok) {
      showToast(res.error || 'Cannot delete category.');
      return;
    }
    showToast(`Deleted category "${deleteTarget.name}".`);
    setDeleteTarget(null);
    await Promise.all([loadCategories(), refreshAdminLogs()]);
    reloadCatalog();
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Categories"
        subtitle="Drive-synchronized storefront shelves and display order."
        action={
          <button type="button" onClick={openCreate} className={ADMIN_BTN_PRIMARY}>
            <Plus className="h-4 w-4" />
            <span>Add Category</span>
          </button>
        }
      />

      {error && <AdminErrorBanner message={error} onRetry={loadCategories} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AdminSegmentedTabs
          layoutId="categories-type-tab"
          items={typeTabs}
          value={typeFilter}
          onChange={setTypeFilter}
        />

        <AdminFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search category..."
        />
      </div>

      {loading ? (
        <AdminLoadingState label="Loading Drive-linked categories..." />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No categories found"
          description="Create a category folder to organize products under Apps, Games, Books, or Assets."
          action={
            <button type="button" onClick={openCreate} className={ADMIN_BTN_PRIMARY}>
              Add Category
            </button>
          }
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
            {filtered.map((item) => (
              <article
                key={item.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717] sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#1E1E1E] dark:text-white">
                    <FolderTree className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="truncate text-[14px] font-bold text-[#090909] dark:text-white">
                        {item.name}
                      </h2>
                      {!item.is_visible && <AdminStatusBadge label="hidden" />}
                    </div>
                    <p className="font-mono-tabular mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                      <span className="capitalize">{item.product_type}</span> · {item.productCount}{' '}
                      product{item.productCount === 1 ? '' : 's'}
                      {item.description ? ` · ${item.description}` : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    onClick={() => handleToggleVisible(item)}
                    aria-label={item.is_visible ? `Hide ${item.name}` : `Show ${item.name}`}
                    title={item.is_visible ? 'Hide from storefront' : 'Show on storefront'}
                    className={ADMIN_ICON_BTN}
                  >
                    {item.is_visible ? (
                      <EyeOff className="h-4 w-4" />
                    ) : (
                      <Eye className="h-4 w-4" />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(item)}
                    aria-label={`Delete ${item.name}`}
                    title="Delete"
                    className={ADMIN_ICON_BTN}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(item)}
                    className={`${ADMIN_BTN_SECONDARY} min-h-[36px] px-4`}
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </AdminSurface>
      )}

      <AdminDrawerModal
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'Create Category'}
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Product Type *
            </label>
            <select
              value={formType}
              onChange={(e) => setFormType(e.target.value as ProductCategory)}
              className="mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
            >
              <option value="apps">Apps</option>
              <option value="games">Games</option>
              <option value="books">Books</option>
              <option value="assets">Assets</option>
            </select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Category Name *
            </label>
            <input
              type="text"
              required
              value={formName}
              onChange={(e) => setFormName(e.target.value)}
              placeholder="e.g. Developer Tools"
              className="mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Description
            </label>
            <textarea
              rows={2}
              value={formDescription}
              onChange={(e) => setFormDescription(e.target.value)}
              placeholder="Optional description..."
              className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Display Order
              </label>
              <input
                type="number"
                value={formOrder}
                onChange={(e) => setFormOrder(Number(e.target.value) || 0)}
                className="font-mono-tabular mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] dark:border-[#242424] dark:bg-[#090909]"
              />
            </div>

            <div className="flex items-end">
              <label className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 dark:border-[#242424] dark:bg-[#090909]">
                <span className="text-[12px] font-semibold">Visible</span>
                <input
                  type="checkbox"
                  checked={formVisible}
                  onChange={(e) => setFormVisible(e.target.checked)}
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-3">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className={ADMIN_BTN_SUBTLE}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className={ADMIN_BTN_PRIMARY}>
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Create Category'}
            </button>
          </div>
        </form>
      </AdminDrawerModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.name}"?`}
        description={
          deleteTarget && deleteTarget.productCount > 0
            ? `This category currently has ${deleteTarget.productCount} assigned product(s). Deletion is blocked until products are reassigned.`
            : 'Remove this category from HEAVEN Cloud Store. Existing Drive folders remain untouched.'
        }
        confirmLabel="Delete Category"
        busy={deleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
