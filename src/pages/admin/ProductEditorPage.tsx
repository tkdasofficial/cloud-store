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
  ShieldCheck,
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
  toFiniteNumber,
  toOptionalPositiveInt,
  validatePublishReadiness,
  type SupportedPlatform,
} from '../../utils/catalog';
import {
  FORMAT_2D_LIST,
  FORMAT_3D_LIST,
  PLATFORM_FORMAT_GROUPS,
  formatBytesReadable,
  getAllowedFormatsForProduct,
  getExtensionUpper,
  getPackageAcceptAttr,
  validateClientMediaFile,
  validateClientPackageFile,
} from '../../utils/productFormats';
import {
  compilePackageFormat,
  getAvailableCompilationTargets,
  isDirectInstallFormat,
} from '../../utils/formatCompiler';
import {
  deriveVersionCodeFromSemver,
  extractBuildMetadataFromFile,
} from '../../utils/buildMetadata';
import { ProductArtwork } from '../../components/ProductArtwork';
import { AdminStatusBadge } from './AdminShared';

const RESERVED_FILTER_CHIPS = new Set(['for you', 'top charts', 'featured', 'latest', 'popular']);

const EDITOR_STEPS = [
  { number: 1, title: 'Basic Info' },
  { number: 2, title: 'Build & Version' },
  { number: 3, title: 'Store Listing' },
  { number: 4, title: 'Review & Publish' },
] as const;

const CATEGORY_OPTIONS: Array<{ id: ProductCategory; label: string }> = [
  { id: 'apps', label: 'App' },
  { id: 'games', label: 'Game' },
  { id: 'books', label: 'Book' },
  { id: 'assets', label: 'Asset' },
];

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
  versionCode: 10000,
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
    existingProduct
      ? {
          ...existingProduct,
          versionCode:
            existingProduct.versionCode ??
            deriveVersionCodeFromSemver(existingProduct.version || '1.0.0'),
        }
      : { ...EMPTY_FORM }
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
  const [stagedPackageFile, setStagedPackageFile] = useState<File | null>(null);
  const [compileTarget, setCompileTarget] = useState<string>('ORIGINAL');
  const [compilingPackage, setCompilingPackage] = useState(false);
  const [autoVersionNote, setAutoVersionNote] = useState<string | null>(null);
  const [assetFormatTab, setAssetFormatTab] = useState<'all' | '2d' | '3d' | 'other'>('all');
  const [syncingJson, setSyncingJson] = useState(false);
  const [guidelinesConfirmed, setGuidelinesConfirmed] = useState<boolean>(
    () => existingProduct?.status === 'published'
  );

  useEffect(() => {
    if (existingProduct) {
      setActiveProductId(existingProduct.id);
      setForm({
        ...existingProduct,
        versionCode:
          existingProduct.versionCode ??
          deriveVersionCodeFromSemver(existingProduct.version || '1.0.0'),
      });
      if (existingProduct.status === 'published') {
        setGuidelinesConfirmed(true);
      }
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
    const keptFormats = (form.formats ?? []).filter((f) => nextAllowed.includes(f));
    const defaultFormats = keptFormats.length > 0 ? keptFormats : [nextAllowed[0]];

    const currentPlatforms = normalizeSupportedPlatforms(form.platforms ?? []);
    const defaultPlatforms =
      currentPlatforms.length > 0
        ? currentPlatforms
        : nextCategory === 'apps'
        ? ['Android']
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
        platforms:
          SUPPORTED_PLATFORMS.filter((p) => next.includes(p)).length > 0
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
    const rawFormats = (form.formats ?? []).filter((f) => allowedFormats.includes(f));
    const normalizedFormats = rawFormats.length > 0 ? rawFormats : [allowedFormats[0]];
    const normalizedPlatforms = normalizeSupportedPlatforms(form.platforms ?? []);
    const rawShort = form.shortDescription?.trim() || '';
    const rawAbout = form.about?.trim() || '';
    const shortDescription =
      rawShort || (rawAbout.length > 140 ? `${rawAbout.slice(0, 137)}...` : rawAbout);
    const about = rawAbout || rawShort;

    return {
      ...form,
      id: activeProductId ?? undefined,
      category: normalizedCategory,
      subCategory: form.subCategory?.trim() || 'General',
      developerOrAuthor: form.developerOrAuthor?.trim() || '',
      publisherInfo: form.publisherInfo?.trim() || form.developerOrAuthor?.trim() || 'HEAVEN Cloud Labs',
      shortDescription,
      about,
      whatsNew: form.whatsNew?.trim() || 'Initial release.',
      version: form.version?.trim() || '1.0.0',
      versionCode:
        toOptionalPositiveInt(form.versionCode) ??
        deriveVersionCodeFromSemver(form.version?.trim() || '1.0.0'),
      formats: normalizedFormats.length > 0 ? normalizedFormats : [allowedFormats[0]],
      platforms: normalizedPlatforms.length > 0 ? normalizedPlatforms : ['Android'],
      languages: form.languages && form.languages.length > 0 ? form.languages : ['English'],
      tags: form.tags ?? [],
      keywords:
        form.keywords && form.keywords.length > 0
          ? form.keywords
          : [normalizedCategory, (form.subCategory ?? 'general').toLowerCase()],
      priceCents: Math.max(0, Math.round(toFiniteNumber(form.priceCents, 0))),
      status: desiredStatus,
    };
  };

  const ensureDraftCreated = async (): Promise<string | null> => {
    if (activeProductId) return activeProductId;
    if (!form.name?.trim()) {
      setFormErrors(['Enter a name in Step 1 (Basic Info) before uploading files.']);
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
    setForm((prev) => ({
      ...res.product!,
      versionCode:
        prev.versionCode ??
        res.product!.versionCode ??
        deriveVersionCodeFromSemver(res.product!.version || '1.0.0'),
    }));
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
        setFormErrors(['Upload a build file in Step 2 (Build & Version) before publishing.']);
        setStep(2);
        return;
      }
      if (!guidelinesConfirmed) {
        setFormErrors(['Confirm the privacy and content guidelines in Step 4 before publishing.']);
        setStep(4);
        return;
      }
    } else if (!candidate.name?.trim()) {
      setFormErrors(['Name is required in Step 1 (Basic Info).']);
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
    setForm((prev) => ({
      ...res.product!,
      versionCode:
        prev.versionCode ??
        res.product!.versionCode ??
        deriveVersionCodeFromSemver(res.product!.version || '1.0.0'),
    }));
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
      setFormErrors(['Upload a build file in Step 2 before publishing live.']);
      return;
    }
    if (status === 'published' && !guidelinesConfirmed) {
      setFormErrors(['Confirm the privacy and content guidelines before publishing live.']);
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

  const runPackageUpload = async (file: File, resolvedVersion?: string) => {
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
    const versionStr = resolvedVersion?.trim() || form.version?.trim() || '1.0.0';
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

    const uploadedExt = getExtensionUpper(file.name);
    setStagedPackageFile(null);
    setForm((prev) => {
      const existingFormats = prev.formats ?? [];
      const nextFormats =
        uploadedExt && allowedFormats.includes(uploadedExt) && !existingFormats.includes(uploadedExt)
          ? [...existingFormats, uploadedExt]
          : existingFormats;
      return {
        ...prev,
        version: versionStr,
        formats: nextFormats,
        fileName: file.name,
        downloadSize: formatBytesReadable(file.size),
        downloadAvailable: true,
        uploadStatus: 'ready',
        uploadError: undefined,
      };
    });
    showToast(`Uploaded ${file.name} (v${versionStr}).`);
  };

  const stagedCompileTargets = useMemo(() => {
    if (!stagedPackageFile) return [];
    return getAvailableCompilationTargets(
      getExtensionUpper(stagedPackageFile.name),
      activeCategoryType
    );
  }, [activeCategoryType, stagedPackageFile]);

  const handleSelectPackageFile = async (file: File) => {
    const check = await validateClientPackageFile(activeCategoryType, file);
    if (!check.valid) {
      setPackageError(check.error || 'Invalid package file.');
      showToast(check.error || 'Invalid package file.');
      return;
    }
    setPackageError(null);

    const detected = await extractBuildMetadataFromFile(file);
    const ext = getExtensionUpper(file.name);

    setForm((prev) => {
      const existingFormats = prev.formats ?? [];
      const nextFormats =
        ext && allowedFormats.includes(ext) && !existingFormats.includes(ext)
          ? [...existingFormats, ext]
          : existingFormats;
      return {
        ...prev,
        version: detected.versionName,
        versionCode: detected.versionCode,
        formats: nextFormats,
      };
    });
    setAutoVersionNote(
      `${detected.sourceLabel}: v${detected.versionName} (Code ${detected.versionCode})`
    );

    const targets = getAvailableCompilationTargets(ext, activeCategoryType);
    if (targets.length === 0) {
      setStagedPackageFile(null);
      await runPackageUpload(file, detected.versionName);
      return;
    }
    const direct = isDirectInstallFormat(ext, activeCategoryType);
    const recommended = targets.find((t) => t.recommended);
    setStagedPackageFile(file);
    setCompileTarget(!direct && recommended ? recommended.targetFormat : 'ORIGINAL');
  };

  const handleUploadStagedPackage = async () => {
    if (!stagedPackageFile) return;
    let fileToUpload = stagedPackageFile;
    if (compileTarget !== 'ORIGINAL') {
      try {
        setCompilingPackage(true);
        setPackageError(null);
        const rawBytes = new Uint8Array(await stagedPackageFile.arrayBuffer());
        const compiled = await compilePackageFormat({
          bytes: rawBytes,
          fileName: stagedPackageFile.name,
          sourceFormat: getExtensionUpper(stagedPackageFile.name),
          targetFormat: compileTarget,
          productName: form.name,
          author: form.developerOrAuthor,
        });
        const copy = new Uint8Array(compiled.bytes.byteLength);
        copy.set(compiled.bytes);
        fileToUpload = new File([copy], compiled.fileName, { type: compiled.mimeType });
      } catch (err) {
        setCompilingPackage(false);
        setPackageError(err instanceof Error ? err.message : 'Format compilation failed.');
        return;
      } finally {
        setCompilingPackage(false);
      }
    }
    await runPackageUpload(fileToUpload);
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
    developerOrAuthor: form.developerOrAuthor?.trim() || 'Developer not set',
    publisherInfo: form.publisherInfo?.trim() || 'HEAVEN Cloud Labs',
    shortDescription: form.shortDescription || form.about || 'Product summary preview.',
    about: form.about || '',
    whatsNew: form.whatsNew || '',
    features: form.features ?? [],
    requirements: form.requirements ?? [],
    formats: form.formats ?? [],
    platforms: form.platforms ?? [],
    version: form.version || '1.0.0',
    versionCode:
      toOptionalPositiveInt(form.versionCode) ??
      deriveVersionCodeFromSemver(form.version || '1.0.0'),
    versionHistory: form.versionHistory ?? [],
    downloadSize: form.downloadSize || 'Pending upload',
    fileName: form.fileName || '',
    downloadAvailable: Boolean(form.downloadAvailable),
    uploadStatus: form.uploadStatus ?? 'missing_binary',
    priceCents: Math.max(0, Math.round(toFiniteNumber(form.priceCents, 0))),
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

  const publishCandidate = buildSavePayload('published');
  const publishChecklist = validatePublishReadiness(publishCandidate);
  const hasBinary = Boolean(form.downloadAvailable);
  const canPublish = publishChecklist.ready && hasBinary && guidelinesConfirmed;

  const stepComplete: Record<number, boolean> = {
    1: Boolean(form.name?.trim() && (form.about?.trim() || form.shortDescription?.trim())),
    2: Boolean(hasBinary && form.version?.trim()),
    3: Boolean(form.developerOrAuthor?.trim()),
    4: canPublish && form.status === 'published',
  };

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
                {activeProductId ? form.name || 'Edit Product' : 'Publish Product'}
              </h1>
              <AdminStatusBadge label={form.status || 'draft'} />
            </div>
            <p className="font-mono-tabular truncate text-[11px] text-[#737373] dark:text-[#808080]">
              Step {step} of 4 · {EDITOR_STEPS[step - 1].title}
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

      {/* Horizontal 4-Step Progress Bar */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {EDITOR_STEPS.map((item) => {
          const active = step === item.number;
          const completed = !active && stepComplete[item.number];
          return (
            <button
              key={item.number}
              type="button"
              onClick={() => setStep(item.number)}
              className={`flex min-h-[44px] items-center justify-between gap-2 rounded-2xl border px-3.5 py-2 text-left transition-colors ${
                active
                  ? 'border-[#090909] bg-[#090909] text-white dark:border-white dark:bg-white dark:text-[#090909]'
                  : 'border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E]'
              }`}
            >
              <div className="min-w-0">
                <span
                  className={`font-mono-tabular block text-[10px] font-semibold uppercase tracking-[0.06em] ${
                    active ? 'opacity-75' : 'text-[#737373] dark:text-[#808080]'
                  }`}
                >
                  Step {item.number}
                </span>
                <span className="block truncate text-[12px] font-bold">{item.title}</span>
              </div>
              {completed && (
                <CheckCircle2 className="h-4 w-4 shrink-0 text-[#090909] dark:text-white" />
              )}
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

      {/* Step Content Container */}
      <section className="rounded-[24px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:p-6">
        {/* STEP 1: BASIC INFO */}
        {step === 1 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-[17px] font-bold">1. Basic Info</h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Enter the listing name, select App or Game, and add a description.
              </p>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                App or Game Name *
              </label>
              <input
                type="text"
                value={form.name ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))}
                placeholder="e.g. Obsidian Notes or Starlight Drift"
                className={inputCls}
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Category *
                </label>
                <div className="mt-1.5 grid grid-cols-4 gap-1.5">
                  {CATEGORY_OPTIONS.map((cat) => {
                    const selected = activeCategoryType === cat.id;
                    return (
                      <button
                        key={cat.id}
                        type="button"
                        onClick={() => handleCategoryTypeChange(cat.id)}
                        className={`min-h-[44px] rounded-2xl border px-2 text-[13px] font-semibold transition-colors ${
                          selected
                            ? 'border-[#090909] bg-[#090909] text-white dark:border-white dark:bg-white dark:text-[#090909]'
                            : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:border-[#242424] dark:bg-[#090909] dark:text-[#B3B3B3]'
                        }`}
                      >
                        {cat.label}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Subcategory *
                </label>
                <div className="mt-1.5 flex gap-2">
                  <select
                    aria-label="Subcategory"
                    value={form.subCategory ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, subCategory: e.target.value }))}
                    className="min-h-[44px] min-w-0 flex-1 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[14px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
                  >
                    {availableSubCategories.map((sub) => (
                      <option key={sub} value={sub}>
                        {sub}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                New Subcategory Folder (Optional)
              </label>
              <div className="mt-1.5 flex gap-2">
                <input
                  type="text"
                  value={inlineCategoryName}
                  onChange={(e) => setInlineCategoryName(e.target.value)}
                  placeholder={`Create new ${activeCategoryType} folder...`}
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
                Short Summary *
              </label>
              <input
                type="text"
                value={form.shortDescription ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, shortDescription: e.target.value }))}
                placeholder="One-line summary shown in search and store cards"
                className={inputCls}
              />
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Description *
              </label>
              <textarea
                rows={5}
                value={form.about ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, about: e.target.value }))}
                placeholder="Describe key features, gameplay or capabilities, and how it works..."
                className="mt-1.5 w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[14px] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#090909] dark:focus:border-white"
              />
            </div>
          </div>
        )}

        {/* STEP 2: BUILD & VERSION */}
        {step === 2 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-[17px] font-bold">2. Build &amp; Version</h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Upload the build file. Version Name and Version Code fill automatically from the package.
              </p>
            </div>

            {/* Build Upload Box */}
            <div className="space-y-3 rounded-[22px] bg-[#F5F5F5] p-4 dark:bg-[#1E1E1E]">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-bold">
                    {form.downloadAvailable
                      ? `${form.fileName} (${form.downloadSize})`
                      : 'No build file uploaded yet'}
                  </p>
                  <p className="font-mono-tabular mt-0.5 truncate text-[11px] text-[#737373] dark:text-[#808080]">
                    {allowedFormats.map((f) => `.${f.toLowerCase()}`).slice(0, 8).join(', ')}
                    {allowedFormats.length > 8 ? ` +${allowedFormats.length - 8} more` : ''}
                  </p>
                </div>

                <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
                  <Upload className="h-4 w-4" />
                  <span>
                    {packageProgress !== null && Number.isFinite(packageProgress)
                      ? `Uploading ${packageProgress}%`
                      : form.downloadAvailable
                      ? 'Select New Build'
                      : 'Upload Build File'}
                  </span>
                  <input
                    type="file"
                    accept={getPackageAcceptAttr(activeCategoryType, form.subCategory)}
                    disabled={packageProgress !== null || compilingPackage}
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (file) void handleSelectPackageFile(file);
                    }}
                    className="sr-only"
                  />
                </label>
              </div>

              {autoVersionNote && (
                <p className="font-mono-tabular rounded-xl border border-[#E5E5E5] bg-white px-3 py-2 text-[11px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white">
                  {autoVersionNote}
                </p>
              )}

              {stagedPackageFile && (
                <div className="flex flex-col gap-2.5 rounded-[16px] border border-[#E5E5E5] bg-white p-3.5 dark:border-[#2E2E2E] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between">
                  <div className="min-w-0">
                    <p className="truncate text-[12px] font-bold">{stagedPackageFile.name}</p>
                    <p className="font-mono-tabular text-[11px] text-[#737373] dark:text-[#808080]">
                      {formatBytesReadable(stagedPackageFile.size)}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {stagedCompileTargets.length > 0 && (
                      <select
                        aria-label="Compilation target format"
                        value={compileTarget}
                        onChange={(e) => setCompileTarget(e.target.value)}
                        className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
                      >
                        <option value="ORIGINAL">
                          Original (.{getExtensionUpper(stagedPackageFile.name).toLowerCase()})
                        </option>
                        {stagedCompileTargets.map((t) => (
                          <option key={t.targetFormat} value={t.targetFormat}>
                            {t.label}
                          </option>
                        ))}
                      </select>
                    )}

                    <button
                      type="button"
                      disabled={packageProgress !== null || compilingPackage}
                      onClick={() => void handleUploadStagedPackage()}
                      className="min-h-[38px] rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                    >
                      {compilingPackage
                        ? 'Compiling...'
                        : compileTarget !== 'ORIGINAL'
                        ? 'Compile & Upload'
                        : 'Upload Build'}
                    </button>
                  </div>
                </div>
              )}

              {packageProgress !== null && Number.isFinite(packageProgress) && (
                <div className="h-2 w-full overflow-hidden rounded-full bg-[#E5E5E5] dark:bg-[#242424]">
                  <div
                    className="h-full rounded-full bg-[#090909] transition-all duration-150 dark:bg-white"
                    style={{ width: `${Math.min(100, Math.max(0, packageProgress))}%` }}
                  />
                </div>
              )}

              {packageError && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-[16px] border border-[#090909]/25 bg-white px-3.5 py-2.5 text-[12px] font-medium text-[#090909] dark:border-white/25 dark:bg-[#141414] dark:text-white">
                  <span>{packageError}</span>
                  {lastPackageFile && (
                    <button
                      type="button"
                      onClick={() => void runPackageUpload(lastPackageFile)}
                      className="inline-flex min-h-[34px] items-center gap-1 rounded-full bg-[#090909] px-3.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#090909]"
                    >
                      <RefreshCw className="h-3 w-3" />
                      <span>Retry</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            {/* Version Name & Version Code */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Version Name *
                </label>
                <input
                  type="text"
                  value={form.version ?? '1.0.0'}
                  onChange={(e) => {
                    const nextVersion = e.target.value;
                    setForm((p) => ({
                      ...p,
                      version: nextVersion,
                      versionCode: p.versionCode ?? deriveVersionCodeFromSemver(nextVersion),
                    }));
                  }}
                  placeholder="1.0.0"
                  className={`font-mono-tabular ${inputCls}`}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Version Code (Automatic via File) *
                </label>
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={
                    typeof form.versionCode === 'number' && Number.isFinite(form.versionCode)
                      ? form.versionCode
                      : 10000
                  }
                  onChange={(e) => {
                    const parsed = parseInt(e.target.value, 10);
                    setForm((p) => ({
                      ...p,
                      versionCode: Number.isFinite(parsed) && parsed > 0 ? parsed : 1,
                    }));
                  }}
                  placeholder="10000"
                  className={`font-mono-tabular ${inputCls}`}
                />
              </div>
            </div>

            <div>
              <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                Release Notes
              </label>
              <input
                type="text"
                value={form.whatsNew ?? ''}
                onChange={(e) => setForm((p) => ({ ...p, whatsNew: e.target.value }))}
                placeholder="What's new in this build..."
                className={inputCls}
              />
            </div>

            {/* Target Platforms & Formats */}
            <div className="space-y-3 border-t border-[#E5E5E5] pt-4 dark:border-[#242424]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Target Platforms
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {SUPPORTED_PLATFORMS.map((platform) => {
                    const selected = normalizeSupportedPlatforms(form.platforms ?? []).includes(
                      platform
                    );
                    return (
                      <button
                        key={platform}
                        type="button"
                        onClick={() => togglePlatform(platform)}
                        className={`min-h-[34px] rounded-full px-3.5 text-[12px] font-semibold transition-colors ${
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
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                    Supported Formats ({(form.formats ?? []).length} selected)
                  </label>
                  {activeCategoryType === 'assets' && allowedFormats.length > 16 && (
                    <div className="flex items-center gap-1">
                      {(
                        [
                          { id: 'all', label: 'All' },
                          { id: '2d', label: '2D' },
                          { id: '3d', label: '3D' },
                          { id: 'other', label: 'Audio / Fonts' },
                        ] as const
                      ).map((grp) => (
                        <button
                          key={grp.id}
                          type="button"
                          onClick={() => setAssetFormatTab(grp.id)}
                          className={`min-h-[28px] rounded-full px-3 text-[11px] font-semibold transition-colors ${
                            assetFormatTab === grp.id
                              ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                              : 'bg-[#F5F5F5] text-[#525252] dark:bg-[#1E1E1E] dark:text-[#B3B3B3]'
                          }`}
                        >
                          {grp.label}
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                {activeCategoryType === 'apps' || activeCategoryType === 'games' ? (
                  <div className="space-y-2 rounded-[18px] border border-[#E5E5E5] bg-[#FAFAFA] p-3 dark:border-[#242424] dark:bg-[#090909]">
                    {(['Android', 'Windows', 'macOS'] as const).map((os) => {
                      const groupFmts = PLATFORM_FORMAT_GROUPS[os].filter((f) =>
                        allowedFormats.includes(f)
                      );
                      const list =
                        os === 'Windows' &&
                        activeCategoryType === 'games' &&
                        allowedFormats.includes('APPIMAGE')
                          ? [...groupFmts, 'APPIMAGE']
                          : groupFmts;
                      return (
                        <div key={os} className="flex flex-wrap items-center gap-1.5">
                          <span className="w-16 shrink-0 text-[11px] font-semibold text-[#737373] dark:text-[#808080]">
                            {os}
                          </span>
                          {list.map((fmt) => {
                            const selected = (form.formats ?? []).includes(fmt);
                            return (
                              <button
                                key={`${os}-${fmt}`}
                                type="button"
                                onClick={() => toggleFormat(fmt)}
                                className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                                  selected
                                    ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                                    : 'border border-[#E5E5E5] bg-white text-[#525252] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]'
                                }`}
                              >
                                .{fmt.toLowerCase()}
                              </button>
                            );
                          })}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="flex max-h-40 flex-wrap gap-1.5 overflow-y-auto rounded-[18px] border border-[#E5E5E5] bg-[#FAFAFA] p-3 dark:border-[#242424] dark:bg-[#090909]">
                    {allowedFormats
                      .filter((fmt) => {
                        if (activeCategoryType !== 'assets' || assetFormatTab === 'all') return true;
                        if (assetFormatTab === '2d') {
                          return (FORMAT_2D_LIST as readonly string[]).includes(fmt);
                        }
                        if (assetFormatTab === '3d') {
                          return (FORMAT_3D_LIST as readonly string[]).includes(fmt);
                        }
                        return (
                          !(FORMAT_2D_LIST as readonly string[]).includes(fmt) &&
                          !(FORMAT_3D_LIST as readonly string[]).includes(fmt)
                        );
                      })
                      .map((fmt) => {
                        const selected = (form.formats ?? []).includes(fmt);
                        return (
                          <button
                            key={fmt}
                            type="button"
                            onClick={() => toggleFormat(fmt)}
                            className={`min-h-[30px] rounded-full px-2.5 text-[11px] font-semibold transition-colors ${
                              selected
                                ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                                : 'border border-[#E5E5E5] bg-white text-[#525252] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3]'
                            }`}
                          >
                            .{fmt.toLowerCase()}
                          </button>
                        );
                      })}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* STEP 3: STORE LISTING */}
        {step === 3 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-[17px] font-bold">3. Store Listing</h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Upload the app icon and screenshots, and enter the publisher or developer name.
              </p>
            </div>

            {/* Publisher & Developer */}
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Developer / Studio Name *
                </label>
                <input
                  type="text"
                  value={form.developerOrAuthor ?? ''}
                  onChange={(e) =>
                    setForm((p) => ({ ...p, developerOrAuthor: e.target.value }))
                  }
                  placeholder="e.g. Atelier Nord"
                  className={inputCls}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Publisher Name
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

            {/* App Icon Upload */}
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
                  {form.artworkUrl ? 'App icon uploaded' : 'App Icon (.png, .webp, .svg)'}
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

            {/* Screenshots Upload & Gallery */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Screenshots &amp; Visual Media
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Gallery media category"
                    value={galleryType}
                    onChange={(e) =>
                      setGalleryType(e.target.value as 'screenshot' | 'preview' | 'promotional')
                    }
                    className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-[#F5F5F5] px-4 text-[12px] font-semibold dark:border-[#242424] dark:bg-[#090909]"
                  >
                    <option value="screenshot">Screenshot (.webp)</option>
                    <option value="preview">Preview (.webp)</option>
                    <option value="promotional">Promotional (.webp)</option>
                  </select>

                  <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2 rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]">
                    <Plus className="h-4 w-4" />
                    <span>
                      {mediaUploading === galleryType ? 'Uploading...' : `Upload ${galleryType}`}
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
              </div>

              {mediaItems.length === 0 ? (
                <p className="rounded-[20px] border border-dashed border-[#E5E5E5] px-4 py-6 text-center text-[12px] text-[#737373] dark:border-[#242424] dark:text-[#808080]">
                  No screenshots uploaded yet.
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

            {/* Pricing & Placement */}
            <div className="grid grid-cols-1 gap-4 border-t border-[#E5E5E5] pt-4 dark:border-[#242424] sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Price (USD, 0 = Free)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={(Math.max(0, toFiniteNumber(form.priceCents, 0)) / 100).toFixed(2)}
                  onChange={(e) => {
                    const usd = Math.max(0, toFiniteNumber(e.target.value, 0));
                    setForm((p) => ({ ...p, priceCents: Math.round(usd * 100) }));
                  }}
                  className={`font-mono-tabular ${inputCls}`}
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Search Keywords (comma-separated)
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
                  placeholder="productivity, notes, offline"
                  className={inputCls}
                />
              </div>

              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <label className="flex min-h-[42px] flex-1 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]">
                  <span className="text-[13px] font-semibold">Featured Listing</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.featured)}
                    onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>
                <label className="flex min-h-[42px] flex-1 cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#242424] dark:bg-[#090909]">
                  <span className="text-[13px] font-semibold">Popular / Highlighted</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.popular)}
                    onChange={(e) => setForm((p) => ({ ...p, popular: e.target.checked }))}
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>
              </div>

              {collections.length > 0 && (
                <div className="sm:col-span-2">
                  <p className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                    Collections
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {collections.map((col) => {
                      const checked = (form.collectionIds ?? []).includes(col.id);
                      return (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => toggleCollection(col.id)}
                          className={`min-h-[34px] rounded-full px-3.5 text-[12px] font-semibold transition-colors ${
                            checked
                              ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                              : 'border border-[#E5E5E5] bg-[#F5F5F5] text-[#525252] dark:border-[#242424] dark:bg-[#090909] dark:text-[#B3B3B3]'
                          }`}
                        >
                          {col.title}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* STEP 4: REVIEW & PUBLISH */}
        {step === 4 && (
          <div className="space-y-5">
            <div>
              <h2 className="font-display text-[17px] font-bold">4. Review &amp; Publish</h2>
              <p className="mt-0.5 text-[12px] text-[#737373] dark:text-[#808080]">
                Verify your listing, confirm privacy and content guidelines, and publish live.
              </p>
            </div>

            {/* Listing Preview Card */}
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
                  {previewProductModel.developerOrAuthor} ·{' '}
                  <span className="capitalize">{previewProductModel.category}</span> ·{' '}
                  {previewProductModel.subCategory} ·{' '}
                  <span className="font-semibold text-[#090909] dark:text-white">
                    {formatPrice(previewProductModel.priceCents)}
                  </span>
                </p>
                <p className="font-mono-tabular mt-0.5 text-[11px] text-[#737373] dark:text-[#808080]">
                  v{previewProductModel.version} · Code {previewProductModel.versionCode} ·{' '}
                  {previewProductModel.downloadSize}
                </p>
              </div>
            </div>

            {/* Readiness Checks */}
            <div className="space-y-2.5 rounded-[20px] border border-[#E5E5E5] p-4 dark:border-[#242424]">
              <p className="text-[12px] font-bold">Release Checklist</p>
              <div className="flex items-center gap-2 text-[12px]">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    publishChecklist.ready
                      ? 'text-[#090909] dark:text-white'
                      : 'text-[#A3A3A3] dark:text-[#666666]'
                  }`}
                />
                <span>
                  {publishChecklist.ready
                    ? 'Basic info, description, and developer verified'
                    : publishChecklist.errors[0]}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    hasBinary ? 'text-[#090909] dark:text-white' : 'text-[#A3A3A3] dark:text-[#666666]'
                  }`}
                />
                <span>
                  {hasBinary
                    ? `Build file ready (${form.fileName})`
                    : 'Build file upload required in Step 2'}
                </span>
              </div>
              <div className="flex items-center gap-2 text-[12px]">
                <CheckCircle2
                  className={`h-4 w-4 shrink-0 ${
                    guidelinesConfirmed
                      ? 'text-[#090909] dark:text-white'
                      : 'text-[#A3A3A3] dark:text-[#666666]'
                  }`}
                />
                <span>
                  {guidelinesConfirmed
                    ? 'Privacy and content guidelines confirmed'
                    : 'Privacy and content guidelines confirmation required'}
                </span>
              </div>
            </div>

            {/* Privacy & Content Guidelines Confirmation */}
            <label className="flex cursor-pointer items-start gap-3 rounded-[20px] border border-[#E5E5E5] bg-[#FAFAFA] p-4 transition-colors hover:border-[#090909]/40 dark:border-[#242424] dark:bg-[#090909] dark:hover:border-white/40">
              <input
                type="checkbox"
                checked={guidelinesConfirmed}
                onChange={(e) => setGuidelinesConfirmed(e.target.checked)}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#090909] dark:accent-white"
              />
              <div className="min-w-0">
                <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#090909] dark:text-white">
                  <ShieldCheck className="h-4 w-4 shrink-0" />
                  <span>Confirm Privacy &amp; Content Guidelines</span>
                </span>
                <span className="mt-0.5 block text-[12px] text-[#737373] dark:text-[#808080]">
                  I confirm this app or game complies with HEAVEN privacy, malware-free distribution, and content guidelines.
                </span>
              </div>
            </label>

            {/* Publish Actions */}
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
                disabled={saving || !canPublish}
                onClick={() => handleSaveStatus('published', true)}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full bg-[#090909] px-6 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-45 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
              >
                <Check className="h-4 w-4" />
                <span>{saving ? 'Publishing...' : 'Publish'}</span>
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

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(4, s + 1))}
            className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Next Step
          </button>
        ) : (
          <button
            type="button"
            disabled={saving || !canPublish}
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
