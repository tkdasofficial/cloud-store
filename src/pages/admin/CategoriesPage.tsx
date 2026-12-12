import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Edit3, Eye, EyeOff, FolderTree, Plus, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminCategoryItem, ProductCategory } from '../../types/store';
import {
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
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
        subtitle="Manage storefront categories synced directly to HEAVEN/App/<Type>/ Google Drive folders."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            <Plus className="h-4 w-4" />
            <span>Add Category</span>
          </button>
        }
      />

      {error && <AdminErrorBanner message={error} onRetry={loadCategories} />}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(['all', 'apps', 'games', 'books', 'assets'] as const).map((t) => (
          <button
            key={t}
            type="button"
            onClick={() => setTypeFilter(t)}
            className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-4 text-[12px] font-semibold capitalize transition-colors ${
              typeFilter === t
                ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]'
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      <AdminFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search category name or slug..."
      />

      {loading ? (
        <AdminLoadingState label="Loading Drive-linked categories..." />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No categories found"
          description="Create a category folder to organize products under Apps, Games, Books, or Assets."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              Add Category
            </button>
          }
        />
      ) : (
        <div className="space-y-2.5">
          {filtered.map((item) => (
            <article
              key={item.id}
              className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="flex min-w-0 items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                  <FolderTree className="h-4 w-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <h2 className="truncate text-[14px] font-bold">{item.name}</h2>
                    <AdminStatusBadge label={item.product_type} />
                    <AdminStatusBadge
                      label={item.is_visible ? 'active' : 'hidden'}
                      emphasis={item.is_visible ? 'solid' : 'subtle'}
                    />
                  </div>
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-[#737373] dark:text-[#808080]">
                    {item.productCount} product{item.productCount === 1 ? '' : 's'} · Drive ID:{' '}
                    {item.drive_folder_id || 'Pending'}
                  </p>
                  {item.description && (
                    <p className="mt-1 line-clamp-1 text-[12px] text-[#737373] dark:text-[#808080]">
                      {item.description}
                    </p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                <button
                  type="button"
                  onClick={() => handleToggleVisible(item)}
                  aria-label={item.is_visible ? `Hide ${item.name}` : `Show ${item.name}`}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#F5F5F5] px-3.5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white"
                >
                  {item.is_visible ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Hide</span>
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5" />
                      <span>Show</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(item)}
                  className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(item)}
                  aria-label={`Delete ${item.name}`}
                  className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#090909] hover:bg-[#EBEBEB] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      <AdminDrawerModal
        open={modalOpen}
        title={editing ? `Edit ${editing.name}` : 'Create Category'}
        subtitle="Automatically creates or reuses its matching Google Drive folder."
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
              className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[14px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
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
              className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[14px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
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
              className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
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
                className="font-mono-tabular mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3 text-[13px] dark:border-[#242424] dark:bg-[#090909]"
              />
            </div>

            <div className="flex items-end">
              <label className="flex min-h-[42px] w-full cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]">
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

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-[42px] rounded-full bg-[#F5F5F5] px-5 text-[12px] font-semibold text-[#090909] dark:bg-[#262626] dark:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="min-h-[42px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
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
