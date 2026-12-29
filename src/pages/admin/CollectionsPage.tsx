import React, { useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Edit3,
  Eye,
  EyeOff,
  Image as ImageIcon,
  Layers,
  Plus,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi, uploadCollectionHeroToDrive } from '../../services/adminApi';
import type { ProductCategory, StoreCollection } from '../../types/store';
import { toFiniteNumber } from '../../utils/catalog';
import { IMAGE_GALLERY_ACCEPT_ATTR, prepareClientMediaFile } from '../../utils/productFormats';
import { DriveMediaImage } from '../../components/DriveMediaImage';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  ADMIN_INPUT_CLASS,
  ADMIN_TEXTAREA_CLASS,
  ADMIN_TOGGLE_CARD_CLASS,
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminStudioBadge,
  AdminSurface,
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
  const [reordering, setReordering] = useState(false);

  const sortedCollections = useMemo(
    () =>
      [...collections].sort(
        (a, b) =>
          toFiniteNumber(a.displayOrder, 0) - toFiniteNumber(b.displayOrder, 0) ||
          a.title.localeCompare(b.title)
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
        displayOrder: toFiniteNumber(editing?.displayOrder, collections.length + 1),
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
    const rawFile = e.target.files?.[0];
    e.target.value = '';
    if (!rawFile) return;

    const prepared = await prepareClientMediaFile('collection_hero', rawFile);
    if (!prepared.valid || !prepared.file) {
      showToast(prepared.error || 'Invalid hero artwork file.');
      return;
    }

    let createdNew = false;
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
      createdNew = true;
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

    const uploadRes = await uploadCollectionHeroToDrive(targetCollectionId, prepared.file);
    setUploadingHero(false);

    if (!uploadRes.ok || !uploadRes.data?.mediaUrl) {
      if (createdNew) {
        reloadCatalog();
      }
      showToast(uploadRes.error || 'Hero artwork upload failed.');
      return;
    }

    setHeroImageUrl(uploadRes.data.mediaUrl);
    showToast('Uploaded collection artwork to Google Drive.');
    reloadCatalog();
  };

  const handleMove = async (index: number, delta: -1 | 1) => {
    const nextIndex = index + delta;
    if (reordering || nextIndex < 0 || nextIndex >= sortedCollections.length) return;
    const reordered = [...sortedCollections];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(nextIndex, 0, moved);
    setReordering(true);
    const res = await adminApi.reorderCollections(reordered.map((c) => c.id));
    setReordering(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to update collection display order.');
      return;
    }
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
        subtitle="Curated editorial bundles and storefront shelf ordering."
        action={
          <button type="button" onClick={openCreate} className={ADMIN_BTN_PRIMARY}>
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
            <button type="button" onClick={openCreate} className={ADMIN_BTN_PRIMARY}>
              Create Collection
            </button>
          }
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {sortedCollections.map((col, idx) => {
              const assignedCount = products.filter((p) => p.collectionIds.includes(col.id)).length;
              const visible = col.isVisible !== false;
              const busy = busyId === col.id;
              return (
                <article
                  key={col.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3.5">
                    <div className="store-icon-shadow h-12 w-16 shrink-0 overflow-hidden rounded-[12px] bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                      {col.heroImageUrl ? (
                        <DriveMediaImage
                          src={col.heroImageUrl}
                          alt={col.title}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center">
                          <AdminStudioBadge gradient="from-[#BF5AF2] to-[#9333EA]" size="sm">
                            <Layers className="h-4 w-4" />
                          </AdminStudioBadge>
                        </div>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="truncate text-[14px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {col.title}
                        </h2>
                        {col.featured && <AdminStatusBadge label="featured" emphasis="solid" />}
                        {!visible && <AdminStatusBadge label="hidden" />}
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                        {col.subtitle ? `${col.subtitle} · ` : ''}
                        <span className="capitalize">{col.category || 'all'}</span> · {assignedCount}{' '}
                        product{assignedCount === 1 ? '' : 's'}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    <button
                      type="button"
                      disabled={idx === 0 || reordering}
                      aria-label={`Move ${col.title} up`}
                      title="Move up"
                      onClick={() => handleMove(idx, -1)}
                      className={ADMIN_ICON_BTN}
                    >
                      <ArrowUp className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === sortedCollections.length - 1 || reordering}
                      aria-label={`Move ${col.title} down`}
                      title="Move down"
                      onClick={() => handleMove(idx, 1)}
                      className={ADMIN_ICON_BTN}
                    >
                      <ArrowDown className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => handleToggleVisible(col)}
                      aria-label={visible ? `Hide ${col.title}` : `Show ${col.title}`}
                      title={visible ? 'Hide' : 'Show'}
                      className={ADMIN_ICON_BTN}
                    >
                      {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                    <button
                      type="button"
                      onClick={() => setPreviewCol(col)}
                      aria-label={`Preview ${col.title}`}
                      title="Preview"
                      className={ADMIN_ICON_BTN}
                    >
                      <Layers className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Delete ${col.title}`}
                      title="Delete"
                      onClick={() => setDeleteTarget(col)}
                      className={`${ADMIN_ICON_BTN} hover:bg-[#EF4444]/12 hover:text-[#DC2626] dark:hover:bg-[#EF4444]/20 dark:hover:text-[#FCA5A5]`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openEdit(col)}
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

      {/* Create / Edit Collection Drawer */}
      <AdminDrawerModal
        open={modalOpen}
        title={editing ? `Edit ${editing.title}` : 'New Collection'}
        onClose={() => setModalOpen(false)}
        closeDisabled={uploadingHero || saving}
        maxWidthClass="sm:max-w-xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                Title *
              </label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Minimalist Essentials"
                className={ADMIN_INPUT_CLASS}
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                Target Scope
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ProductCategory | 'all')}
                className={ADMIN_INPUT_CLASS}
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
            <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
              Subtitle
            </label>
            <input
              type="text"
              value={subtitle}
              onChange={(e) => setSubtitle(e.target.value)}
              placeholder="Curated tools for clean mobile workflows"
              className={ADMIN_INPUT_CLASS}
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
              Description
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className={ADMIN_TEXTAREA_CLASS}
            />
          </div>

          {/* Hero Banner Upload */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-black/[0.07] bg-[#F5F5F7] p-3.5 dark:border-white/[0.08] dark:bg-[#2C2C2E]">
            <div className="min-w-0">
              <p className="text-[12.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Hero Artwork (WebP / PNG / JPG)
              </p>
              <p className="truncate text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                {heroImageUrl
                  ? 'Drive banner attached'
                  : 'Auto-converted to WebP & stored in Google Drive'}
              </p>
            </div>
            <label className={`${ADMIN_BTN_PRIMARY} min-h-[38px] cursor-pointer px-4`}>
              <ImageIcon className="h-3.5 w-3.5" />
              <span>{uploadingHero ? 'Uploading...' : 'Upload Image'}</span>
              <input
                type="file"
                accept={IMAGE_GALLERY_ACCEPT_ATTR}
                disabled={uploadingHero}
                onChange={handleHeroUpload}
                className="sr-only"
              />
            </label>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <label className={ADMIN_TOGGLE_CARD_CLASS}>
              <span className="text-[12.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Featured Shelf
              </span>
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="h-4 w-4 accent-[#0071E3] dark:accent-[#0A84FF]"
              />
            </label>
            <label className={ADMIN_TOGGLE_CARD_CLASS}>
              <span className="text-[12.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Visible Publicly
              </span>
              <input
                type="checkbox"
                checked={isVisible}
                onChange={(e) => setIsVisible(e.target.checked)}
                className="h-4 w-4 accent-[#0071E3] dark:accent-[#0A84FF]"
              />
            </label>
          </div>

          {/* Product Picker */}
          <div>
            <p className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
              Assigned Products ({selectedProductIds.length})
            </p>
            <div className="mt-2 max-h-48 divide-y divide-black/[0.06] overflow-y-auto rounded-2xl border border-black/[0.08] bg-[#F5F5F7]/60 dark:divide-white/[0.08] dark:border-white/[0.1] dark:bg-[#2C2C2E]/60">
              {products.map((p) => {
                const checked = selectedProductIds.includes(p.id);
                return (
                  <label
                    key={p.id}
                    className="flex min-h-[42px] cursor-pointer items-center justify-between px-4 transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
                  >
                    <span className="truncate pr-2 text-[12.5px] font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {p.name}{' '}
                      <span className="font-normal capitalize text-[#6E6E73] dark:text-[#98989D]">
                        · {p.category}
                      </span>
                    </span>
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleProductAssign(p.id)}
                      className="h-4 w-4 shrink-0 accent-[#0071E3] dark:accent-[#0A84FF]"
                    />
                  </label>
                );
              })}
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={uploadingHero || saving}
              onClick={() => setModalOpen(false)}
              className={ADMIN_BTN_SUBTLE}
            >
              Cancel
            </button>
            <button type="submit" disabled={saving || uploadingHero} className={ADMIN_BTN_PRIMARY}>
              {saving ? 'Saving...' : 'Save Collection'}
            </button>
          </div>
        </form>
      </AdminDrawerModal>

      {/* Collection Preview Drawer */}
      <AdminDrawerModal
        open={Boolean(previewCol)}
        title={previewCol?.title || ''}
        subtitle={previewCol?.subtitle || ''}
        onClose={() => setPreviewCol(null)}
      >
        {previewCol && (
          <div className="space-y-4">
            {previewCol.heroImageUrl && (
              <div className="aspect-[16/9] overflow-hidden rounded-[18px] bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                <DriveMediaImage
                  src={previewCol.heroImageUrl}
                  alt={previewCol.title}
                  className="h-full w-full object-cover"
                />
              </div>
            )}
            <p className="text-[13.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
              {previewCol.description || 'No editorial description added.'}
            </p>
            <div className="border-t border-black/[0.06] pt-4 dark:border-white/[0.08]">
              <p className="text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                Products in Collection
              </p>
              <div className="mt-2 divide-y divide-black/[0.06] rounded-2xl border border-black/[0.08] bg-[#F5F5F7]/50 dark:divide-white/[0.08] dark:border-white/[0.1] dark:bg-[#2C2C2E]/50">
                {products.filter((p) => p.collectionIds.includes(previewCol.id)).length === 0 ? (
                  <p className="px-4 py-4 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                    No products assigned yet.
                  </p>
                ) : (
                  products
                    .filter((p) => p.collectionIds.includes(previewCol.id))
                    .map((p) => (
                      <div
                        key={p.id}
                        className="flex items-center justify-between px-4 py-2.5 text-[12.5px]"
                      >
                        <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                          {p.name}
                        </span>
                        <span className="capitalize text-[#6E6E73] dark:text-[#98989D]">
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
        tone="danger"
        busy={busyId !== null}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
};
