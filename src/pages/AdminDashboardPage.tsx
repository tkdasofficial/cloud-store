import React, { useEffect, useMemo, useState } from 'react';
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Cloud,
  Edit3,
  FolderSync,
  Image as ImageIcon,
  Layers,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type {
  DriveReconcileReport,
  Product,
  ProductCategory,
  ProductMediaItem,
  PublishStatus,
} from '../types/store';
import { formatPrice, validatePublishReadiness } from '../utils/catalog';
import {
  formatBytesReadable,
  getAllowedFormatsForProduct,
  getPackageAcceptAttr,
  validateClientMediaFile,
  validateClientPackageFile,
} from '../utils/productFormats';
import { ModalDialog } from '../components/StorePrimitives';
import { EmailTemplatesPreview } from '../components/EmailTemplatesPreview';

const RESERVED_FILTER_CHIPS = new Set(['for you', 'top charts', 'featured', 'latest', 'popular']);

const EMPTY_FORM: Partial<Product> = {
  name: '',
  category: 'apps',
  subCategory: 'Productivity',
  developerOrAuthor: '',
  publisherInfo: 'HEAVEN Cloud Labs',
  shortDescription: '',
  about: '',
  whatsNew: 'Initial release.',
  features: ['Built for Cloud Store'],
  requirements: ['Modern OS or Web Browser'],
  formats: ['APK'],
  platforms: ['Android'],
  languages: ['English'],
  tags: [],
  licenseType: 'HEAVEN Standard Digital License',
  version: '1.0.0',
  downloadSize: 'Pending upload',
  fileName: '',
  downloadAvailable: false,
  uploadStatus: 'missing_binary',
  priceCents: 0,
  artworkUrl: '',
  artworkVariant: 'monolith',
  screenshots: [],
  keywords: [],
  featured: false,
  popular: false,
  status: 'draft',
};

export const AdminDashboardPage: React.FC = () => {
  const {
    currentUser,
    adminSessionVerified,
    goBack,
    navigate,
    signOut,
    products,
    users,
    downloads,
    purchases,
    collections,
    categoryConfig,
    adminLogs,
    verifyDriveConnection,
    createCategoryWithDrive,
    upsertProduct,
    deleteProduct,
    setProductStatus,
    uploadProductMedia,
    deleteProductMedia,
    fetchProductMedia,
    uploadProductPackage,
    syncProductJson,
    reconcileDrive,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<'products' | 'collections' | 'emails' | 'logs'>('products');
  const [statusFilter, setStatusFilter] = useState<'all' | PublishStatus>('all');
  const [driveAccountEmail, setDriveAccountEmail] = useState<string | null>(null);
  const [driveConnected, setDriveConnected] = useState<boolean | null>(null);
  const [reconciling, setReconciling] = useState(false);
  const [reconcileReport, setReconcileReport] = useState<DriveReconcileReport | null>(null);

  const [newCategoryInputs, setNewCategoryInputs] = useState<Record<ProductCategory, string>>({
    apps: '',
    games: '',
    books: '',
    assets: '',
  });
  const [addingCategory, setAddingCategory] = useState<ProductCategory | null>(null);

  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<Partial<Product>>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [savingForm, setSavingForm] = useState(false);

  const [inlineCategoryName, setInlineCategoryName] = useState('');
  const [creatingInlineCategory, setCreatingInlineCategory] = useState(false);

  const [mediaItems, setMediaItems] = useState<ProductMediaItem[]>([]);
  const [galleryUploadType, setGalleryUploadType] = useState<'screenshot' | 'preview' | 'promotional'>('screenshot');
  const [mediaUploading, setMediaUploading] = useState<string | null>(null);

  const [packageProgress, setPackageProgress] = useState<number | null>(null);
  const [packageUploadError, setPackageUploadError] = useState<string | null>(null);
  const [lastPackageFile, setLastPackageFile] = useState<File | null>(null);
  const [syncingJson, setSyncingJson] = useState(false);

  const [versionModalId, setVersionModalId] = useState<string | null>(null);
  const [nextVersion, setNextVersion] = useState('');
  const [nextNotes, setNextNotes] = useState('');
  const [nextPackageFile, setNextPackageFile] = useState<File | null>(null);
  const [versionUploadProgress, setVersionUploadProgress] = useState<number | null>(null);
  const [versionModalError, setVersionModalError] = useState<string | null>(null);

  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [busyProductId, setBusyProductId] = useState<string | null>(null);

  useEffect(() => {
    if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) return;
    let active = true;
    verifyDriveConnection().then((res) => {
      if (!active) return;
      if (res.ok) {
        setDriveConnected(true);
        setDriveAccountEmail(res.accountEmail ?? null);
      } else {
        setDriveConnected(false);
      }
    });
    return () => {
      active = false;
    };
  }, [adminSessionVerified, currentUser, verifyDriveConnection]);

  useEffect(() => {
    if (!editingId || editingId === 'new') {
      setMediaItems([]);
      return;
    }
    let active = true;
    fetchProductMedia(editingId).then((items) => {
      if (active) setMediaItems(items);
    });
    return () => {
      active = false;
    };
  }, [editingId, fetchProductMedia]);

  const stats = useMemo(
    () => ({
      total: products.length,
      published: products.filter((p) => p.status === 'published').length,
      drafts: products.filter((p) => p.status === 'draft' || p.status === 'review').length,
      users: users.length,
      downloads: downloads.length,
      purchases: purchases.length,
    }),
    [products, users, downloads, purchases]
  );

  const visibleProducts = useMemo(() => {
    if (statusFilter === 'all') return products;
    return products.filter((p) => p.status === statusFilter);
  }, [products, statusFilter]);

  const activeCategoryType = (form.category ?? 'apps') as ProductCategory;

  const availableSubCategories = useMemo(() => {
    const raw = categoryConfig[activeCategoryType] ?? [];
    const filtered = raw.filter((c) => !RESERVED_FILTER_CHIPS.has(c.toLowerCase()));
    if (form.subCategory && !filtered.some((c) => c.toLowerCase() === form.subCategory!.toLowerCase())) {
      return [...filtered, form.subCategory];
    }
    return filtered.length > 0 ? filtered : ['General'];
  }, [activeCategoryType, categoryConfig, form.subCategory]);

  const allowedFormatsForCurrent = useMemo(
    () => getAllowedFormatsForProduct(activeCategoryType, form.subCategory),
    [activeCategoryType, form.subCategory]
  );

  const versionModalProduct = useMemo(
    () => products.find((p) => p.id === versionModalId) ?? null,
    [products, versionModalId]
  );

  // Role + mandatory 2FA access gate
  if (!currentUser || currentUser.role !== 'admin' || !adminSessionVerified) {
    return (
      <div className="min-h-screen bg-white px-4 py-8 dark:bg-[#090909] sm:px-6">
        <div className="mx-auto max-w-lg">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#191919] dark:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="mt-8 rounded-3xl bg-[#FAFAFA] p-8 text-center dark:bg-[#121212]">
            <ShieldAlert className="mx-auto h-8 w-8 text-[#090909] dark:text-white" />
            <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] text-[#090909] dark:text-white">
              Administrator Access Required
            </h1>
            <p className="mt-2 text-sm text-[#888888]">
              Publishing controls and catalog management are restricted to 2FA-verified HEAVEN
              administrators.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/auth')}
                className="min-h-[44px] rounded-full bg-[#090909] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
              >
                Sign In as Admin
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="min-h-[44px] rounded-full bg-[#EFEFEF] px-6 py-2.5 text-xs font-semibold dark:bg-[#1F1F1F]"
              >
                Return to Store
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const startCreate = () => {
    setForm({ ...EMPTY_FORM });
    setFormErrors([]);
    setMediaItems([]);
    setPackageProgress(null);
    setPackageUploadError(null);
    setLastPackageFile(null);
    setInlineCategoryName('');
    setEditingId('new');
  };

  const startEdit = (product: Product) => {
    setForm({ ...product });
    setFormErrors([]);
    setPackageProgress(null);
    setPackageUploadError(product.uploadError ?? null);
    setLastPackageFile(null);
    setInlineCategoryName('');
    setEditingId(product.id);
  };

  const handleCategoryTypeChange = (nextCategory: ProductCategory) => {
    const typeSubs = (categoryConfig[nextCategory] ?? []).filter(
      (c) => !RESERVED_FILTER_CHIPS.has(c.toLowerCase())
    );
    const defaultSub = typeSubs[0] || 'General';
    const nextAllowed = getAllowedFormatsForProduct(nextCategory, defaultSub);
    const defaultFormats =
      nextCategory === 'apps'
        ? ['APK']
        : (form.formats ?? []).filter((f) => nextAllowed.includes(f)).length > 0
        ? (form.formats ?? []).filter((f) => nextAllowed.includes(f))
        : [nextAllowed[0]];

    const defaultPlatforms =
      nextCategory === 'apps'
        ? ['Android']
        : nextCategory === 'books'
        ? ['All Devices']
        : form.platforms && form.platforms.length > 0
        ? form.platforms
        : ['Cross-platform'];

    setForm((prev) => ({
      ...prev,
      category: nextCategory,
      subCategory: defaultSub,
      formats: defaultFormats,
      platforms: defaultPlatforms,
    }));
  };

  const toggleFormat = (fmt: string) => {
    if (activeCategoryType === 'apps') {
      setForm((prev) => ({ ...prev, formats: ['APK'] }));
      return;
    }
    setForm((prev) => {
      const current = prev.formats ?? [];
      const exists = current.includes(fmt);
      const next = exists ? current.filter((f) => f !== fmt) : [...current, fmt];
      return {
        ...prev,
        formats: next.length > 0 ? next : [fmt],
      };
    });
  };

  const buildSavePayload = (desiredStatus: PublishStatus): Partial<Product> => {
    const normalizedCategory = (form.category ?? 'apps') as ProductCategory;
    const normalizedFormats =
      normalizedCategory === 'apps'
        ? ['APK']
        : form.formats && form.formats.length > 0
        ? form.formats.filter((f) => allowedFormatsForCurrent.includes(f))
        : [allowedFormatsForCurrent[0]];

    return {
      ...form,
      id: editingId === 'new' ? undefined : (editingId as string),
      category: normalizedCategory,
      subCategory: form.subCategory?.trim() || 'General',
      developerOrAuthor: form.developerOrAuthor?.trim() || 'HEAVEN Studio',
      publisherInfo: form.publisherInfo?.trim() || 'HEAVEN Cloud Labs',
      shortDescription: form.shortDescription?.trim() || '',
      about: form.about?.trim() || form.shortDescription?.trim() || '',
      whatsNew: form.whatsNew?.trim() || 'Initial release.',
      formats: normalizedFormats.length > 0 ? normalizedFormats : [allowedFormatsForCurrent[0]],
      platforms: form.platforms && form.platforms.length > 0 ? form.platforms : ['Cross-platform'],
      languages: form.languages && form.languages.length > 0 ? form.languages : ['English'],
      tags: form.tags ?? [],
      keywords:
        form.keywords && form.keywords.length > 0
          ? form.keywords
          : [normalizedCategory, (form.subCategory ?? 'general').toLowerCase()],
      priceCents: Math.max(0, Number(form.priceCents ?? 0)),
      status: desiredStatus,
    };
  };

  const ensureDraftCreatedForUploads = async (): Promise<string | null> => {
    if (editingId && editingId !== 'new') return editingId;
    if (!form.name?.trim()) {
      setFormErrors(['Enter a Product Name first before uploading Drive media or packages.']);
      return null;
    }
    setSavingForm(true);
    const res = await upsertProduct(buildSavePayload('draft'));
    setSavingForm(false);
    if (!res.ok || !res.product) {
      setFormErrors([res.error || 'Could not create Drive product workspace.']);
      return null;
    }
    setEditingId(res.product.id);
    setForm(res.product);
    return res.product.id;
  };

  const saveProductForm = async (desiredStatus: PublishStatus) => {
    const candidate = buildSavePayload(desiredStatus);

    if (desiredStatus === 'published') {
      const check = validatePublishReadiness(candidate);
      if (!check.ready) {
        setFormErrors(check.errors);
        return;
      }
      if (!candidate.downloadAvailable && editingId === 'new') {
        setFormErrors(['Upload a release package before publishing directly, or save as Draft first.']);
        return;
      }
    } else if (!candidate.name?.trim()) {
      setFormErrors(['Product name is required even for drafts.']);
      return;
    }

    setSavingForm(true);
    setFormErrors([]);
    const res = await upsertProduct(candidate);
    setSavingForm(false);

    if (!res.ok || !res.product) {
      setFormErrors([res.error || 'Failed to save product.']);
      return;
    }

    setEditingId(null);
    showToast(
      desiredStatus === 'published'
        ? `${res.product.name} published & synced to Google Drive.`
        : `${res.product.name} saved (${desiredStatus}) & synced to Google Drive.`
    );
  };

  const handleCreateInlineCategory = async () => {
    const clean = inlineCategoryName.trim();
    if (!clean) return;
    setCreatingInlineCategory(true);
    const res = await createCategoryWithDrive(activeCategoryType, clean);
    setCreatingInlineCategory(false);
    if (!res.ok) {
      showToast(res.error || 'Could not create category folder.');
      return;
    }
    setForm((prev) => ({ ...prev, subCategory: clean }));
    setInlineCategoryName('');
    showToast(`Created "${clean}" folder in HEAVEN/App/${activeCategoryType}/`);
  };

  const handleMediaFileSelected = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const clientCheck = await validateClientMediaFile(mediaType, file);
    if (!clientCheck.valid) {
      showToast(clientCheck.error || 'Invalid artwork file.');
      return;
    }

    const productId = await ensureDraftCreatedForUploads();
    if (!productId) return;

    setMediaUploading(mediaType);
    const res = await uploadProductMedia(productId, mediaType, file);
    setMediaUploading(null);

    if (!res.ok) {
      showToast(res.error || 'Drive artwork upload failed.');
      return;
    }

    const updatedItems = await fetchProductMedia(productId);
    setMediaItems(updatedItems);
    if (mediaType === 'icon' && res.mediaUrl) {
      setForm((prev) => ({ ...prev, artworkUrl: res.mediaUrl, artworkVariant: 'image' }));
    } else if (mediaType === 'screenshot' && res.mediaUrl) {
      setForm((prev) => ({
        ...prev,
        screenshots: [...(prev.screenshots ?? []), res.mediaUrl!],
      }));
    }
    showToast(`Uploaded ${file.name} to Google Drive Public/${mediaType}.`);
  };

  const handleRemoveMediaItem = async (item: ProductMediaItem) => {
    if (!editingId || editingId === 'new') return;
    setMediaUploading(item.id);
    const res = await deleteProductMedia(item.id, editingId);
    setMediaUploading(null);
    if (!res.ok) {
      showToast(res.error || 'Failed to delete artwork.');
      return;
    }
    const updatedItems = await fetchProductMedia(editingId);
    setMediaItems(updatedItems);
    if (item.mediaType === 'icon') {
      setForm((prev) => ({ ...prev, artworkUrl: '', artworkVariant: 'monolith' }));
    } else if (item.mediaType === 'screenshot') {
      setForm((prev) => ({
        ...prev,
        screenshots: (prev.screenshots ?? []).filter((url) => url !== item.url),
      }));
    }
    showToast(`Removed ${item.fileName}.`);
  };

  const runPackageUpload = async (file: File) => {
    const clientCheck = await validateClientPackageFile(activeCategoryType, file);
    if (!clientCheck.valid) {
      setPackageUploadError(clientCheck.error || 'Invalid package file.');
      showToast(clientCheck.error || 'Invalid package file.');
      return;
    }

    const productId = await ensureDraftCreatedForUploads();
    if (!productId) return;

    setLastPackageFile(file);
    setPackageUploadError(null);
    setPackageProgress(1);
    const versionStr = form.version?.trim() || '1.0.0';
    const notesStr = form.whatsNew?.trim() || 'Release package upload.';

    const res = await uploadProductPackage(productId, versionStr, notesStr, file, (pct) =>
      setPackageProgress(pct)
    );

    if (!res.ok) {
      setPackageUploadError(res.error || 'Package upload failed.');
      setPackageProgress(null);
      showToast(res.error || 'Package upload failed.');
      return;
    }

    setPackageProgress(null);
    setPackageUploadError(null);
    setForm((prev) => ({
      ...prev,
      fileName: file.name,
      downloadSize: formatBytesReadable(file.size),
      downloadAvailable: true,
      uploadStatus: 'ready',
      uploadError: undefined,
    }));
    showToast(`Uploaded ${file.name} to Drive Versions/${versionStr}/`);
  };

  const handlePackageFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    await runPackageUpload(file);
  };

  const handleManualSyncJson = async () => {
    if (!editingId || editingId === 'new') return;
    setSyncingJson(true);
    const res = await syncProductJson(editingId);
    setSyncingJson(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to sync product.json.');
      return;
    }
    showToast('Synced product.json to Google Drive.');
  };

  const handlePublishStatusQuick = async (product: Product, next: PublishStatus) => {
    if (next === 'published') {
      const check = validatePublishReadiness(product);
      if (!check.ready) {
        showToast(check.errors[0]);
        return;
      }
      if (!product.downloadAvailable) {
        showToast('Upload a release package binary before publishing this product.');
        return;
      }
    }
    setBusyProductId(product.id);
    const res = await setProductStatus(product.id, next);
    setBusyProductId(null);
    if (!res.ok) {
      showToast(res.error || 'Failed to update status.');
      return;
    }
    showToast(`${product.name} status updated to ${next}.`);
  };

  const handleVersionBump = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionModalProduct || !nextVersion.trim()) return;
    if (!nextPackageFile) {
      setVersionModalError('Select the release package file to upload for this version.');
      return;
    }

    const check = await validateClientPackageFile(versionModalProduct.category, nextPackageFile);
    if (!check.valid) {
      setVersionModalError(check.error || 'Invalid package file.');
      return;
    }

    setVersionModalError(null);
    setVersionUploadProgress(1);

    const res = await uploadProductPackage(
      versionModalProduct.id,
      nextVersion.trim(),
      nextNotes.trim() || 'Maintenance update.',
      nextPackageFile,
      (pct) => setVersionUploadProgress(pct)
    );

    if (!res.ok) {
      setVersionUploadProgress(null);
      setVersionModalError(res.error || 'Version upload failed.');
      return;
    }

    setVersionUploadProgress(null);
    setVersionModalId(null);
    setNextPackageFile(null);
    showToast(`Uploaded and published version ${nextVersion.trim()} to Drive.`);
  };

  const handleReconcile = async () => {
    setReconciling(true);
    const res = await reconcileDrive();
    setReconciling(false);
    if (!res.ok || !res.report) {
      showToast(res.error || 'Drive reconciliation failed.');
      return;
    }
    setReconcileReport(res.report);
    showToast(`Verified ${res.report.totalProducts} products against Google Drive.`);
  };

  return (
    <div className="min-h-screen bg-white pb-16 dark:bg-[#090909]">
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              aria-label="Back"
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EAEAEA] dark:bg-[#191919] dark:text-white dark:hover:bg-[#252525]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                Publishing Dashboard
              </h1>
              <p className="text-[11px] text-[#888888]">
                {currentUser.email}
                {driveConnected === true && driveAccountEmail
                  ? ` · Drive: ${driveAccountEmail}`
                  : driveConnected === false
                  ? ' · Drive offline'
                  : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={reconciling}
              onClick={handleReconcile}
              className="hidden min-h-[40px] items-center gap-1.5 rounded-full bg-[#EFEFEF] px-4 py-2 text-[12px] font-medium text-[#090909] hover:bg-[#E5E5E5] disabled:opacity-60 dark:bg-[#1F1F1F] dark:text-white dark:hover:bg-[#2A2A2A] sm:inline-flex"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${reconciling ? 'animate-spin' : ''}`} />
              <span>{reconciling ? 'Syncing...' : 'Sync Drive'}</span>
            </button>
            <button
              type="button"
              onClick={signOut}
              className="inline-flex min-h-[40px] items-center rounded-full bg-[#EFEFEF] px-4 py-2 text-[12px] font-medium text-[#090909] hover:bg-[#E5E5E5] dark:bg-[#1F1F1F] dark:text-white dark:hover:bg-[#2A2A2A]"
            >
              Sign Out
            </button>
            <button
              type="button"
              onClick={startCreate}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#090909] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Product</span>
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-6xl px-4 pt-6 sm:px-6">
        {/* Metrics Overview */}
        <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {[
            { label: 'Total Products', value: stats.total },
            { label: 'Published', value: stats.published },
            { label: 'Draft / Review', value: stats.drafts },
            { label: 'Users', value: stats.users },
            { label: 'Downloads', value: stats.downloads },
            { label: 'Purchases', value: stats.purchases },
          ].map((m) => (
            <div key={m.label} className="rounded-2xl bg-[#FAFAFA] p-4 dark:bg-[#121212]">
              <p className="text-[11px] text-[#888888]">{m.label}</p>
              <p className="font-mono-tabular mt-1 text-[22px] font-semibold text-[#090909] dark:text-white">
                {m.value}
              </p>
            </div>
          ))}
        </section>

        {/* Drive Reconciliation Audit Banner */}
        {reconcileReport && (
          <section className="mt-4 rounded-2xl bg-[#FAFAFA] p-4 dark:bg-[#121212]">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#090909] dark:text-white">
                <Cloud className="h-4 w-4" />
                <span>
                  Drive Sync Audit: {reconcileReport.totalProducts} products checked ·{' '}
                  {reconcileReport.repairedProductFoldersOrJson.length} repaired ·{' '}
                  {reconcileReport.missingDriveBinaries.length} missing binaries ·{' '}
                  {reconcileReport.missingDriveMedia.length} missing media
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReconcileReport(null)}
                className="text-xs font-semibold text-[#888888] hover:text-[#090909] dark:hover:text-white"
              >
                Dismiss
              </button>
            </div>
          </section>
        )}

        {/* Tabs */}
        <div role="tablist" className="mt-6 flex flex-wrap items-center justify-between gap-3 pb-2">
          <div className="flex gap-2">
            {(
              [
                { id: 'products', label: 'Products' },
                { id: 'collections', label: 'Collections & Categories' },
                { id: 'emails', label: 'Email Templates' },
                { id: 'logs', label: 'Activity Logs' },
              ] as const
            ).map((t) => (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`min-h-[38px] rounded-full px-4 py-1.5 text-xs font-semibold transition-colors ${
                  tab === t.id
                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                    : 'text-[#888888] hover:text-[#090909] dark:hover:text-white'
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {tab === 'products' && (
            <div className="flex flex-wrap gap-1.5">
              {(['all', 'published', 'draft', 'review', 'unpublished', 'archived'] as const).map(
                (st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStatusFilter(st)}
                    className={`min-h-[32px] rounded-full px-3 py-1 text-[11px] font-medium capitalize transition-colors ${
                      statusFilter === st
                        ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                        : 'bg-[#F5F5F5] text-[#777777] hover:bg-[#EAEAEA] dark:bg-[#191919] dark:text-[#AAAAAA]'
                    }`}
                  >
                    {st}
                  </button>
                )
              )}
            </div>
          )}
        </div>

        {/* Product Editor Drawer/Form */}
        {editingId && (
          <section className="mt-4 rounded-3xl bg-[#FAFAFA] p-6 dark:bg-[#121212]">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
              <div>
                <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                  {editingId === 'new' ? 'Create New Product' : `Edit ${form.name}`}
                </h2>
                {editingId !== 'new' && (
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-[#888888]">
                    ID: {editingId}
                    {form.driveFolderId ? ` · Drive Folder: ${form.driveFolderId}` : ''}
                  </p>
                )}
              </div>
              <div className="flex items-center gap-3">
                {editingId !== 'new' && (
                  <button
                    type="button"
                    disabled={syncingJson}
                    onClick={handleManualSyncJson}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#EFEFEF] px-3.5 text-xs font-semibold hover:bg-[#E4E4E4] disabled:opacity-60 dark:bg-[#1F1F1F]"
                  >
                    <FolderSync className="h-3.5 w-3.5" />
                    <span>{syncingJson ? 'Syncing...' : 'Sync product.json'}</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setEditingId(null)}
                  className="text-xs font-semibold text-[#888888] hover:text-[#090909] dark:hover:text-white"
                >
                  Cancel
                </button>
              </div>
            </div>

            {formErrors.length > 0 && (
              <div role="alert" className="mt-4 rounded-2xl bg-[#EFEFEF] p-4 text-xs dark:bg-[#1F1F1F]">
                {formErrors.map((err) => (
                  <p key={err}>· {err}</p>
                ))}
              </div>
            )}

            <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="adm-name" className="block text-xs font-semibold">
                  Product Name
                </label>
                <input
                  id="adm-name"
                  type="text"
                  value={form.name ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-category" className="block text-xs font-semibold">
                  Product Type
                </label>
                <select
                  id="adm-category"
                  value={activeCategoryType}
                  onChange={(e) => handleCategoryTypeChange(e.target.value as ProductCategory)}
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                >
                  <option value="apps">Apps</option>
                  <option value="games">Games</option>
                  <option value="books">Books</option>
                  <option value="assets">Assets</option>
                </select>
              </div>

              <div>
                <label htmlFor="adm-subcat" className="block text-xs font-semibold">
                  Category (auto-creates Google Drive folder)
                </label>
                <div className="mt-1 flex gap-2">
                  <select
                    id="adm-subcat"
                    value={form.subCategory ?? availableSubCategories[0]}
                    onChange={(e) => setForm((f) => ({ ...f, subCategory: e.target.value }))}
                    className="h-11 flex-1 rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                  >
                    {availableSubCategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="mt-2 flex gap-2">
                  <input
                    type="text"
                    placeholder={`New ${activeCategoryType} category...`}
                    value={inlineCategoryName}
                    onChange={(e) => setInlineCategoryName(e.target.value)}
                    className="h-9 flex-1 rounded-full bg-white px-3 text-xs focus:outline-none dark:bg-[#191919]"
                  />
                  <button
                    type="button"
                    disabled={creatingInlineCategory || !inlineCategoryName.trim()}
                    onClick={handleCreateInlineCategory}
                    className="h-9 rounded-full bg-[#EFEFEF] px-3.5 text-xs font-semibold hover:bg-[#E4E4E4] disabled:opacity-50 dark:bg-[#222222]"
                  >
                    {creatingInlineCategory ? 'Creating...' : 'Create Folder'}
                  </button>
                </div>
              </div>

              <div>
                <label htmlFor="adm-dev" className="block text-xs font-semibold">
                  Developer / Author
                </label>
                <input
                  id="adm-dev"
                  type="text"
                  value={form.developerOrAuthor ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, developerOrAuthor: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-pub" className="block text-xs font-semibold">
                  Publisher Info
                </label>
                <input
                  id="adm-pub"
                  type="text"
                  value={form.publisherInfo ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, publisherInfo: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="adm-ver" className="block text-xs font-semibold">
                    Version
                  </label>
                  <input
                    id="adm-ver"
                    type="text"
                    value={form.version ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
                    className="font-mono-tabular mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                  />
                </div>
                <div>
                  <label htmlFor="adm-price" className="block text-xs font-semibold">
                    Price (cents, 0 = Free)
                  </label>
                  <input
                    id="adm-price"
                    type="number"
                    min={0}
                    value={form.priceCents ?? 0}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, priceCents: Math.max(0, Number(e.target.value)) }))
                    }
                    className="font-mono-tabular mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                  />
                </div>
              </div>

              {/* Type-Specific Allowed Formats */}
              <div className="sm:col-span-2">
                <div className="flex items-center justify-between gap-2">
                  <span className="block text-xs font-semibold">Allowed Download Formats</span>
                  {activeCategoryType === 'apps' && (
                    <span className="text-[11px] text-[#888888]">
                      Apps require compiled release .apk (.aab bundles rejected)
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  {allowedFormatsForCurrent.map((fmt) => {
                    const selected =
                      activeCategoryType === 'apps'
                        ? fmt === 'APK'
                        : (form.formats ?? []).includes(fmt);
                    return (
                      <button
                        key={fmt}
                        type="button"
                        onClick={() => toggleFormat(fmt)}
                        className={`min-h-[32px] rounded-full px-3 py-1 text-[11px] font-semibold transition-colors ${
                          selected
                            ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                            : 'bg-white text-[#666666] hover:bg-[#EFEFEF] dark:bg-[#191919] dark:text-[#AAAAAA]'
                        }`}
                      >
                        {fmt}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label htmlFor="adm-platforms" className="block text-xs font-semibold">
                  Platforms (comma separated)
                </label>
                <input
                  id="adm-platforms"
                  type="text"
                  value={(form.platforms ?? []).join(', ')}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      platforms: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-languages" className="block text-xs font-semibold">
                  Languages (comma separated)
                </label>
                <input
                  id="adm-languages"
                  type="text"
                  value={(form.languages ?? ['English']).join(', ')}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      languages: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-license" className="block text-xs font-semibold">
                  License Type
                </label>
                <input
                  id="adm-license"
                  type="text"
                  value={form.licenseType ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, licenseType: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-tags" className="block text-xs font-semibold">
                  Tags &amp; Keywords (comma separated)
                </label>
                <input
                  id="adm-tags"
                  type="text"
                  value={(form.keywords ?? []).join(', ')}
                  onChange={(e) => {
                    const list = e.target.value
                      .split(',')
                      .map((s) => s.trim())
                      .filter(Boolean);
                    setForm((f) => ({ ...f, keywords: list, tags: list }));
                  }}
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="adm-short" className="block text-xs font-semibold">
                  Short Description
                </label>
                <input
                  id="adm-short"
                  type="text"
                  value={form.shortDescription ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl bg-white px-3.5 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div className="sm:col-span-2">
                <label htmlFor="adm-about" className="block text-xs font-semibold">
                  Detailed About
                </label>
                <textarea
                  id="adm-about"
                  rows={3}
                  value={form.about ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, about: e.target.value }))}
                  className="mt-1 w-full rounded-xl bg-white p-3 text-sm focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-features" className="block text-xs font-semibold">
                  Key Features (one per line)
                </label>
                <textarea
                  id="adm-features"
                  rows={3}
                  value={(form.features ?? []).join('\n')}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      features: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="mt-1 w-full rounded-xl bg-white p-3 text-xs focus:outline-none dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-reqs" className="block text-xs font-semibold">
                  Requirements (one per line)
                </label>
                <textarea
                  id="adm-reqs"
                  rows={3}
                  value={(form.requirements ?? []).join('\n')}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      requirements: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="mt-1 w-full rounded-xl bg-white p-3 text-xs focus:outline-none dark:bg-[#191919]"
                />
              </div>

              {/* Public Artwork Gallery (Google Drive Public/) */}
              <div className="rounded-2xl bg-white p-4 dark:bg-[#191919]">
                <p className="text-xs font-semibold">Product Icon (PNG, WebP, or sanitized SVG)</p>
                <p className="mt-0.5 text-[11px] text-[#888888]">
                  Stored inside Product-ID/Public/Icon/
                </p>
                <div className="mt-3 flex items-center gap-3">
                  {form.artworkUrl ? (
                    <img
                      src={form.artworkUrl}
                      alt="Product icon preview"
                      className="h-12 w-12 rounded-xl object-cover bg-[#F5F5F5] dark:bg-[#141414]"
                    />
                  ) : (
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#F5F5F5] text-[#888888] dark:bg-[#141414]">
                      <ImageIcon className="h-4 w-4" />
                    </div>
                  )}
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-[#F5F5F5] px-4 text-xs font-medium hover:bg-[#EAEAEA] dark:bg-[#222222] dark:hover:bg-[#2C2C2C]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {mediaUploading === 'icon'
                        ? 'Uploading...'
                        : form.artworkUrl
                        ? 'Replace Icon'
                        : 'Upload Icon'}
                    </span>
                    <input
                      type="file"
                      accept=".png,.webp,.svg,image/png,image/webp,image/svg+xml"
                      className="sr-only"
                      disabled={Boolean(mediaUploading)}
                      onChange={(e) => handleMediaFileSelected(e, 'icon')}
                    />
                  </label>
                </div>
              </div>

              {/* Package Binary Uploader (Google Drive Versions/) */}
              <div className="rounded-2xl bg-white p-4 dark:bg-[#191919]">
                <p className="text-xs font-semibold">
                  Release Package Binary (Versions/{form.version || '1.0.0'}/)
                </p>
                <p className="mt-0.5 font-mono-tabular text-[11px] text-[#888888]">
                  {form.downloadAvailable
                    ? `${form.fileName} · ${form.downloadSize} (Ready)`
                    : 'No package uploaded yet'}
                </p>

                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-[#090909] px-4 text-xs font-medium text-white hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
                    <Upload className="h-3.5 w-3.5" />
                    <span>
                      {packageProgress !== null
                        ? `Uploading ${packageProgress}%`
                        : form.downloadAvailable
                        ? 'Replace Package'
                        : 'Upload Package'}
                    </span>
                    <input
                      type="file"
                      accept={getPackageAcceptAttr(activeCategoryType, form.subCategory)}
                      className="sr-only"
                      disabled={packageProgress !== null}
                      onChange={handlePackageFileChange}
                    />
                  </label>

                  {packageUploadError && lastPackageFile && packageProgress === null && (
                    <button
                      type="button"
                      onClick={() => runPackageUpload(lastPackageFile)}
                      className="min-h-[36px] rounded-full bg-[#EFEFEF] px-3.5 text-xs font-semibold dark:bg-[#242424]"
                    >
                      Retry Upload
                    </button>
                  )}
                </div>

                {packageProgress !== null && (
                  <div className="mt-3 h-1.5 w-full overflow-hidden rounded-full bg-[#EAEAEA] dark:bg-[#2A2A2A]">
                    <div
                      className="h-full bg-[#090909] transition-all duration-150 dark:bg-white"
                      style={{ width: `${packageProgress}%` }}
                    />
                  </div>
                )}

                {packageUploadError && (
                  <p className="mt-2 text-[11px] text-[#666666] dark:text-[#BBBBBB]">
                    {packageUploadError}
                  </p>
                )}
              </div>

              {/* Screenshots / Previews / Promotional (WebP only) */}
              <div className="rounded-2xl bg-white p-4 dark:bg-[#191919] sm:col-span-2">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-semibold">
                      Screenshots, Previews &amp; Promotional Artwork (WebP only)
                    </p>
                    <p className="mt-0.5 text-[11px] text-[#888888]">
                      Served securely from Product-ID/Public/ via Drive Media endpoint
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <select
                      aria-label="Artwork folder type"
                      value={galleryUploadType}
                      onChange={(e) =>
                        setGalleryUploadType(
                          e.target.value as 'screenshot' | 'preview' | 'promotional'
                        )
                      }
                      className="h-9 rounded-full bg-[#F5F5F5] px-3 text-xs font-medium focus:outline-none dark:bg-[#222222]"
                    >
                      <option value="screenshot">Screenshots</option>
                      <option value="preview">Previews</option>
                      <option value="promotional">Promotional</option>
                    </select>
                    <label className="inline-flex min-h-[36px] cursor-pointer items-center gap-1.5 rounded-full bg-[#F5F5F5] px-3.5 text-xs font-medium hover:bg-[#EAEAEA] dark:bg-[#222222] dark:hover:bg-[#2C2C2C]">
                      <Upload className="h-3.5 w-3.5" />
                      <span>
                        {mediaUploading && mediaUploading !== 'icon' ? 'Uploading...' : 'Add WebP'}
                      </span>
                      <input
                        type="file"
                        accept=".webp,image/webp"
                        className="sr-only"
                        disabled={Boolean(mediaUploading)}
                        onChange={(e) => handleMediaFileSelected(e, galleryUploadType)}
                      />
                    </label>
                  </div>
                </div>

                {mediaItems.length > 0 && (
                  <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                    {mediaItems.map((item) => (
                      <div
                        key={item.id}
                        className="group relative overflow-hidden rounded-xl bg-[#FAFAFA] p-2 dark:bg-[#141414]"
                      >
                        <img
                          src={item.url}
                          alt={item.fileName}
                          className="aspect-[16/9] w-full rounded-lg object-cover"
                        />
                        <div className="mt-1.5 flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] capitalize text-[#888888]">
                            {item.mediaType}
                          </span>
                          <button
                            type="button"
                            disabled={mediaUploading === item.id}
                            onClick={() => handleRemoveMediaItem(item)}
                            aria-label={`Remove ${item.fileName}`}
                            className="text-[#888888] hover:text-[#090909] dark:hover:text-white"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="flex items-center gap-6 sm:col-span-2">
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(form.featured)}
                    onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))}
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                  <span>Featured Product</span>
                </label>
                <label className="flex items-center gap-2 text-xs font-semibold">
                  <input
                    type="checkbox"
                    checked={Boolean(form.popular)}
                    onChange={(e) => setForm((f) => ({ ...f, popular: e.target.checked }))}
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                  <span>Popular Highlight</span>
                </label>
              </div>
            </div>

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              {editingId !== 'new' && (
                <button
                  type="button"
                  disabled={savingForm}
                  onClick={() => saveProductForm('archived')}
                  className="min-h-[42px] rounded-full bg-[#EFEFEF] px-5 py-2 text-xs font-semibold disabled:opacity-60 dark:bg-[#1F1F1F]"
                >
                  Archive
                </button>
              )}
              <button
                type="button"
                disabled={savingForm}
                onClick={() => saveProductForm('draft')}
                className="min-h-[42px] rounded-full bg-[#EFEFEF] px-5 py-2 text-xs font-semibold disabled:opacity-60 dark:bg-[#1F1F1F]"
              >
                {savingForm ? 'Saving...' : 'Save Draft'}
              </button>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => saveProductForm('review')}
                className="min-h-[42px] rounded-full bg-[#EFEFEF] px-5 py-2 text-xs font-semibold disabled:opacity-60 dark:bg-[#1F1F1F]"
              >
                Submit for Review
              </button>
              <button
                type="button"
                disabled={savingForm}
                onClick={() => saveProductForm('published')}
                className="min-h-[42px] rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white disabled:opacity-60 dark:bg-white dark:text-[#090909]"
              >
                {savingForm ? 'Publishing...' : 'Publish Product'}
              </button>
            </div>
          </section>
        )}

        {/* Tab Content */}
        {tab === 'products' && (
          <section className="mt-6 rounded-3xl bg-[#FAFAFA] dark:bg-[#121212]">
            {visibleProducts.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#888888]">
                No products match this filter.
              </p>
            ) : (
              visibleProducts.map((product) => (
                <div
                  key={product.id}
                  className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-6"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-[14px] font-semibold text-[#090909] dark:text-white">
                        {product.name}
                      </h3>
                      <span className="rounded-full bg-[#EFEFEF] px-2.5 py-0.5 text-[11px] font-medium capitalize text-[#090909] dark:bg-[#1F1F1F] dark:text-[#E5E5E5]">
                        {product.status}
                      </span>
                      <span className="rounded-full bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#666666] dark:bg-[#191919] dark:text-[#AAAAAA]">
                        {product.downloadAvailable ? 'Package Ready' : 'No Binary'}
                      </span>
                      {product.driveJsonFileId && (
                        <span className="text-[11px] text-[#888888]">Drive Synced</span>
                      )}
                    </div>
                    <p className="font-mono-tabular mt-1 text-[12px] text-[#888888]">
                      {product.category} · {product.subCategory} · v{product.version} ·{' '}
                      {product.downloadSize} · {formatPrice(product.priceCents)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => startEdit(product)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#EFEFEF] px-3.5 text-xs font-semibold dark:bg-[#1F1F1F]"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setVersionModalId(product.id);
                        setNextVersion(product.version);
                        setNextNotes('');
                        setNextPackageFile(null);
                        setVersionUploadProgress(null);
                        setVersionModalError(null);
                      }}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#EFEFEF] px-3.5 text-xs font-semibold dark:bg-[#1F1F1F]"
                    >
                      <Layers className="h-3.5 w-3.5" />
                      <span>New Version</span>
                    </button>

                    {product.status !== 'published' ? (
                      <button
                        type="button"
                        disabled={busyProductId === product.id}
                        onClick={() => handlePublishStatusQuick(product, 'published')}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#090909] px-3.5 text-xs font-semibold text-white disabled:opacity-60 dark:bg-white dark:text-[#090909]"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Publish</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={busyProductId === product.id}
                        onClick={() => handlePublishStatusQuick(product, 'unpublished')}
                        className="min-h-[36px] rounded-full bg-[#EFEFEF] px-3.5 text-xs font-semibold disabled:opacity-60 dark:bg-[#1F1F1F]"
                      >
                        Unpublish
                      </button>
                    )}

                    {product.status !== 'archived' && (
                      <button
                        type="button"
                        disabled={busyProductId === product.id}
                        onClick={() => handlePublishStatusQuick(product, 'archived')}
                        aria-label={`Archive ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EFEFEF] text-[#888888] hover:text-[#090909] dark:bg-[#1F1F1F] dark:hover:text-white"
                      >
                        <Archive className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {deleteConfirmId === product.id ? (
                      <button
                        type="button"
                        disabled={busyProductId === product.id}
                        onClick={async () => {
                          setBusyProductId(product.id);
                          const res = await deleteProduct(product.id);
                          setBusyProductId(null);
                          setDeleteConfirmId(null);
                          if (!res.ok) {
                            showToast(res.error || 'Delete failed.');
                            return;
                          }
                          showToast(`Deleted ${product.name} from Store and Google Drive.`);
                        }}
                        className="min-h-[36px] rounded-full bg-[#090909] px-3.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
                      >
                        Confirm Delete
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setDeleteConfirmId(product.id)}
                        aria-label={`Delete ${product.name}`}
                        className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EFEFEF] text-[#888888] hover:text-[#090909] dark:bg-[#1F1F1F] dark:hover:text-white"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              ))
            )}
          </section>
        )}

        {tab === 'collections' && (
          <div className="mt-6 space-y-6">
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {collections.map((col) => (
                <div key={col.id} className="rounded-3xl bg-[#FAFAFA] p-5 dark:bg-[#121212]">
                  <p className="text-xs text-[#888888]">{col.subtitle}</p>
                  <h3 className="mt-1 text-[17px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                    {col.title}
                  </h3>
                  <p className="mt-1.5 text-xs text-[#252525] dark:text-[#CCCCCC]">
                    {col.description}
                  </p>
                </div>
              ))}
            </section>

            <section className="rounded-3xl bg-[#FAFAFA] p-5 dark:bg-[#121212]">
              <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[#090909] dark:text-white">
                Category &amp; Google Drive Folder Management
              </h3>
              <p className="mt-1 text-xs text-[#888888]">
                Adding a category creates or reuses its corresponding folder under HEAVEN/App/.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {(['apps', 'games', 'books', 'assets'] as const).map((cat) => (
                  <div key={cat} className="rounded-2xl bg-white p-4 dark:bg-[#191919]">
                    <p className="text-[13px] font-semibold capitalize text-[#090909] dark:text-white">
                      {cat}
                    </p>
                    <p className="mt-1 text-[12px] text-[#888888]">
                      {(categoryConfig[cat] ?? []).join(' · ')}
                    </p>
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        const val = newCategoryInputs[cat].trim();
                        if (!val) return;
                        setAddingCategory(cat);
                        const res = await createCategoryWithDrive(cat, val);
                        setAddingCategory(null);
                        if (!res.ok) {
                          showToast(res.error || 'Could not create Drive category folder.');
                          return;
                        }
                        setNewCategoryInputs((prev) => ({ ...prev, [cat]: '' }));
                        showToast(`Added "${val}" and synced Drive folder.`);
                      }}
                      className="mt-3 flex gap-2"
                    >
                      <input
                        type="text"
                        aria-label={`Add ${cat} filter category`}
                        placeholder={`Add ${cat} category...`}
                        value={newCategoryInputs[cat]}
                        onChange={(e) =>
                          setNewCategoryInputs((prev) => ({ ...prev, [cat]: e.target.value }))
                        }
                        className="h-9 flex-1 rounded-full bg-[#F5F5F5] px-3 text-xs focus:outline-none dark:bg-[#222222]"
                      />
                      <button
                        type="submit"
                        disabled={addingCategory === cat}
                        className="h-9 rounded-full bg-[#090909] px-3.5 text-xs font-medium text-white disabled:opacity-60 dark:bg-white dark:text-[#090909]"
                      >
                        {addingCategory === cat ? 'Adding...' : 'Add'}
                      </button>
                    </form>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'emails' && <EmailTemplatesPreview adminEmail={currentUser.email} />}

        {tab === 'logs' && (
          <section className="mt-6 rounded-3xl bg-[#FAFAFA] dark:bg-[#121212]">
            {adminLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#888888]">
                No administrative actions recorded yet.
              </p>
            ) : (
              adminLogs.map((log) => (
                <div key={log.id} className="flex items-center justify-between px-5 py-3.5 text-xs">
                  <div>
                    <span className="font-semibold text-[#090909] dark:text-white">
                      {log.action}:
                    </span>{' '}
                    <span className="text-[#888888]">{log.targetName}</span>
                  </div>
                  <span className="font-mono-tabular text-[#888888]">
                    {new Date(log.timestamp).toLocaleTimeString()}
                  </span>
                </div>
              ))
            )}
          </section>
        )}
      </main>

      {/* Real Release Version Upload Modal */}
      {versionModalId && versionModalProduct && (
        <ModalDialog
          title={`Release New Version · ${versionModalProduct.name}`}
          onClose={() => setVersionModalId(null)}
        >
          <form onSubmit={handleVersionBump} className="space-y-4">
            {versionModalError && (
              <div role="alert" className="rounded-xl bg-[#F5F5F5] p-3 text-xs dark:bg-[#1F1F1F]">
                {versionModalError}
              </div>
            )}
            <div>
              <label htmlFor="bump-ver" className="block text-[12px] font-medium">
                Version Number
              </label>
              <input
                id="bump-ver"
                type="text"
                required
                value={nextVersion}
                onChange={(e) => setNextVersion(e.target.value)}
                className="font-mono-tabular mt-1 h-11 w-full rounded-xl bg-[#F5F5F5] px-3.5 text-[14px] focus:outline-none dark:bg-[#191919]"
              />
            </div>
            <div>
              <label htmlFor="bump-notes" className="block text-[12px] font-medium">
                Release Notes
              </label>
              <textarea
                id="bump-notes"
                rows={3}
                required
                value={nextNotes}
                onChange={(e) => setNextNotes(e.target.value)}
                placeholder="Describe changes in this release..."
                className="mt-1 w-full rounded-xl bg-[#F5F5F5] p-3 text-[14px] focus:outline-none dark:bg-[#191919]"
              />
            </div>
            <div>
              <span className="block text-[12px] font-medium">
                Release Package File (
                {getAllowedFormatsForProduct(
                  versionModalProduct.category,
                  versionModalProduct.subCategory
                ).join(', ')}
                )
              </span>
              <label className="mt-1.5 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl bg-[#F5F5F5] px-3.5 text-xs font-medium hover:bg-[#EAEAEA] dark:bg-[#191919] dark:hover:bg-[#222222]">
                <Upload className="h-4 w-4" />
                <span>
                  {nextPackageFile
                    ? `${nextPackageFile.name} (${formatBytesReadable(nextPackageFile.size)})`
                    : 'Choose Package File'}
                </span>
                <input
                  type="file"
                  accept={getPackageAcceptAttr(
                    versionModalProduct.category,
                    versionModalProduct.subCategory
                  )}
                  className="sr-only"
                  onChange={(e) => {
                    const f = e.target.files?.[0] ?? null;
                    setNextPackageFile(f);
                    setVersionModalError(null);
                  }}
                />
              </label>
              {versionUploadProgress !== null && (
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-[#EAEAEA] dark:bg-[#2A2A2A]">
                  <div
                    className="h-full bg-[#090909] transition-all duration-150 dark:bg-white"
                    style={{ width: `${versionUploadProgress}%` }}
                  />
                </div>
              )}
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVersionModalId(null)}
                className="min-h-[40px] rounded-full bg-[#F5F5F5] px-4 text-[12px] font-medium dark:bg-[#191919]"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={versionUploadProgress !== null}
                className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-medium text-white disabled:opacity-60 dark:bg-white dark:text-[#090909]"
              >
                {versionUploadProgress !== null
                  ? `Uploading ${versionUploadProgress}%`
                  : 'Upload & Publish'}
              </button>
            </div>
          </form>
        </ModalDialog>
      )}
    </div>
  );
};
