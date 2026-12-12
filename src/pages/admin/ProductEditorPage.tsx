import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  CheckCircle2,
  FolderPlus,
  FolderSync,
  Image as ImageIcon,
  Plus,
  RefreshCw,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import type {
  Product,
  ProductCategory,
  ProductMediaItem,
  PublishStatus,
} from '../../types/store';
import {
  SUPPORTED_PLATFORMS,
  formatPrice,
  normalizeSupportedPlatforms,
  validatePublishReadiness,
  type SupportedPlatform,
} from '../../utils/catalog';
import {
  formatBytesReadable,
  getAllowedFormatsForProduct,
  getPackageAcceptAttr,
  validateClientMediaFile,
  validateClientPackageFile,
} from '../../utils/productFormats';
import { ProductArtwork } from '../../components/ProductArtwork';
import { AdminStatusBadge } from './AdminShared';

const RESERVED_FILTER_CHIPS = new Set(['for you', 'top charts', 'featured', 'latest', 'popular']);

const EDITOR_STEPS = [
  { number: 1, title: 'Identity' },
  { number: 2, title: 'Details' },
  { number: 3, title: 'Specs' },
  { number: 4, title: 'Pricing' },
  { number: 5, title: 'Icon' },
  { number: 6, title: 'Media' },
  { number: 7, title: 'Release' },
  { number: 8, title: 'Publish' },
] as const;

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
  collectionIds: [],
  status: 'draft',
};

interface ProductEditorPageProps {
  productId?: string | null;
}

export const ProductEditorPage: React.FC<ProductEditorPageProps> = ({ productId }) => {
  const {
    products,
    collections,
    categoryConfig,
    navigate,
    goBack,
    upsertProduct,
    setProductStatus,
    createCategoryWithDrive,
    uploadProductMedia,
    deleteProductMedia,
    fetchProductMedia,
    uploadProductPackage,
    syncProductJson,
    showToast,
  } = useStore();

  const existingProduct = useMemo(
    () => (productId ? products.find((p) => p.id === productId) ?? null : null),
    [productId, products]
  );

  const [step, setStep] = useState<number>(1);
  const [activeProductId, setActiveProductId] = useState<string | null>(productId ?? null);
  const [form, setForm] = useState<Partial<Product>>(() =>
    existingProduct ? { ...existingProduct } : { ...EMPTY_FORM }
  );
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const [inlineCategoryName, setInlineCategoryName] = useState('');
  const [creatingInlineCategory, setCreatingInlineCategory] = useState(false);

  const [mediaItems, setMediaItems] = useState<ProductMediaItem[]>([]);
  const [mediaUploading, setMediaUploading] = useState<string | null>(null);
  const [galleryType, setGalleryType] = useState<'screenshot' | 'preview' | 'promotional'>(
    'screenshot'
  );

  const [packageProgress, setPackageProgress] = useState<number | null>(null);
  const [packageError, setPackageError] = useState<string | null>(null);
  const [lastPackageFile, setLastPackageFile] = useState<File | null>(null);
  const [syncingJson, setSyncingJson] = useState(false);

  useEffect(() => {
    if (existingProduct) {
      setActiveProductId(existingProduct.id);
      setForm({ ...existingProduct });
    }
  }, [existingProduct]);

  useEffect(() => {
    if (!activeProductId) {
      setMediaItems([]);
      return;
    }
    let active = true;
    fetchProductMedia(activeProductId).then((items) => {
      if (active) setMediaItems(items);
    });
    return () => {
      active = false;
    };
  }, [activeProductId, fetchProductMedia]);

  const activeCategoryType = (form.category ?? 'apps') as ProductCategory;

  const availableSubCategories = useMemo(() => {
    const raw = categoryConfig[activeCategoryType] ?? [];
    const filtered = raw.filter((c) => !RESERVED_FILTER_CHIPS.has(c.toLowerCase()));
    if (
      form.subCategory &&
      !filtered.some((c) => c.toLowerCase() === form.subCategory!.toLowerCase())
    ) {
      return [...filtered, form.subCategory];
    }
    return filtered.length > 0 ? filtered : ['General'];
  }, [activeCategoryType, categoryConfig, form.subCategory]);

  const allowedFormats = useMemo(
    () => getAllowedFormatsForProduct(activeCategoryType, form.subCategory),
    [activeCategoryType, form.subCategory]
  );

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

    const currentPlatforms = normalizeSupportedPlatforms(form.platforms ?? []);
    const defaultPlatforms =
      nextCategory === 'apps'
        ? ['Android']
        : currentPlatforms.length > 0
        ? currentPlatforms
        : ['Android', 'Windows', 'macOS'];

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
      return { ...prev, formats: next.length > 0 ? next : [fmt] };
    });
  };

  const togglePlatform = (platform: SupportedPlatform) => {
    setForm((prev) => {
      const current = normalizeSupportedPlatforms(prev.platforms ?? []);
      const exists = current.includes(platform);
      const next = exists ? current.filter((p) => p !== platform) : [...current, platform];
      return {
        ...prev,
        platforms: SUPPORTED_PLATFORMS.filter((p) => next.includes(p)).length > 0
          ? SUPPORTED_PLATFORMS.filter((p) => next.includes(p))
          : [platform],
      };
    });
  };

  const toggleCollection = (colId: string) => {
    setForm((prev) => {
      const current = prev.collectionIds ?? [];
      const next = current.includes(colId)
        ? current.filter((id) => id !== colId)
        : [...current, colId];
      return { ...prev, collectionIds: next };
    });
  };

  const buildSavePayload = (desiredStatus: PublishStatus): Partial<Product> => {
    const normalizedCategory = (form.category ?? 'apps') as ProductCategory;
    const normalizedFormats =
      normalizedCategory === 'apps'
        ? ['APK']
        : form.formats && form.formats.length > 0
        ? form.formats.filter((f) => allowedFormats.includes(f))
        : [allowedFormats[0]];
    const normalizedPlatforms = normalizeSupportedPlatforms(form.platforms ?? []);

    return {
      ...form,
      id: activeProductId ?? undefined,
      category: normalizedCategory,
      subCategory: form.subCategory?.trim() || 'General',
      developerOrAuthor: form.developerOrAuthor?.trim() || 'HEAVEN Studio',
      publisherInfo: form.publisherInfo?.trim() || 'HEAVEN Cloud Labs',
      shortDescription: form.shortDescription?.trim() || '',
      about: form.about?.trim() || form.shortDescription?.trim() || '',
      whatsNew: form.whatsNew?.trim() || 'Initial release.',
      formats: normalizedFormats.length > 0 ? normalizedFormats : [allowedFormats[0]],
      platforms: normalizedPlatforms.length > 0 ? normalizedPlatforms : ['Android'],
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

  const ensureDraftCreated = async (): Promise<string | null> => {
    if (activeProductId) return activeProductId;
    if (!form.name?.trim()) {
      setFormErrors(['Enter a Product Name in Step 1 before uploading Drive media or packages.']);
      setStep(1);
      return null;
    }
    setSaving(true);
    const res = await upsertProduct(buildSavePayload('draft'));
    setSaving(false);
    if (!res.ok || !res.product) {
      setFormErrors([res.error || 'Could not initialize product draft in Google Drive.']);
      return null;
    }
    setActiveProductId(res.product.id);
    setForm(res.product);
    return res.product.id;
  };

  const handleSaveStatus = async (desiredStatus: PublishStatus, exitAfter = false) => {
    const candidate = buildSavePayload(desiredStatus);
    if (desiredStatus === 'published') {
      const check = validatePublishReadiness(candidate);
      if (!check.ready) {
        setFormErrors(check.errors);
        return;
      }
      if (!candidate.downloadAvailable && !activeProductId) {
        setFormErrors(['Upload a release binary in Step 7 before publishing.']);
        return;
      }
    } else if (!candidate.name?.trim()) {
      setFormErrors(['Product Name is required.']);
      setStep(1);
      return;
    }

    setSaving(true);
    setFormErrors([]);
    const res = await upsertProduct(candidate);
    setSaving(false);

    if (!res.ok || !res.product) {
      setFormErrors([res.error || 'Failed to save product.']);
      return;
    }

    setActiveProductId(res.product.id);
    setForm(res.product);
    showToast(
      desiredStatus === 'published'
        ? `${res.product.name} published & synced.`
        : `${res.product.name} saved as ${desiredStatus}.`
    );

    if (exitAfter) {
      navigate('/admin/products');
    }
  };

  const handleQuickStatus = async (status: PublishStatus) => {
    if (!activeProductId) {
      await handleSaveStatus(status, true);
      return;
    }
    if (status === 'published' && !form.downloadAvailable) {
      setFormErrors(['Upload a release package before publishing live.']);
      return;
    }
    setSaving(true);
    const res = await setProductStatus(activeProductId, status);
    setSaving(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to change product status.');
      return;
    }
    setForm((prev) => ({ ...prev, status }));
    showToast(`Status updated to ${status}.`);
  };

  const handleCreateInlineCategory = async () => {
    const clean = inlineCategoryName.trim();
    if (!clean) return;
    setCreatingInlineCategory(true);
    const res = await createCategoryWithDrive(activeCategoryType, clean);
    setCreatingInlineCategory(false);
    if (!res.ok) {
      showToast(res.error || 'Could not create Drive category folder.');
      return;
    }
    setForm((prev) => ({ ...prev, subCategory: clean }));
    setInlineCategoryName('');
    showToast(`Created "${clean}" under HEAVEN/App/${activeCategoryType}/`);
  };

  const handleMediaUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional'
  ) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const check = await validateClientMediaFile(mediaType, file);
    if (!check.valid) {
      showToast(check.error || 'Invalid artwork file.');
      return;
    }

    const id = await ensureDraftCreated();
    if (!id) return;

    setMediaUploading(mediaType);
    const res = await uploadProductMedia(id, mediaType, file);
    setMediaUploading(null);

    if (!res.ok) {
      showToast(res.error || 'Artwork upload failed.');
      return;
    }

    const updated = await fetchProductMedia(id);
    setMediaItems(updated);
    if (mediaType === 'icon' && res.mediaUrl) {
      setForm((prev) => ({ ...prev, artworkUrl: res.mediaUrl, artworkVariant: 'image' }));
    } else if (mediaType === 'screenshot' && res.mediaUrl) {
      setForm((prev) => ({
        ...prev,
        screenshots: [...(prev.screenshots ?? []), res.mediaUrl!],
      }));
    }
    showToast(`Uploaded ${file.name} to Google Drive.`);
  };

  const handleDeleteMedia = async (item: ProductMediaItem) => {
    if (!activeProductId) return;
    setMediaUploading(item.id);
    const res = await deleteProductMedia(item.id, activeProductId);
    setMediaUploading(null);
    if (!res.ok) {
      showToast(res.error || 'Could not remove artwork.');
      return;
    }
    const updated = await fetchProductMedia(activeProductId);
    setMediaItems(updated);
    if (item.mediaType === 'icon') {
      setForm((prev) => ({ ...prev, artworkUrl: '', artworkVariant: 'monolith' }));
    } else if (item.mediaType === 'screenshot') {
      setForm((prev) => ({
        ...prev,
        screenshots: (prev.screenshots ?? []).filter((u) => u !== item.url),
      }));
    }
    showToast(`Removed ${item.fileName}.`);
  };

  const runPackageUpload = async (file: File) => {
    const check = await validateClientPackageFile(activeCategoryType, file);
    if (!check.valid) {
      setPackageError(check.error || 'Invalid package file.');
      showToast(check.error || 'Invalid package file.');
      return;
    }

    const id = await ensureDraftCreated();
    if (!id) return;

    setLastPackageFile(file);
    setPackageError(null);
    setPackageProgress(1);
    const versionStr = form.version?.trim() || '1.0.0';
    const notesStr = form.whatsNew?.trim() || 'Initial release package.';

    const res = await uploadProductPackage(id, versionStr, notesStr, file, (pct) =>
      setPackageProgress(pct)
    );
    setPackageProgress(null);

    if (!res.ok) {
      setPackageError(res.error || 'Resumable package upload failed.');
      showToast(res.error || 'Package upload failed.');
      return;
    }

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

  const handleManualSyncJson = async () => {
    if (!activeProductId) return;
    setSyncingJson(true);
    const res = await syncProductJson(activeProductId);
    setSyncingJson(false);
    if (!res.ok) {
      showToast(res.error || 'Failed to sync product.json.');
      return;
    }
    showToast('Synced product.json to Google Drive.');
  };

  const previewProductModel: Product = {
    id: activeProductId || 'preview',
    slug: form.slug || 'preview',
    name: form.name?.trim() || 'Untitled Product',
    category: activeCategoryType,
    subCategory: form.subCategory || 'General',
    developerOrAuthor: form.developerOrAuthor || 'HEAVEN Studio',
    publisherInfo: form.publisherInfo || 'HEAVEN Cloud Labs',
    shortDescription: form.shortDescription || 'Product summary preview.',
    about: form.about || '',
    whatsNew: form.whatsNew || '',
    features: form.features ?? [],
    requirements: form.requirements ?? [],
    formats: form.formats ?? [],
    platforms: form.platforms ?? [],
    version: form.version || '1.0.0',
    versionHistory: form.versionHistory ?? [],
    downloadSize: form.downloadSize || 'Pending upload',
    fileName: form.fileName || '',
    downloadAvailable: Boolean(form.downloadAvailable),
    uploadStatus: form.uploadStatus ?? 'missing_binary',
    priceCents: Number(form.priceCents ?? 0),
    artworkUrl: form.artworkUrl || '',
    artworkVariant: form.artworkVariant || 'monolith',
    screenshots: form.screenshots ?? [],
    keywords: form.keywords ?? [],
    featured: Boolean(form.featured),
    popular: Boolean(form.popular),
    collectionIds: form.collectionIds ?? [],
    status: (form.status as PublishStatus) ?? 'draft',
    createdAt: form.createdAt || new Date().toISOString(),
    updatedAt: new Date().toISOString(),
  };

  const publishChecklist = validatePublishReadiness(buildSavePayload('published'));
  const hasBinary = Boolean(form.downloadAvailable);

  const inputCls =
    'mt-1.5 min-h-[44px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[14px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white';

  return (
    <div className="space-y-5 pb-20">
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <button
            type="button"
            onClick={() => goBack({ preferTarget: '/admin/products' })}
            aria-label="Back to Products"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#1E1E1E] dark:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="font-display truncate text-[19px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
                {activeProductId ? form.name || 'Edit Product' : 'Create Product'}
              </h1>
              <AdminStatusBadge label={form.status || 'draft'} />
            </div>
            <p className="font-mono-tabular truncate text-[11px] text-[#737373] dark:text-[#808080]">
              Step {step} of 8 · {EDITOR_STEPS[step - 1].title}
              {activeProductId ? ` · ID: ${activeProductId.slice(0, 12)}` : ''}
            </p>
          </div>
        </div>

        {activeProductId && (
          <button
            type="button"
            disabled={syncingJson}
            onClick={handleManualSyncJson}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] disabled:opacity-50 dark:bg-[#262626] dark:text-white"
          >
            <FolderSync className="h-3.5 w-3.5" />
            <span>{syncingJson ? 'Syncing...' : 'Sync product.json'}</span>
          </button>
        )}
      </div>

      {/* Horizontal 8-Step Progress Bar */}
      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {EDITOR_STEPS.map((item) => {
          const active = step === item.number;
          return (
            <button
              key={item.number}
              type="button"
              onClick={() => setStep(item.number)}
              className={`inline-flex min-h-[38px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full px-4 text-[12px] font-semibold transition-colors ${
                active
                  ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                  : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]'
              }`}
            >
              <span className="font-mono-tabular text-[11px]">{item.number}.</span>
              <span>{item.title}</span>
            </button>
          );
        })}
      </div>

      {formErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-[22px] border border-[#090909]/25 bg-[#F5F5F5] p-4 text-[12px] font-medium text-[#090909] dark:border-white/25 dark:bg-[#1E1E1E] dark:text-white"
        >
          <ul className="list-disc space-y-1 pl-4">
            {formErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Step Content Card */}
      <section className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:p-6">
        {step === 1 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-[17px] font-bold">
                1. Product Identity &amp; Category
              </h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Assign the product name, top-level type, and Google Drive category folder.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Product Name *
                </label>
                <input
                  type="text"
                  value={form.name ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                  placeholder="e.g. Obsidian Notes"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Product Type *
                </label>
                <select
                  value={activeCategoryType}
                  onChange={(e) => handleCategoryTypeChange(e.target.value as ProductCategory)}
                  className={inputCls}
                >
                  <option value="apps">Apps (.apk only)</option>
                  <option value="games">Games</option>
                  <option value="books">Books</option>
                  <option value="assets">Assets</option>
                </select>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Category Folder *
                </label>
                <select
                  value={form.subCategory ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, subCategory: e.target.value }))}
                  className={inputCls}
                >
                  {availableSubCategories.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Create New Category Folder in Drive (HEAVEN/App/{activeCategoryType}/)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={inlineCategoryName}
                    onChange={(e) => setInlineCategoryName(e.target.value)}
                    placeholder={`New ${activeCategoryType} category name...`}
                    className="min-h-[42px] min-w-0 flex-1 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
                  />
                  <button
                    type="button"
                    disabled={creatingInlineCategory || !inlineCategoryName.trim()}
                    onClick={handleCreateInlineCategory}
                    className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>{creatingInlineCategory ? 'Creating...' : 'Create'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Developer / Author *
                </label>
                <input
                  type="text"
                  value={form.developerOrAuthor ?? ''}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, developerOrAuthor: e.target.value }))
                  }
                  placeholder="Studio or author name"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Publisher Info
                </label>
                <input
                  type="text"
                  value={form.publisherInfo ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, publisherInfo: e.target.value }))}
                  placeholder="HEAVEN Cloud Labs"
                  className={inputCls}
                />
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-[17px] font-bold">
                2. Descriptions &amp; Requirements
              </h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Editorial copy displayed on the storefront product page.
              </p>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Short Description *
              </label>
              <input
                type="text"
                value={form.shortDescription ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, shortDescription: e.target.value }))}
                placeholder="Concise one-line value summary"
                className={inputCls}
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Detailed About Description *
              </label>
              <textarea
                rows={5}
                value={form.about ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, about: e.target.value }))}
                placeholder="Full overview of capabilities, workflow, and technical design..."
                className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[14px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Key Features (one per line)
                </label>
                <textarea
                  rows={4}
                  value={(form.features ?? []).join('\n')}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      features: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  System Requirements (one per line)
                </label>
                <textarea
                  rows={4}
                  value={(form.requirements ?? []).join('\n')}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      requirements: e.target.value
                        .split('\n')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[13px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
                />
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-[17px] font-bold">
                3. Formats, Platforms &amp; Specs
              </h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                {activeCategoryType === 'apps'
                  ? 'Apps strictly require compiled .apk packages (.aab rejected).'
                  : `Supported formats for ${activeCategoryType}.`}
              </p>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Allowed File Formats
              </label>
              <div className="mt-2 flex flex-wrap gap-2">
                {allowedFormats.map((fmt) => {
                  const selected = (form.formats ?? []).includes(fmt);
                  return (
                    <button
                      key={fmt}
                      type="button"
                      onClick={() => toggleFormat(fmt)}
                      className={`min-h-[36px] rounded-full px-4 text-[12px] font-semibold transition-colors ${
                        selected
                          ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                          : 'border border-[#E5E5E5] bg-[#F5F5F5] text-[#525252] dark:border-[#242424] dark:bg-[#090909] dark:text-[#B3B3B3]'
                      }`}
                    >
                      .{fmt.toLowerCase()}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Supported App Platforms
                </label>
                <div className="mt-2 flex flex-wrap gap-2">
                  {SUPPORTED_PLATFORMS.map((platform) => {
                    const selected = normalizeSupportedPlatforms(form.platforms ?? []).includes(
                      platform
                    );
                    return (
                      <button
                        key={platform}
                        type="button"
                        onClick={() => togglePlatform(platform)}
                        className={`min-h-[36px] rounded-full px-4 text-[12px] font-semibold transition-colors ${
                          selected
                            ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                            : 'border border-[#E5E5E5] bg-[#F5F5F5] text-[#525252] dark:border-[#242424] dark:bg-[#090909] dark:text-[#B3B3B3]'
                        }`}
                      >
                        {platform}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Languages (comma-separated)
                </label>
                <input
                  type="text"
                  value={(form.languages ?? []).join(', ')}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      languages: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className={inputCls}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  License Type
                </label>
                <input
                  type="text"
                  value={form.licenseType ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, licenseType: e.target.value }))}
                  className={inputCls}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Search Keywords / Tags (comma-separated)
                </label>
                <input
                  type="text"
                  value={(form.keywords ?? []).join(', ')}
                  onChange={(e) =>
                    setForm((p) => ({
                      ...p,
                      keywords: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className={inputCls}
                />
              </div>

              {activeCategoryType === 'books' && (
                <div>
                  <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                    Page Count
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={form.pageCount ?? ''}
                    onChange={(e) =>
                      setForm((p) => ({
                        ...p,
                        pageCount: e.target.value ? Number(e.target.value) : undefined,
                      }))
                    }
                    className={`font-mono-tabular ${inputCls}`}
                  />
                </div>
              )}

              {activeCategoryType === 'assets' && (
                <div>
                  <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                    Polygon / Mesh Spec
                  </label>
                  <input
                    type="text"
                    value={form.polygonCount ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, polygonCount: e.target.value }))}
                    placeholder="e.g. 24k tris PBR"
                    className={inputCls}
                  />
                </div>
              )}
            </div>
          </div>
        )}

        {step === 4 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-[17px] font-bold">
                4. Pricing &amp; Merchandising
              </h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Configure free or paid pricing and curated collection placement.
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Price (USD, 0 = Free)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={((form.priceCents ?? 0) / 100).toFixed(2)}
                  onChange={(e) => {
                    const usd = Math.max(0, Number(e.target.value) || 0);
                    setForm((p) => ({ ...p, priceCents: Math.round(usd * 100) }));
                  }}
                  className={`font-mono-tabular ${inputCls}`}
                />
              </div>

              <div className="flex flex-col justify-end gap-2">
                <label className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]">
                  <span className="text-[13px] font-semibold">Featured Listing</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.featured)}
                    onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>
                <label className="flex min-h-[42px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]">
                  <span className="text-[13px] font-semibold">Popular / Highlighted</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.popular)}
                    onChange={(e) => setForm((p) => ({ ...p, popular: e.target.checked }))}
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>
              </div>
            </div>

            <div>
              <p className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Assign to Curated Collections
              </p>
              {collections.length === 0 ? (
                <p className="mt-1.5 text-[12px] text-[#737373] dark:text-[#808080]">
                  No collections created yet. Manage collections from the Collections tab.
                </p>
              ) : (
                <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {collections.map((col) => {
                    const checked = (form.collectionIds ?? []).includes(col.id);
                    return (
                      <label
                        key={col.id}
                        className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]"
                      >
                        <div className="min-w-0 pr-2">
                          <p className="truncate text-[13px] font-semibold">{col.title}</p>
                          <p className="truncate text-[11px] text-[#737373] dark:text-[#808080]">
                            {col.subtitle}
                          </p>
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCollection(col.id)}
                          className="h-4 w-4 shrink-0 accent-[#090909] dark:accent-white"
                        />
                      </label>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 5 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-[17px] font-bold">
                5. Product Icon (Google Drive Public/Icon)
              </h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Accepted formats: PNG, WebP, or SVG. Stored in Google Drive &amp; served securely.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 rounded-[22px] bg-[#F5F5F5] p-4 dark:bg-[#1E1E1E]">
              <div className="h-20 w-20 shrink-0 overflow-hidden rounded-[20px] bg-white dark:bg-[#141414]">
                <ProductArtwork
                  product={previewProductModel}
                  aspect="square"
                  className="h-full w-full"
                />
              </div>

              <div className="min-w-0 flex-1 space-y-2">
                <p className="text-[13px] font-semibold">
                  {form.artworkUrl ? 'Custom icon uploaded to Drive' : 'Generated Play artwork emblem'}
                </p>
                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
                  <ImageIcon className="h-4 w-4" />
                  <span>{mediaUploading === 'icon' ? 'Uploading...' : 'Upload Icon'}</span>
                  <input
                    type="file"
                    accept=".png,.webp,.svg"
                    disabled={mediaUploading === 'icon'}
                    onChange={(e) => handleMediaUpload(e, 'icon')}
                    className="sr-only"
                  />
                </label>
              </div>
            </div>
          </div>
        )}

        {step === 6 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-[17px] font-bold">
                6. Storefront Media Gallery (WebP)
              </h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Upload WebP screenshots, previews, or promotional banners directly to Google Drive.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Gallery media category"
                value={galleryType}
                onChange={(e) =>
                  setGalleryType(e.target.value as 'screenshot' | 'preview' | 'promotional')
                }
                className="min-h-[42px] rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[12px] font-semibold dark:border-[#242424] dark:bg-[#090909]"
              >
                <option value="screenshot">Screenshot (.webp)</option>
                <option value="preview">Preview (.webp)</option>
                <option value="promotional">Promotional (.webp)</option>
              </select>

              <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
                <Plus className="h-4 w-4" />
                <span>
                  {mediaUploading === galleryType ? 'Uploading...' : `Add ${galleryType}`}
                </span>
                <input
                  type="file"
                  accept=".webp"
                  disabled={Boolean(mediaUploading)}
                  onChange={(e) => handleMediaUpload(e, galleryType)}
                  className="sr-only"
                />
              </label>
            </div>

            {mediaItems.length === 0 ? (
              <p className="rounded-[20px] border border-dashed border-[#E5E5E5] px-4 py-6 text-center text-[12px] text-[#737373] dark:border-[#242424] dark:text-[#808080]">
                No Drive media files uploaded for this product yet.
              </p>
            ) : (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {mediaItems.map((item) => (
                  <div
                    key={item.id}
                    className="overflow-hidden rounded-[20px] border border-[#E5E5E5] bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#090909]"
                  >
                    <div className="aspect-[16/9] bg-[#1E1E1E]">
                      <img
                        src={item.url}
                        alt={item.fileName}
                        className="h-full w-full object-cover"
                      />
                    </div>
                    <div className="flex items-center justify-between gap-2 p-3">
                      <div className="min-w-0">
                        <p className="truncate text-[12px] font-semibold">{item.fileName}</p>
                        <p className="font-mono-tabular text-[11px] capitalize text-[#737373] dark:text-[#808080]">
                          {item.mediaType} · {formatBytesReadable(item.fileSizeBytes)}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={mediaUploading === item.id}
                        onClick={() => handleDeleteMedia(item)}
                        aria-label={`Remove ${item.fileName}`}
                        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-white text-[#090909] hover:bg-[#EBEBEB] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:hover:bg-[#262626]"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {step === 7 && (
          <div className="space-y-4">
            <div>
              <h2 className="font-display text-[17px] font-bold">7. Release Package Upload</h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Chunked resumable binary upload to Google Drive Versions/{form.version || '1.0.0'}/.
                {activeCategoryType === 'apps' && ' Apps enforce release .apk only (.aab rejected).'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Release Version *
                </label>
                <input
                  type="text"
                  value={form.version ?? '1.0.0'}
                  onChange={(e) => setForm((p) => ({ ...p, version: e.target.value }))}
                  placeholder="1.0.0"
                  className={`font-mono-tabular ${inputCls}`}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Release Notes (What&apos;s New)
                </label>
                <input
                  type="text"
                  value={form.whatsNew ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, whatsNew: e.target.value }))}
                  placeholder="Initial release."
                  className={inputCls}
                />
              </div>
            </div>

            <div className="rounded-[22px] bg-[#F5F5F5] p-4 dark:bg-[#1E1E1E]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-bold">
                    {form.downloadAvailable
                      ? `Active Package: ${form.fileName} (${form.downloadSize})`
                      : 'No Release Binary Uploaded Yet'}
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-[11px] text-[#737373] dark:text-[#808080]">
                    Accepts: {getPackageAcceptAttr(activeCategoryType, form.subCategory)}
                  </p>
                </div>

                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
                  <Upload className="h-4 w-4" />
                  <span>
                    {packageProgress !== null
                      ? `Uploading ${packageProgress}%`
                      : form.downloadAvailable
                      ? 'Replace Binary'
                      : 'Upload Binary'}
                  </span>
                  <input
                    type="file"
                    accept={getPackageAcceptAttr(activeCategoryType, form.subCategory)}
                    disabled={packageProgress !== null}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) runPackageUpload(file);
                    }}
                    className="sr-only"
                  />
                </label>
              </div>

              {packageProgress !== null && (
                <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-[#242424]">
                  <div
                    className="h-full rounded-full bg-[#090909] transition-all duration-150 dark:bg-white"
                    style={{ width: `${packageProgress}%` }}
                  />
                </div>
              )}

              {packageError && (
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#090909]/25 bg-white px-3.5 py-2.5 text-[12px] font-medium text-[#090909] dark:border-white/25 dark:bg-[#141414] dark:text-white">
                  <span>{packageError}</span>
                  {lastPackageFile && (
                    <button
                      type="button"
                      onClick={() => runPackageUpload(lastPackageFile)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#090909] px-3.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#090909]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        )}

        {step === 8 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-[17px] font-bold">8. Review &amp; Publish</h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Verify listing metadata, binary readiness, and publish status before going live.
              </p>
            </div>

            {/* Live Storefront Card Preview */}
            <div className="flex items-center gap-4 rounded-[22px] bg-[#F5F5F5] p-4 dark:bg-[#1E1E1E]">
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-[18px] bg-white dark:bg-[#141414]">
                <ProductArtwork
                  product={previewProductModel}
                  aspect="square"
                  className="h-full w-full"
                />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate text-[15px] font-bold">{previewProductModel.name}</p>
                <p className="truncate text-[12px] text-[#525252] dark:text-[#B3B3B3]">
                  {previewProductModel.developerOrAuthor} · {previewProductModel.subCategory} ·{' '}
                  <span className="font-semibold text-[#090909] dark:text-white">
                    {formatPrice(previewProductModel.priceCents)}
                  </span>
                </p>
                <p className="font-mono-tabular mt-0.5 text-[11px] text-[#737373] dark:text-[#808080]">
                  v{previewProductModel.version} · {previewProductModel.downloadSize}
                </p>
              </div>
            </div>

            {/* Readiness Checklist */}
            <div className="space-y-2 rounded-[20px] border border-[#E5E5E5] p-4 dark:border-[#242424]">
              <p className="text-[12px] font-bold">Publish Readiness Checks</p>
              <div className="flex items-center gap-2 text-[12px]">
                <CheckCircle2
                  className={`h-4 w-4 ${
                    publishChecklist.ready
                      ? 'text-[#090909] dark:text-white'
                      : 'text-[#A3A3A3] dark:text-[#666666]'
                  }`}
                />
                <span>
                  {publishChecklist.ready
                    ? 'All required metadata fields completed'
                    : publishChecklist.errors[0]}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <CheckCircle2
                  className={`h-4 w-4 ${
                    hasBinary ? 'text-[#090909] dark:text-white' : 'text-[#A3A3A3] dark:text-[#666666]'
                  }`}
                />
                <span>
                  {hasBinary
                    ? `Release package verified (${form.fileName})`
                    : 'Release package upload required before publishing'}
                </span>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveStatus('draft', true)}
                className="min-h-[44px] rounded-full border border-[#E5E5E5] bg-white px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] disabled:opacity-50 dark:border-[#242424] dark:bg-[#141414] dark:text-white"
              >
                Save as Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSaveStatus('review', true)}
                className="min-h-[44px] rounded-full bg-[#F5F5F5] px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] disabled:opacity-50 dark:bg-[#262626] dark:text-white"
              >
                Save for Review
              </button>
              {activeProductId && form.status === 'published' && (
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleQuickStatus('unpublished')}
                  className="min-h-[44px] rounded-full border border-[#090909] bg-white px-5 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:border-white dark:bg-[#141414] dark:text-white"
                >
                  Unpublish
                </button>
              )}
              <button
                type="button"
                disabled={saving || !publishChecklist.ready || !hasBinary}
                onClick={() => handleSaveStatus('published', true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#090909] px-6 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-45 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? 'Publishing...' : 'Publish Live'}</span>
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Bottom Stepper Footer */}
      <div className="flex items-center justify-between gap-2 rounded-full border border-[#E5E5E5] bg-white px-4 py-2.5 shadow-sm dark:border-[#242424] dark:bg-[#141414]">
        <button
          type="button"
          disabled={step <= 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-5 text-[12px] font-semibold text-[#090909] disabled:opacity-40 dark:border-[#242424] dark:bg-[#141414] dark:text-white"
        >
          Previous
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => handleSaveStatus((form.status as PublishStatus) || 'draft', false)}
          className="min-h-[40px] rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] disabled:opacity-50 dark:bg-[#262626] dark:text-white"
        >
          {saving ? 'Saving...' : 'Save Progress'}
        </button>

        {step < 8 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(8, s + 1))}
            className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Next Step
          </button>
        ) : (
          <button
            type="button"
            disabled={saving || !publishChecklist.ready || !hasBinary}
            onClick={() => handleSaveStatus('published', true)}
            className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white disabled:opacity-40 dark:bg-white dark:text-[#090909]"
          >
            Publish
          </button>
        )}
      </div>
    </div>
  );
};
