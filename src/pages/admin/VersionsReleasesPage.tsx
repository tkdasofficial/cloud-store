import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Check, Edit3, GitBranch, Plus, Upload } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { ProductCategory, ProductVersionRecord } from '../../types/store';
import {
  getExtensionUpper,
  getPackageAcceptAttr,
  validateClientPackageFile,
} from '../../utils/productFormats';
import {
  compilePackageFormat,
  getAvailableCompilationTargets,
  isDirectInstallFormat,
} from '../../utils/formatCompiler';
import {
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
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
  const [compileTarget, setCompileTarget] = useState<string>('ORIGINAL');
  const [compiling, setCompiling] = useState(false);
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

  const availableCompileTargets = useMemo(() => {
    if (!newFile || !selectedUploadProduct) return [];
    return getAvailableCompilationTargets(
      getExtensionUpper(newFile.name),
      selectedUploadProduct.category
    );
  }, [newFile, selectedUploadProduct]);

  const openUploadModal = () => {
    const first = products[0];
    setTargetProductId(first?.id ?? '');
    setNewVersion('');
    setNewNotes('');
    setNewFile(null);
    setCompileTarget('ORIGINAL');
    setCompiling(false);
    setUploadPct(null);
    setUploadError(null);
    setUploadOpen(true);
  };

  const handleSelectReleaseFile = (file: File | null) => {
    setNewFile(file);
    setUploadError(null);
    if (!file || !selectedUploadProduct) {
      setCompileTarget('ORIGINAL');
      return;
    }
    const ext = getExtensionUpper(file.name);
    const targets = getAvailableCompilationTargets(ext, selectedUploadProduct.category);
    const direct = isDirectInstallFormat(ext, selectedUploadProduct.category);
    const recommended = targets.find((t) => t.recommended);
    setCompileTarget(!direct && recommended ? recommended.targetFormat : 'ORIGINAL');
  };

  const handleUploadRelease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUploadProduct) return;
    if (!newVersion.trim() || !newFile) {
      setUploadError('Version number and release binary file are required.');
      return;
    }

    const srcCheck = await validateClientPackageFile(selectedUploadProduct.category, newFile);
    if (!srcCheck.valid) {
      setUploadError(srcCheck.error || 'Invalid release package file.');
      return;
    }

    let fileToUpload = newFile;
    if (compileTarget !== 'ORIGINAL') {
      try {
        setCompiling(true);
        setUploadError(null);
        const rawBytes = new Uint8Array(await newFile.arrayBuffer());
        const compiled = await compilePackageFormat({
          bytes: rawBytes,
          fileName: newFile.name,
          sourceFormat: getExtensionUpper(newFile.name),
          targetFormat: compileTarget,
          productName: selectedUploadProduct.name,
          author: selectedUploadProduct.developerOrAuthor,
        });
        const copy = new Uint8Array(compiled.bytes.byteLength);
        copy.set(compiled.bytes);
        fileToUpload = new File([copy], compiled.fileName, { type: compiled.mimeType });
      } catch (err) {
        setCompiling(false);
        setUploadError(err instanceof Error ? err.message : 'Format compilation failed.');
        return;
      } finally {
        setCompiling(false);
      }

      const compiledCheck = await validateClientPackageFile(
        selectedUploadProduct.category,
        fileToUpload
      );
      if (!compiledCheck.valid) {
        setUploadError(compiledCheck.error || 'Compiled output failed format validation.');
        return;
      }
    }

    setUploadError(null);
    setUploadPct(1);
    const res = await uploadProductPackage(
      selectedUploadProduct.id,
      newVersion.trim(),
      newNotes.trim() || `Release v${newVersion.trim()}`,
      fileToUpload,
      (pct) => setUploadPct(pct)
    );
    setUploadPct(null);

    if (!res.ok) {
      setUploadError(res.error || 'Release upload failed.');
      return;
    }

    setUploadOpen(false);
    showToast(`Uploaded v${newVersion.trim()} (${fileToUpload.name}).`);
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
        action={
          <button
            type="button"
            disabled={products.length === 0}
            onClick={openUploadModal}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-45 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
          className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white"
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
          className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white"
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
        <div className="space-y-2">
          {filtered.map((v) => {
            const prod = productMap.get(v.product_id);
            return (
              <article
                key={v.id}
                className="flex flex-col gap-3 rounded-[20px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                    <GitBranch className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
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
                    <p className="font-mono-tabular mt-0.5 truncate text-[11px] text-[#737373] dark:text-[#808080]">
                      {v.file_name} · {v.file_size_label} · {v.release_date}
                    </p>
                    {v.release_notes && (
                      <p className="mt-1 line-clamp-1 text-[12px] text-[#525252] dark:text-[#B3B3B3]">
                        {v.release_notes}
                      </p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                  {!v.is_current && (
                    <button
                      type="button"
                      onClick={() => handleSetCurrent(v)}
                      className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                    >
                      <Check className="h-3.5 w-3.5" />
                      <span>Set Current</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => openEditRelease(v)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-full bg-[#F5F5F5] px-3.5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Upload New Release Modal */}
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
                setCompileTarget('ORIGINAL');
              }}
              className="mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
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
              placeholder="e.g. 1.2.0"
              className="font-mono-tabular mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[14px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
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
              className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            />
          </div>

          <div className="space-y-3 rounded-[20px] bg-[#F5F5F5] p-4 dark:bg-[#1E1E1E]">
            <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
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
                onChange={(e) => handleSelectReleaseFile(e.target.files?.[0] ?? null)}
                className="sr-only"
              />
            </label>

            {newFile && availableCompileTargets.length > 0 && (
              <div>
                <label className="text-[11px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Format Compilation
                </label>
                <select
                  aria-label="Compilation output format"
                  value={compileTarget}
                  onChange={(e) => setCompileTarget(e.target.value)}
                  className="mt-1 min-h-[40px] w-full rounded-xl border border-[#E5E5E5] bg-white px-3 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
                >
                  <option value="ORIGINAL">
                    Original (.{getExtensionUpper(newFile.name).toLowerCase()})
                  </option>
                  {availableCompileTargets.map((t) => (
                    <option key={t.targetFormat} value={t.targetFormat}>
                      {t.label}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {uploadPct !== null && (
              <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-[#2E2E2E]">
                <div
                  className="h-full rounded-full bg-[#090909] transition-all dark:bg-white"
                  style={{ width: `${uploadPct}%` }}
                />
              </div>
            )}
            {uploadError && (
              <p className="text-[12px] font-semibold text-[#090909] dark:text-white">
                {uploadError}
              </p>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={uploadPct !== null || compiling}
              onClick={() => setUploadOpen(false)}
              className="min-h-[42px] rounded-full bg-[#F5F5F5] px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadPct !== null || compiling}
              className="min-h-[42px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              {compiling
                ? 'Compiling...'
                : uploadPct !== null
                ? `Uploading ${uploadPct}%`
                : 'Upload & Publish'}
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
              className="font-mono-tabular mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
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
              className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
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
              className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[13px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setEditingVersion(null)}
              className="min-h-[42px] rounded-full bg-[#F5F5F5] px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingEdit}
              className="min-h-[42px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              {savingEdit ? 'Saving...' : 'Save Release'}
            </button>
          </div>
        </form>
      </AdminDrawerModal>
    </div>
  );
};
