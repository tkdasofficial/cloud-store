import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CheckCircle2, HardDrive, RefreshCw, ShieldAlert, Trash2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type {
  DriveAuditSnapshot,
  ProductMediaItem,
  ProductVersionRecord,
} from '../../types/store';
import { formatBytesReadable } from '../../utils/productFormats';
import {
  AdminConfirmDialog,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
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
    const mBytes = media.reduce((s, item) => s + item.fileSizeBytes, 0);
    const vBytes = versions.reduce((s, v) => s + Number(v.file_size_bytes || 0), 0);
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

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Files & Media"
        subtitle="Inspect public storefront artwork separately from private downloadable release binaries."
        action={
          <button
            type="button"
            disabled={runningAudit}
            onClick={handleRunFullAudit}
            className="inline-flex min-h-[42px] items-center gap-1.5 whitespace-nowrap rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${runningAudit ? 'animate-spin' : ''}`} />
            <span>{runningAudit ? 'Auditing...' : 'Run Drive Audit'}</span>
          </button>
        }
      />

      <AdminStatStrip
        columns={4}
        items={[
          { label: 'Public Artwork', value: media.length },
          { label: 'Release Binaries', value: versions.length },
          { label: 'Tracked Storage', value: formatBytesReadable(totalBytes) },
          {
            label: 'Missing Files (Audit)',
            value: latestAudit
              ? latestAudit.missing_binaries_count + latestAudit.missing_media_count
              : '—',
          },
        ]}
      />

      {error && <AdminErrorBanner message={error} onRetry={loadFiles} />}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            { id: 'media', label: `Public Artwork (${media.length})` },
            { id: 'binaries', label: `Release Binaries (${versions.length})` },
            { id: 'audits', label: `Drive Audits (${audits.length})` },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[36px] shrink-0 whitespace-nowrap rounded-full px-4 text-[12px] font-semibold transition-colors ${
              tab === item.id
                ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {tab !== 'audits' && (
        <AdminFilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Filter by filename, product, or Drive ID..."
        />
      )}

      {loading ? (
        <AdminLoadingState label="Inspecting Google Drive assets..." />
      ) : tab === 'media' ? (
        filteredMedia.length === 0 ? (
          <AdminEmptyState
            title="No public artwork uploaded"
            description="Upload icons, WebP screenshots, previews, or collection hero artwork from Products or Collections."
          />
        ) : (
          <div className="space-y-2.5">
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
                  className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px] bg-[#F5F5F5] dark:bg-[#1E1E1E]">
                      <img src={m.url} alt={m.fileName} className="h-full w-full object-cover" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[13px] font-bold text-[#090909] dark:text-white">{m.fileName}</p>
                        <AdminStatusBadge label={m.mediaType} />
                        {check && (
                          <AdminStatusBadge
                            label={check.exists ? 'Drive OK' : 'Missing'}
                            emphasis={check.exists ? 'solid' : 'subtle'}
                          />
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#808080]">
                        {linkedName} · {m.mimeType} · {formatBytesReadable(m.fileSizeBytes)}
                      </p>
                      <p className="font-mono-tabular truncate text-[11px] text-[#737373] dark:text-[#808080]">
                        Drive ID: {m.driveFileId}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 sm:shrink-0">
                    <button
                      type="button"
                      disabled={verifyingId === m.id}
                      onClick={() => handleVerifyDriveFile(m.id, m.driveFileId)}
                      className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                    >
                      {verifyingId === m.id ? 'Checking...' : 'Verify'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteMediaTarget(m)}
                      aria-label={`Delete ${m.fileName}`}
                      className="flex h-[38px] w-[38px] items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#090909] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )
      ) : tab === 'binaries' ? (
        filteredBinaries.length === 0 ? (
          <AdminEmptyState
            title="No downloadable binaries uploaded"
            description="Private downloadable installers uploaded in the Product Editor or Versions page will appear here."
          />
        ) : (
          <div className="space-y-2.5">
            {filteredBinaries.map((v) => {
              const check = verifiedResults[v.id];
              const prodName = productNameMap.get(v.product_id) || v.product_id;
              return (
                <article
                  key={v.id}
                  className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                      <HardDrive className="h-4 w-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate text-[13px] font-bold text-[#090909] dark:text-white">{v.file_name}</p>
                        <AdminStatusBadge label={v.file_format} />
                        <AdminStatusBadge
                          label={v.upload_status}
                          emphasis={v.upload_status === 'ready' ? 'solid' : 'subtle'}
                        />
                        {check && (
                          <AdminStatusBadge
                            label={check.exists ? 'Drive OK' : 'Missing'}
                            emphasis={check.exists ? 'solid' : 'subtle'}
                          />
                        )}
                      </div>
                      <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#808080]">
                        {prodName} · v{v.version} · {v.file_size_label}
                      </p>
                      <p className="font-mono-tabular truncate text-[11px] text-[#737373] dark:text-[#808080]">
                        Drive File: {v.drive_file_id || 'Missing'} · Release: {v.status}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    disabled={verifyingId === v.id}
                    onClick={() => handleVerifyDriveFile(v.id, v.drive_file_id)}
                    className="min-h-[38px] shrink-0 rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                  >
                    {verifyingId === v.id ? 'Checking...' : 'Verify Binary'}
                  </button>
                </article>
              );
            })}
          </div>
        )
      ) : audits.length === 0 ? (
        <AdminEmptyState
          title="No Drive audits recorded yet"
          description='Run "Run Drive Audit" above to verify folders, product.json files, media, and release binaries.'
        />
      ) : (
        <div className="space-y-3">
          {audits.map((a) => {
            const missingCount = a.missing_binaries_count + a.missing_media_count;
            return (
              <article
                key={a.id}
                className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#090909] dark:text-white">
                    {missingCount > 0 ? (
                      <ShieldAlert className="h-4 w-4 shrink-0 text-[#090909] dark:text-white" />
                    ) : (
                      <CheckCircle2 className="h-4 w-4 shrink-0 text-[#090909] dark:text-white" />
                    )}
                    <span>
                      Audit: {a.total_products} products · {a.repaired_count} repaired ·{' '}
                      {a.missing_binaries_count} missing binaries · {a.missing_media_count}{' '}
                      missing media
                    </span>
                  </div>
                  <span className="font-mono-tabular rounded-full bg-[#F5F5F5] px-2.5 py-0.5 text-[11px] font-medium text-[#525252] dark:bg-[#262626] dark:text-[#B3B3B3]">
                    {formatShortDateTime(a.created_at)}
                  </span>
                </div>

                {(a.report.missingDriveBinaries.length > 0 ||
                  a.report.missingDriveMedia.length > 0) && (
                  <div className="mt-3 space-y-1 rounded-[18px] border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[12px] font-medium text-[#090909] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white">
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
      )}

      <AdminConfirmDialog
        open={Boolean(deleteMediaTarget)}
        title={`Remove "${deleteMediaTarget?.fileName}"?`}
        description="Deletes this artwork from Google Drive and updates the product listing."
        confirmLabel="Remove File"
        busy={deleting}
        onCancel={() => setDeleteMediaTarget(null)}
        onConfirm={handleConfirmDeleteMedia}
      />
    </div>
  );
};
