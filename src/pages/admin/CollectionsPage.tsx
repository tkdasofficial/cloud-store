import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Plus,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi, uploadCollectionHeroToDrive } from '../../services/adminApi';
import type { ProductCategory, StoreCollection } from '../../types/store';
import {
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
} from './AdminShared';

export const CollectionsPage: React.FC = () => {
  const { collections, products, reloadCatalog, refreshAdminLogs, showToast } = useStore();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<StoreCollection | null>(null);
  const [title, setTitle] = useState('');
  const [subtitle, setSubtitle] = useState('');
  const [description, setDescription] = useState('');
  const [category, setCategory] = useState<ProductCategory | 'all'>('all');
  const [featured, setFeatured] = useState(false);
  const [isVisible, setIsVisible] = useState(true);
  const [heroImageUrl, setHeroImageUrl] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);
  const [uploadingHero, setUploadingHero] = useState(false);
  const [saving, setSaving] = useState(false);

  const [previewCol, setPreviewCol] = useState<StoreCollection | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<StoreCollection | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const sortedCollections = useMemo(
    () =>
      [...collections].sort(
        (a, b) => (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.title.localeCompare(b.title)
      ),
    [collections]
  );

  const openCreate = () => {
    setEditing(null);
    setTitle('');
    setSubtitle('');
    setDescription('');
    setCategory('all');
    setFeatured(true);
    setIsVisible(true);
    setHeroImageUrl('');
    setSelectedProductIds([]);
    setModalOpen(true);
  };

  const openEdit = (col: StoreCollection) => {
    setEditing(col);
    setTitle(col.title);
    setSubtitle(col.subtitle);
    setDescription(col.description);
    setCategory(col.category ?? 'all');
    setFeatured(col.featured);
    setIsVisible(col.isVisible !== false);
    setHeroImageUrl(col.heroImageUrl || '');
    setSelectedProductIds(products.filter((p) => p.collectionIds.includes(col.id)).map((p) => p.id));
    setModalOpen(true);
  };

  const toggleProductAssign = (productId: string) => {
    setSelectedProductIds((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      showToast('Collection title is required.');
      return;
    }

    setSaving(true);
    const res = await adminApi.saveCollection(
      {
        id: editing?.id,
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        category,
        heroImageUrl,
        featured,
        isVisible,
        displayOrder: editing?.displayOrder ?? collections.length + 1,
      },
      selectedProductIds
    );
    setSaving(false);

    if (!res.ok) {
      showToast(res.error || 'Failed to save collection.');
      return;
    }

    setModalOpen(false);
    showToast(editing ? `Updated "${title.trim()}".` : `Created collection "${title.trim()}".`);
    await refreshAdminLogs();
    reloadCatalog();
  };

  const handleHeroUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    let targetCollectionId = editing?.id;
    if (!targetCollectionId) {
      if (!title.trim()) {
        showToast('Enter a collection title first before uploading hero artwork.');
        return;
      }
      setUploadingHero(true);
      const createRes = await adminApi.saveCollection(
        {
          title: title.trim(),
          subtitle: subtitle.trim(),
          description: description.trim(),
          category,
          heroImageUrl: '',
          featured,
          isVisible,
          displayOrder: collections.length + 1,
        },
        selectedProductIds
      );
      if (!createRes.ok || !createRes.data?.collectionId) {
        setUploadingHero(false);
        showToast(createRes.error || 'Could not initialize collection for artwork upload.');
        return;
      }
      targetCollectionId = createRes.data.collectionId;
      setEditing({
        id: targetCollectionId,
        title: title.trim(),
        subtitle: subtitle.trim(),
        description: description.trim(),
        category,
        heroImageUrl: '',
        featured,
        isVisible,
        displayOrder: collections.length + 1,
      });
    } else {
      setUploadingHero(true);
    }

    const uploadRes = await uploadCollectionHeroToDrive(targetCollectionId, file);
    setUploadingHero(false);

    if (!uploadRes.ok || !uploadRes.data?.mediaUrl) {
      showToast(uploadRes.error || 'Hero artwork upload failed.');
      return;
    }

    setHeroImageUrl(uploadRes.data.mediaUrl);
    showToast('Uploaded collection artwork to Google Drive.');
    reloadCatalog();
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (nextIndex < 0 || nextIndex >= sortedCollections.length) return;
    const reordered = [...sortedCollections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIndex, 0, moved);
    await adminApi.reorderCollections(reordered.map((c) => c.id));
    showToast('Updated collection display order.');
    reloadCatalog();
  };

  const handleToggleVisible = async (col: StoreCollection) => {
    setBusyId(col.id);
    const res = await adminApi.saveCollection({
      ...col,
      isVisible: !(col.isVisible !== false),
    });
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error || 'Failed to update collection visibility.');
      return;
    }
    showToast(`${col.title} ${col.isVisible !== false ? 'hidden' : 'shown'}.`);
    reloadCatalog();
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    const res = await adminApi.deleteCollection(deleteTarget.id);
    setBusyId(null);
    if (!res.ok) {
      showToast(res.error || 'Could not delete collection.');
      return;
    }
    showToast(`Deleted "${deleteTarget.title}".`);
    setDeleteTarget(null);
    await refreshAdminLogs();
    reloadCatalog();
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Collections"
        subtitle="Curated storefront shelves, Drive hero banners, visibility, and product assignments."
        action={
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            <Plus className="h-4 w-4" />
            <span>New Collection</span>
          </button>
        }
      />

      {sortedCollections.length === 0 ? (
        <AdminEmptyState
          title="No collections created"
          description="Create editorial collections to highlight curated bundles on the Home and category pages."
          action={
            <button
              type="button"
              onClick={openCreate}
              className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              Create Collection
            </button>
          }
        />
      ) : (
        <div className="space-y-3">
          {sortedCollections.map((col, idx) => {
            const assignedCount = products.filter((p) => p.collectionIds.includes(col.id)).length;
            const visible = col.isVisible !== false;
            const busy = busyId === col.id;
            return (
              <article
                key={col.id}
                className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <div className="h-14 w-20 shrink-0 overflow-hidden rounded-[14px] bg-[#F5F5F5] dark:bg-[#1E1E1E]">
                    {col.heroImageUrl ? (
                      <img
                        src={col.heroImageUrl}
                        alt={col.title}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <div className="flex h-full w-full items-center justify-center text-[11px] font-bold text-[#090909] dark:text-white">
                        #{idx + 1}
                      </div>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="truncate text-[14px] font-bold">{col.title}</h2>
                      {col.featured && <AdminStatusBadge label="featured" emphasis="solid" />}
                      <AdminStatusBadge label={visible ? 'visible' : 'hidden'} />
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#808080]">
                      {col.subtitle || 'No subtitle'} ·{' '}
                      <span className="capitalize">{col.category || 'all'}</span> · {assignedCount}{' '}
                      product{assignedCount === 1 ? '' : 's'}
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                  <button
                    type="button"
                    disabled={idx === 0}
                    aria-label={`Move ${col.title} up`}
                    onClick={() => handleMove(idx, -1)}
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EBEBEB] disabled:opacity-35 dark:bg-[#262626] dark:text-white"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === sortedCollections.length - 1}
                    aria-label={`Move ${col.title} down`}
                    onClick={() => handleMove(idx, 1)}
                    className="flex h-[38px] w-[38px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EBEBEB] disabled:opacity-35 dark:bg-[#262626] dark:text-white"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => handleToggleVisible(col)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#F5F5F5] px-3.5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white"
                  >
                    {visible ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    <span>{visible ? 'Hide' : 'Show'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewCol(col)}
                    className="min-h-[38px] rounded-full border border-[#E5E5E5] px-3.5 text-[12px] font-semibold text-[#525252] hover:bg-[#F5F5F5] dark:border-[#242424] dark:text-[#B3B3B3]"
                  >
                    Preview
                  </button>
                  <button
                    type="button"
                    onClick={() => openEdit(col)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Delete ${col.title}`}
                    onClick={() => setDeleteTarget(col)}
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

      {/* Create / Edit Collection Drawer */}
      <AdminDrawerModal
        open={modalOpen}
        title={editing ? `Edit ${editing.title}` : 'New Collection'}
        subtitle="Manage shelf copy, Drive hero banner (.webp), and assigned products."
        onClose={() => setModalOpen(false)}
        maxWidthClass="sm:max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Minimalist Essentials"
                className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Target Scope
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory | 'all')}
                className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] dark:border-[#242424] dark:bg-[#090909]"
              >
                <option value="all">All Storefront</option>
                <option value="apps">Apps</option>
                <option value="games">Games</option>
                <option value="books">Books</option>
                <option value="assets">Assets</option>
              </select>
            </div>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Subtitle
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Curated tools for clean mobile workflows"
              className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
            />
          </div>

          {/* Hero Banner Upload */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-[#F5F5F5] p-3.5 dark:bg-[#1E1E1E]">
            <div className="min-w-0">
              <p className="text-[12px] font-bold">Hero Artwork (.webp)</p>
              <p className="truncate text-[11px] text-[#737373] dark:text-[#808080]">
                {heroImageUrl ? 'Drive banner attached' : 'Optional wide header banner'}
              </p>
            </div>
            <label className="inline-flex min-h-[38px] cursor-pointer items-center gap-1.5 rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{uploadingHero ? 'Uploading...' : 'Upload WebP'}</span>
              <input
                type="file"
                accept=".webp"
                disabled={uploadingHero}
                onChange={handleHeroUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]">
              <span className="text-[12px] font-semibold">Featured Shelf</span>
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#090909] dark:accent-white"
              />
            </label>
            <label className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]">
              <span className="text-[12px] font-semibold">Visible Publicly</span>
              <input
                type="checkbox"
                checked={isVisible}
                onChange={(e) => setIsVisible(e.target.checked)}
                className="h-4 w-4 accent-[#090909] dark:accent-white"
              />
            </label>
          </div>

          {/* Product Picker */}
          <div>
            <p className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Assigned Products ({selectedProductIds.length})
            </p>
            <div className="mt-2 max-h-48 space-y-1.5 overflow-y-auto rounded-[20px] border border-[#E5E5E5] p-2 dark:border-[#242424]">
              {products.map((p) => {
                const checked = selectedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex min-h-[38px] cursor-pointer items-center justify-between rounded-full px-3 hover:bg-[#F5F5F5] dark:hover:bg-[#1E1E1E]"
                  >
                    <span className="truncate pr-2 text-[12px] font-medium">
                      {p.name}{' '}
                      <span className="font-normal text-[#737373] dark:text-[#808080]">
                        ({p.category})
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProductAssign(p.id)}
                      className="h-4 w-4 shrink-0 accent-[#090909] dark:accent-white"
                    />
                  </label>
                );
              })}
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
              {saving ? 'Saving...' : 'Save Collection'}
            </button>
          </div>
        </form>
      </AdminDrawerModal>

      {/* Collection Preview Sheet */}
      <AdminDrawerModal
        open={Boolean(previewCol)}
        title={previewCol?.title || ''}
        subtitle={previewCol?.subtitle || ''}
        onClose={() => setPreviewCol(null)}
      >
        {previewCol && (
          <div className="space-y-4">
            {previewCol.heroImageUrl && (
              <div className="aspect-[16/9] overflow-hidden rounded-[20px] bg-[#1E1E1E]">
                <img
                  src={previewCol.heroImageUrl}
                  alt={previewCol.title}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <p className="text-[13px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
              {previewCol.description || 'No editorial description added.'}
            </p>
            <div>
              <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#737373] dark:text-[#808080]">
                Products in Collection
              </p>
              <div className="mt-2 space-y-1.5">
                {products.filter((p) => p.collectionIds.includes(previewCol.id)).length === 0 ? (
                  <p className="text-[12px] text-[#737373] dark:text-[#808080]">
                    No products assigned yet.
                  </p>
                ) : (
                  products
                    .filter((p) => p.collectionIds.includes(previewCol.id))
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between rounded-full bg-[#F5F5F5] px-4 py-2 text-[12px] dark:bg-[#1E1E1E]"
                      >
                        <span className="font-semibold">{p.name}</span>
                        <span className="text-[#737373] capitalize dark:text-[#808080]">
                          {p.category}
                        </span>
                      </div>
                    ))
                )}
              </div>
            </div>
          </div>
        )}
      </AdminDrawerModal>

      <AdminConfirmDialog
        open={Boolean(deleteTarget)}
        title={`Delete "${deleteTarget?.title}"?`}
        description="Removes this collection shelf and unlinks it from assigned products."
        confirmLabel="Delete Collection"
        busy={busyId !== null}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
