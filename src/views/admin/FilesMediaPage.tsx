import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, HardDrive, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type {
  DriveAuditSnapshot,
  ProductMediaItem,
  ProductVersionRecord,
} from '../../types/store';
import { toFiniteNumber } from '../../utils/catalog';
import { formatBytesReadable } from '../../utils/productFormats';
import { DriveMediaImage } from '../../components/DriveMediaImage';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminSegmentedTabs,
  AdminStatStrip,
  AdminStatusBadge,
  AdminStudioBadge,
  AdminSurface,
  formatShortDateTime,
} from './AdminShared';

export const FilesMediaPage: React.FC = () => {
  const { products, reconcileDrive, deleteProductMedia, showToast } = useStore();

  const [tab, setTab] = useState<'media' | 'binaries' | 'audits'>('media');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [media, setMedia] = useState<ProductMediaItem[]>([]);
  const [versions, setVersions] = useState<ProductVersionRecord[]>([]);
  const [audits, setAudits] = useState<DriveAuditSnapshot[]>([]);

  const [verifyingId, setVerifyingId] = useState<string | null>(null);
  const [verifiedResults, setVerifiedResults] = useState<
    Record<string, { exists: boolean; checkedAt: string }>
  >({});
  const [runningAudit, setRunningAudit] = useState(false);
  const [deleteMediaTarget, setDeleteMediaTarget] = useState<ProductMediaItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const productNameMap = useMemo(() => {
    const m = new Map<string, string>();
    for (const p of products) m.set(p.id, p.name);
    return m;
  }, [products]);

  const loadFiles = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.listFilesOverview();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Could not inspect Google Drive files.');
      return;
    }
    setMedia(res.data.media);
    setVersions(res.data.versions);
    setAudits(res.data.audits);
  }, []);

  useEffect(() => {
    loadFiles();
  }, [loadFiles]);

  const filteredMedia = useMemo(() => {
    const q = search.trim().toLowerCase();
    return media.filter((m) => {
      if (!q) return true;
      const pName = m.productId ? productNameMap.get(m.productId) || '' : '';
      return (
        m.fileName.toLowerCase().includes(q) ||
        m.mediaType.toLowerCase().includes(q) ||
        m.driveFileId.toLowerCase().includes(q) ||
        pName.toLowerCase().includes(q)
      );
    });
  }, [media, productNameMap, search]);

  const filteredBinaries = useMemo(() => {
    const q = search.trim().toLowerCase();
    return versions.filter((v) => {
      if (!q) return true;
      const pName = productNameMap.get(v.product_id) || '';
      return (
        v.file_name.toLowerCase().includes(q) ||
        v.version.toLowerCase().includes(q) ||
        (v.drive_file_id || '').toLowerCase().includes(q) ||
        pName.toLowerCase().includes(q)
      );
    });
  }, [productNameMap, search, versions]);

  const totalBytes = useMemo(() => {
    const mBytes = media.reduce((s, item) => s + Math.max(0, toFiniteNumber(item.fileSizeBytes, 0)), 0);
    const vBytes = versions.reduce((s, v) => s + Math.max(0, toFiniteNumber(v.file_size_bytes, 0)), 0);
    return mBytes + vBytes;
  }, [media, versions]);

  const handleVerifyDriveFile = async (rowId: string, driveFileId?: string | null) => {
    if (!driveFileId) {
      setVerifiedResults((prev) => ({
        ...prev,
        [rowId]: { exists: false, checkedAt: new Date().toISOString() },
      }));
      showToast('No Google Drive file ID recorded.');
      return;
    }

    setVerifyingId(rowId);
    const res = await adminApi.verifySingleFile(driveFileId);
    setVerifyingId(null);

    if (!res.ok || !res.data) {
      showToast(res.error || 'Drive check failed.');
      return;
    }

    setVerifiedResults((prev) => ({
      ...prev,
      [rowId]: { exists: res.data!.exists, checkedAt: new Date().toISOString() },
    }));
    showToast(
      res.data.exists
        ? 'Verified: File is intact and accessible in Google Drive.'
        : 'Alert: File missing or inaccessible in Google Drive.'
    );
  };

  const handleRunFullAudit = async () => {
    setRunningAudit(true);
    const res = await reconcileDrive();
    setRunningAudit(false);
    if (!res.ok) {
      showToast(res.error || 'Full Drive audit failed.');
      return;
    }
    showToast('Completed full Google Drive file integrity audit.');
    await loadFiles();
  };

  const handleConfirmDeleteMedia = async () => {
    if (!deleteMediaTarget) return;
    setDeleting(true);
    const res = await deleteProductMedia(deleteMediaTarget.id, deleteMediaTarget.productId || '');
    setDeleting(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to delete artwork.');
      return;
    }
    showToast(`Deleted ${deleteMediaTarget.fileName}.`);
    setDeleteMediaTarget(null);
    await loadFiles();
  };

  const latestAudit = audits[0];
  const latestMissingCount = latestAudit
    ? toFiniteNumber(latestAudit.missing_binaries_count, 0) +
      toFiniteNumber(latestAudit.missing_media_count, 0)
    : null;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Files & Media"
        subtitle="Google Drive asset verification, binaries, and integrity audits."
        action={
          <button
            type="button"
            disabled={runningAudit}
            onClick={handleRunFullAudit}
            className={ADMIN_BTN_PRIMARY}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${runningAudit ? 'animate-spin' : ''}`} />
            <span>{runningAudit ? 'Auditing...' : 'Run Drive Audit'}</span>
          </button>
        }
      />

      <AdminStatStrip
        columns={4}
        items={[
          { label: 'Public Artwork', value: media.length, accent: 'blue' },
          { label: 'Release Binaries', value: versions.length, accent: 'teal' },
          { label: 'Tracked Storage', value: formatBytesReadable(totalBytes), accent: 'indigo' },
          {
            label: 'Missing Files',
            value: latestMissingCount !== null ? latestMissingCount : '—',
            accent: latestMissingCount && latestMissingCount > 0 ? 'rose' : 'emerald',
          },
        ]}
      />

      {error && <AdminErrorBanner message={error} onRetry={loadFiles} />}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AdminSegmentedTabs
          layoutId="files-tab"
          value={tab}
          onChange={(id) => setTab(id as 'media' | 'binaries' | 'audits')}
          items={[
            { id: 'media', label: 'Artwork', count: media.length },
            { id: 'binaries', label: 'Release Binaries', count: versions.length },
            { id: 'audits', label: 'Drive Audits', count: audits.length },
          ]}
        />

        {tab !== 'audits' && (
          <AdminFilterBar
            className="sm:w-64 sm:shrink-0"
            searchValue={search}
            onSearchChange={setSearch}
            searchPlaceholder="Filter filename, product, ID..."
          />
        )}
      </div>

      {loading ? (
        <AdminLoadingState label="Inspecting Google Drive assets..." />
      ) : tab === 'media' ? (
        filteredMedia.length === 0 ? (
          <AdminEmptyState
            title="No public artwork uploaded"
            description="Upload icons, WebP screenshots, previews, or collection hero artwork from Products or Collections."
          />
        ) : (
          <AdminSurface>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {filteredMedia.map((m) => {
                const check = verifiedResults[m.id];
                const linkedName = m.productId
                  ? productNameMap.get(m.productId) || m.productId
                  : m.collectionId
                  ? `Collection: ${m.collectionId}`
                  : 'Unlinked';
                return (
                  <article
                    key={m.id}
                    className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="store-icon-shadow h-11 w-11 shrink-0 overflow-hidden rounded-[12px] bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                        <DriveMediaImage
                          src={m.url}
                          alt={m.fileName}
                          className="h-full w-full object-cover"
                        />
                      </div>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <p className="truncate text-[13.5px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {m.fileName}
                          </p>
                          {check && (
                            <AdminStatusBadge
                              label={check.exists ? 'Drive OK' : 'Missing'}
                              emphasis="solid"
                            />
                          )}
                        </div>
                        <p className="mt-0.5 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                          {linkedName} · <span className="capitalize">{m.mediaType}</span> ·{' '}
                          <span className="font-mono-tabular">
                            {formatBytesReadable(m.fileSizeBytes)}
                          </span>
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 sm:shrink-0">
                      <button
                        type="button"
                        disabled={verifyingId === m.id}
                        onClick={() => handleVerifyDriveFile(m.id, m.driveFileId)}
                        className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-4`}
                      >
                        {verifyingId === m.id ? 'Checking...' : 'Verify'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteMediaTarget(m)}
                        aria-label={`Delete ${m.fileName}`}
                        title="Delete"
                        className={`${ADMIN_ICON_BTN} hover:bg-[#EF4444]/12 hover:text-[#DC2626] dark:hover:bg-[#EF4444]/20 dark:hover:text-[#FCA5A5]`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </AdminSurface>
        )
      ) : tab === 'binaries' ? (
        filteredBinaries.length === 0 ? (
          <AdminEmptyState
            title="No downloadable binaries uploaded"
            description="Private downloadable installers uploaded in the Product Editor or Versions page will appear here."
          />
        ) : (
          <AdminSurface>
            <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
              {filteredBinaries.map((v) => {
                const check = verifiedResults[v.id];
                const prodName = productNameMap.get(v.product_id) || v.product_id;
                return (
                  <article
                    key={v.id}
                    className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <AdminStudioBadge gradient="from-[#06B6D4] to-[#0284C7]" size="sm">
                        <HardDrive className="h-4 w-4" />
                      </AdminStudioBadge>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <p className="truncate text-[13.5px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                            {v.file_name}
                          </p>
                          <AdminStatusBadge
                            label={v.upload_status}
                            emphasis={v.upload_status === 'ready' ? 'solid' : 'subtle'}
                          />
                          {check && (
                            <AdminStatusBadge
                              label={check.exists ? 'Drive OK' : 'Missing'}
                              emphasis="solid"
                            />
                          )}
                        </div>
                        <p className="font-mono-tabular mt-0.5 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                          {prodName} · v{v.version} · {v.file_format} · {v.file_size_label} ·{' '}
                          {v.status}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={verifyingId === v.id}
                      onClick={() => handleVerifyDriveFile(v.id, v.drive_file_id)}
                      className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-4`}
                    >
                      {verifyingId === v.id ? 'Checking...' : 'Verify Binary'}
                    </button>
                  </article>
                );
              })}
            </div>
          </AdminSurface>
        )
      ) : audits.length === 0 ? (
        <AdminEmptyState
          title="No Drive audits recorded yet"
          description='Run "Run Drive Audit" above to verify folders, product.json files, media, and release binaries.'
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {audits.map((a) => {
              const missingBinaries = toFiniteNumber(a.missing_binaries_count, 0);
              const missingMedia = toFiniteNumber(a.missing_media_count, 0);
              const totalProducts = toFiniteNumber(a.total_products, 0);
              const repairedCount = toFiniteNumber(a.repaired_count, 0);
              const missingCount = missingBinaries + missingMedia;
              return (
                <article key={a.id} className="px-5 py-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-[13px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {missingCount > 0 ? (
                        <ShieldAlert className="h-4 w-4 shrink-0 text-[#DC2626] dark:text-[#FF6961]" />
                      ) : (
                        <CheckCircle2 className="h-4 w-4 shrink-0 text-[#0B8F5F] dark:text-[#30D158]" />
                      )}
                      <span className="font-mono-tabular">
                        {totalProducts} products · {repairedCount} repaired · {missingBinaries}{' '}
                        missing binaries · {missingMedia} missing media
                      </span>
                    </div>
                    <span className="font-mono-tabular text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                      {formatShortDateTime(a.created_at)}
                    </span>
                  </div>

                  {(a.report.missingDriveBinaries.length > 0 ||
                    a.report.missingDriveMedia.length > 0) && (
                    <div className="mt-3 space-y-1 border-t border-black/[0.06] pt-2.5 text-[12px] font-medium text-[#515154] dark:border-white/[0.08] dark:text-[#A1A1A6]">
                      {a.report.missingDriveBinaries.map((mb, i) => (
                        <p key={`mb-${i}`}>
                          Missing binary: {mb.fileName} (v{mb.version})
                        </p>
                      ))}
                      {a.report.missingDriveMedia.map((mm, i) => (
                        <p key={`mm-${i}`}>Missing media: {mm.fileName}</p>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        </AdminSurface>
      )}

      <AdminConfirmDialog
        open={Boolean(deleteMediaTarget)}
        title={`Remove "${deleteMediaTarget?.fileName}"?`}
        description="Deletes this artwork from Google Drive and updates the product listing."
        confirmLabel="Remove File"
        tone="danger"
        busy={deleting}
        onCancel={() => setDeleteMediaTarget(null)}
        onConfirm={handleConfirmDeleteMedia}
      />
    </div>
  );
};
