import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Edit3, GitBranch, Plus, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { ProductCategory, ProductVersionRecord } from '../../types/store';
import {
  formatBytesReadable,
  getExtensionUpper,
  getFormatsForPlatforms,
  getPackageAcceptAttr,
  validateClientPackageFile,
} from '../../utils/productFormats';
import { extractBuildMetadataFromFile } from '../../utils/buildMetadata';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_BTN_SUBTLE,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminSurface,
} from './AdminShared';

export const VersionsReleasesPage: React.FC = () => {
  const { products, uploadProductPackage, reloadCatalog, refreshAdminLogs, showToast } = useStore();

  const [versions, setVersions] = useState<ProductVersionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState<'all' | ProductCategory>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'published' | 'unpublished' | 'archived'>(
    'all'
  );

  // Upload New Release Modal
  const [uploadOpen, setUploadOpen] = useState(false);
  const [targetProductId, setTargetProductId] = useState('');
  const [newVersion, setNewVersion] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newFile, setNewFile] = useState<File | null>(null);
  const [detectedSummary, setDetectedSummary] = useState<string | null>(null);
  const [uploadPct, setUploadPct] = useState<number | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Edit Release Modal
  const [editingVersion, setEditingVersion] = useState<ProductVersionRecord | null>(null);
  const [editNotes, setEditNotes] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editStatus, setEditStatus] = useState<'published' | 'unpublished' | 'archived'>('published');
  const [savingEdit, setSavingEdit] = useState(false);

  const productMap = useMemo(() => {
    const m = new Map<string, (typeof products)[number]>();
    for (const p of products) m.set(p.id, p);
    return m;
  }, [products]);

  const loadVersions = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.listFilesOverview();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Could not load release versions.');
      return;
    }
    setVersions(res.data.versions);
  }, []);

  useEffect(() => {
    loadVersions();
  }, [loadVersions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return versions.filter((v) => {
      const prod = productMap.get(v.product_id);
      if (typeFilter !== 'all' && prod?.category !== typeFilter) return false;
      if (statusFilter !== 'all' && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.version.toLowerCase().includes(q) ||
        v.file_name.toLowerCase().includes(q) ||
        (prod?.name || '').toLowerCase().includes(q)
      );
    });
  }, [productMap, search, statusFilter, typeFilter, versions]);

  const selectedUploadProduct = useMemo(
    () => productMap.get(targetProductId) ?? products[0] ?? null,
    [productMap, products, targetProductId]
  );

  const supportedFormats = useMemo(
    () =>
      selectedUploadProduct
        ? getFormatsForPlatforms(
            selectedUploadProduct.category,
            selectedUploadProduct.platforms ?? [],
            selectedUploadProduct.subCategory
          )
        : [],
    [selectedUploadProduct]
  );

  const openUploadModal = () => {
    const first = products[0];
    setTargetProductId(first?.id ?? '');
    setNewVersion('');
    setNewNotes('');
    setNewFile(null);
    setDetectedSummary(null);
    setUploadPct(null);
    setUploadError(null);
    setUploadOpen(true);
  };

  const handleSelectReleaseFile = async (file: File | null) => {
    setNewFile(file);
    setUploadError(null);
    setDetectedSummary(null);
    if (!file || !selectedUploadProduct) return;

    const check = await validateClientPackageFile(selectedUploadProduct.category, file);
    if (!check.valid) {
      setUploadError(check.error || 'Invalid release package file.');
      return;
    }

    const ext = getExtensionUpper(file.name);
    const meta = await extractBuildMetadataFromFile(file);
    setNewVersion((prev) => (prev.trim() ? prev : meta.versionName));
    setDetectedSummary(
      `Auto-detected: .${ext.toLowerCase()} · v${meta.versionName} · ${formatBytesReadable(file.size)}`
    );
  };

  const handleUploadRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUploadProduct) return;
    if (!newVersion.trim() || !newFile) {
      setUploadError('Version number and release file are required.');
      return;
    }

    const check = await validateClientPackageFile(selectedUploadProduct.category, newFile);
    if (!check.valid) {
      setUploadError(check.error || 'Invalid release package file.');
      return;
    }

    setUploadError(null);
    setUploadPct(1);
    const res = await uploadProductPackage(
      selectedUploadProduct.id,
      newVersion.trim(),
      newNotes.trim() || `Release v${newVersion.trim()}`,
      newFile,
      (pct) => setUploadPct(pct)
    );
    setUploadPct(null);

    if (!res.ok) {
      setUploadError(res.error || 'Release upload failed.');
      return;
    }

    setUploadOpen(false);
    showToast(`Uploaded v${newVersion.trim()} (${newFile.name}) to Google Drive.`);
    await loadVersions();
  };

  const openEditRelease = (v: ProductVersionRecord) => {
    setEditingVersion(v);
    setEditNotes(v.release_notes || '');
    setEditDate(v.release_date || '');
    setEditStatus(v.status || 'published');
  };

  const handleSaveReleaseEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingVersion) return;
    setSavingEdit(true);
    const res = await adminApi.updateVersion({
      versionId: editingVersion.id,
      releaseNotes: editNotes,
      releaseDate: editDate,
      status: editStatus,
    });
    setSavingEdit(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to update release.');
      return;
    }
    setEditingVersion(null);
    showToast(`Updated v${editingVersion.version}.`);
    await Promise.all([loadVersions(), refreshAdminLogs()]);
    reloadCatalog();
  };

  const handleSetCurrent = async (v: ProductVersionRecord) => {
    const res = await adminApi.updateVersion({
      versionId: v.id,
      isCurrent: true,
      status: 'published',
    });
    if (!res.ok) {
      showToast(res.error || 'Could not switch active version.');
      return;
    }
    showToast(`v${v.version} is now the active download version.`);
    await Promise.all([loadVersions(), refreshAdminLogs()]);
    reloadCatalog();
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Versions & Releases"
        subtitle="Manage build releases, changelogs, and active storefront packages."
        action={
          <button
            type="button"
            disabled={products.length === 0}
            onClick={openUploadModal}
            className={ADMIN_BTN_PRIMARY}
          >
            <Plus className="h-4 w-4" />
            <span>Upload Release</span>
          </button>
        }
      />

      {error && <AdminErrorBanner message={error} onRetry={loadVersions} />}

      <AdminFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search product, version, filename..."
      >
        <select
          aria-label="Filter by product type"
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as 'all' | ProductCategory)}
          className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#121212] dark:text-white dark:focus:border-white"
        >
          <option value="all">All Types</option>
          <option value="apps">Apps</option>
          <option value="games">Games</option>
          <option value="books">Books</option>
          <option value="assets">Assets</option>
        </select>
        <select
          aria-label="Filter by release status"
          value={statusFilter}
          onChange={(e) =>
            setStatusFilter(e.target.value as 'all' | 'published' | 'unpublished' | 'archived')
          }
          className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#121212] dark:text-white dark:focus:border-white"
        >
          <option value="all">All Status</option>
          <option value="published">Published</option>
          <option value="unpublished">Unpublished</option>
          <option value="archived">Archived</option>
        </select>
      </AdminFilterBar>

      {loading ? (
        <AdminLoadingState label="Loading version history..." />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No release versions"
          description="Upload a release package to start tracking versions."
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
            {filtered.map((v) => {
              const prod = productMap.get(v.product_id);
              return (
                <article
                  key={v.id}
                  className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#1E1E1E] dark:text-white">
                      <GitBranch className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <p className="truncate text-[14px] font-bold text-[#090909] dark:text-white">
                          {prod?.name || v.product_id}
                        </p>
                        <span className="font-mono-tabular text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                          v{v.version}
                        </span>
                        <AdminStatusBadge
                          label={v.is_current ? 'current' : v.status}
                          emphasis={v.is_current ? 'solid' : 'subtle'}
                        />
                      </div>
                      <p className="font-mono-tabular mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                        {v.file_name} · {v.file_size_label} · {v.release_date}
                        {v.release_notes ? ` · ${v.release_notes}` : ''}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                    {!v.is_current && (
                      <button
                        type="button"
                        onClick={() => handleSetCurrent(v)}
                        className={`${ADMIN_BTN_PRIMARY} min-h-[36px] px-4`}
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Set Current</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => openEditRelease(v)}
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

      {/* Upload New Release Drawer */}
      <AdminDrawerModal
        open={uploadOpen}
        title="Upload Release"
        onClose={() => setUploadOpen(false)}
      >
        <form onSubmit={handleUploadRelease} className="space-y-4">
          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Product *
            </label>
            <select
              value={selectedUploadProduct?.id ?? ''}
              onChange={(e) => {
                setTargetProductId(e.target.value);
                setUploadError(null);
                setNewFile(null);
                setDetectedSummary(null);
              }}
              className="mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            >
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.category} · v{p.version})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              New Version Number *
            </label>
            <input
              type="text"
              required
              value={newVersion}
              onChange={(e) => setNewVersion(e.target.value)}
              placeholder="Auto-fills on upload or enter e.g. 1.2.0"
              className="font-mono-tabular mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Release Notes
            </label>
            <textarea
              rows={3}
              value={newNotes}
              onChange={(e) => setNewNotes(e.target.value)}
              placeholder="What changed in this release..."
              className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            />
          </div>

          <div className="space-y-3 rounded-[18px] border border-[#E5E5E5] bg-[#FAFAFA] p-4 dark:border-[#242424] dark:bg-[#181818]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <label className={`${ADMIN_BTN_PRIMARY} cursor-pointer`}>
                <Upload className="h-3.5 w-3.5" />
                <span className="max-w-[220px] truncate">{newFile ? newFile.name : 'Choose Release File'}</span>
                <input
                  type="file"
                  accept={
                    selectedUploadProduct
                      ? getPackageAcceptAttr(
                          selectedUploadProduct.category,
                          selectedUploadProduct.subCategory
                        )
                      : undefined
                  }
                  onChange={(e) => void handleSelectReleaseFile(e.target.files?.[0] ?? null)}
                  className="sr-only"
                />
              </label>

              <span className="text-[11px] font-medium text-[#737373] dark:text-[#8A8A8A]">
                Auto-detects format &amp; version
              </span>
            </div>

            {supportedFormats.length > 0 && (
              <div className="flex items-center gap-2 border-t border-[#E5E5E5] pt-2.5 dark:border-[#242424]">
                <span className="shrink-0 text-[11px] font-semibold text-[#737373] dark:text-[#808080]">
                  Supported
                </span>
                <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar">
                  {supportedFormats.map((fmt) => {
                    const matched = newFile && getExtensionUpper(newFile.name) === fmt;
                    return (
                      <span
                        key={fmt}
                        className={`font-mono-tabular inline-flex min-h-[24px] shrink-0 items-center rounded-full px-2 text-[10px] font-semibold ${
                          matched
                            ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                            : 'border border-[#E5E5E5] bg-white text-[#525252] dark:border-[#262626] dark:bg-[#121212] dark:text-[#A3A3A3]'
                        }`}
                      >
                        .{fmt.toLowerCase()}
                      </span>
                    );
                  })}
                </div>
              </div>
            )}

            {detectedSummary && (
              <p className="font-mono-tabular text-[11px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                {detectedSummary}
              </p>
            )}

            {uploadPct !== null && (
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-[#2E2E2E]">
                <div
                  className="h-full rounded-full bg-[#090909] transition-all dark:bg-white"
                  style={{ width: `${uploadPct}%` }}
                />
              </div>
            )}
            {uploadError && (
              <p className="text-[12px] font-semibold text-[#DC2626] dark:text-[#FCA5A5]">
                {uploadError}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              disabled={uploadPct !== null}
              onClick={() => setUploadOpen(false)}
              className={ADMIN_BTN_SUBTLE}
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadPct !== null}
              className={ADMIN_BTN_PRIMARY}
            >
              {uploadPct !== null ? `Uploading ${uploadPct}%` : 'Upload & Publish'}
            </button>
          </div>
        </form>
      </AdminDrawerModal>

      {/* Edit Release Drawer */}
      <AdminDrawerModal
        open={Boolean(editingVersion)}
        title={editingVersion ? `Edit v${editingVersion.version}` : ''}
        subtitle={editingVersion?.file_name}
        onClose={() => setEditingVersion(null)}
      >
        <form onSubmit={handleSaveReleaseEdit} className="space-y-4">
          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Release Date (YYYY-MM-DD)
            </label>
            <input
              type="text"
              value={editDate}
              onChange={(e) => setEditDate(e.target.value)}
              className="font-mono-tabular mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            />
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Release Status
            </label>
            <select
              value={editStatus}
              onChange={(e) =>
                setEditStatus(e.target.value as 'published' | 'unpublished' | 'archived')
              }
              className="mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            >
              <option value="published">Published</option>
              <option value="unpublished">Unpublished</option>
              <option value="archived">Archived</option>
            </select>
          </div>

          <div>
            <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
              Release Notes
            </label>
            <textarea
              rows={4}
              value={editNotes}
              onChange={(e) => setEditNotes(e.target.value)}
              className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setEditingVersion(null)}
              className={ADMIN_BTN_SUBTLE}
            >
              Cancel
            </button>
            <button type="submit" disabled={savingEdit} className={ADMIN_BTN_PRIMARY}>
              {savingEdit ? 'Saving...' : 'Save Release'}
            </button>
          </div>
        </form>
      </AdminDrawerModal>
    </div>
  );
};
