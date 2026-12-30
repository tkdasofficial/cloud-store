import React, { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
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
  X,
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
  IMAGE_GALLERY_ACCEPT_ATTR,
  IMAGE_ICON_ACCEPT_ATTR,
  detectPlatformsFromFormat,
  formatBytesReadable,
  getAllowedFormatsForProduct,
  getExtensionUpper,
  getFormatsForPlatforms,
  getPackageAcceptAttr,
  prepareClientMediaFile,
  validateClientPackageFile,
} from '../../utils/productFormats';
import {
  deriveVersionCodeFromSemver,
  extractBuildMetadataFromFile,
} from '../../utils/buildMetadata';
import { DriveMediaImage } from '../../components/DriveMediaImage';
import { ProductArtwork } from '../../components/ProductArtwork';
import { getProductPath, getProductPid } from '../../utils/productUrl';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  ADMIN_TEXTAREA_CLASS,
  ADMIN_TOGGLE_CARD_CLASS,
  AdminSegmentedTabs,
  AdminStatusBadge,
  AdminSurface,
} from './AdminShared';
import { useAdminHeader } from './AdminLayout';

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
  subCategory: '',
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
  const [autoVersionNote, setAutoVersionNote] = useState<string | null>(null);
  const [syncingJson, setSyncingJson] = useState(false);
  const [guidelinesConfirmed, setGuidelinesConfirmed] = useState<boolean>(
    () => existingProduct?.status === 'published'
  );
  const [priceText, setPriceText] = useState<string>(() => {
    const cents = Math.max(0, toFiniteNumber(existingProduct?.priceCents, 0));
    return cents === 0 ? '0' : (cents / 100).toFixed(2);
  });
  const [tagInput, setTagInput] = useState<string>('');
  const hydratedProductIdRef = useRef<string | null>(existingProduct?.id ?? null);

  useEffect(() => {
    if (!existingProduct) return;

    const ext = existingProduct.fileName ? getExtensionUpper(existingProduct.fileName) : '';
    const vCode =
      existingProduct.versionCode ??
      deriveVersionCodeFromSemver(existingProduct.version || '1.0.0');

    if (hydratedProductIdRef.current !== existingProduct.id) {
      hydratedProductIdRef.current = existingProduct.id;
      setActiveProductId(existingProduct.id);
      const detectedFormats =
        ext && existingProduct.downloadAvailable
          ? [ext]
          : existingProduct.formats;
      const detectedPlatforms =
        ext && existingProduct.downloadAvailable
          ? detectPlatformsFromFormat(ext, existingProduct.platforms)
          : existingProduct.platforms;

      setForm({
        ...existingProduct,
        versionCode: vCode,
        formats: detectedFormats,
        platforms: detectedPlatforms,
      });
      const hydratedCents = Math.max(0, toFiniteNumber(existingProduct.priceCents, 0));
      setPriceText(hydratedCents === 0 ? '0' : (hydratedCents / 100).toFixed(2));
      if (existingProduct.downloadAvailable && existingProduct.fileName) {
        setAutoVersionNote(
          `Detected .${ext.toLowerCase() || 'bin'} (${(detectedPlatforms ?? []).join(', ')}) · v${existingProduct.version} (Code ${vCode})`
        );
      }
      if (existingProduct.status === 'published') {
        setGuidelinesConfirmed(true);
      }
      return;
    }

    // Subsequent catalog refresh (e.g. after package/media upload): sync server binary status without clobbering detected/in-progress edits
    setForm((prev) => ({
      ...prev,
      downloadAvailable: existingProduct.downloadAvailable || prev.downloadAvailable,
      uploadStatus: existingProduct.uploadStatus || prev.uploadStatus,
      downloadSize:
        existingProduct.downloadAvailable && existingProduct.downloadSize !== 'Pending upload'
          ? existingProduct.downloadSize
          : prev.downloadSize,
      fileName: existingProduct.fileName || prev.fileName,
      artworkUrl: existingProduct.artworkUrl || prev.artworkUrl,
    }));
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
    return filtered;
  }, [activeCategoryType, categoryConfig, form.subCategory]);

  const suggestedTags = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    const add = (raw: string) => {
      const clean = raw.trim();
      const key = clean.toLowerCase();
      if (!clean || RESERVED_FILTER_CHIPS.has(key) || seen.has(key)) return;
      seen.add(key);
      list.push(clean);
    };
    (['apps', 'games', 'books', 'assets'] as const).forEach((type) => {
      (categoryConfig[type] ?? []).forEach(add);
    });
    for (const p of products) {
      if (p.subCategory) add(p.subCategory);
      for (const t of p.tags ?? []) add(t);
    }
    return list.slice(0, 18);
  }, [categoryConfig, products]);

  useEffect(() => {
    if (existingProduct || form.subCategory?.trim()) return;
    const firstBackendSub = (categoryConfig[activeCategoryType] ?? []).find(
      (c) => !RESERVED_FILTER_CHIPS.has(c.toLowerCase())
    );
    if (firstBackendSub) {
      setForm((prev) => (prev.subCategory?.trim() ? prev : { ...prev, subCategory: firstBackendSub }));
    }
  }, [activeCategoryType, categoryConfig, existingProduct, form.subCategory]);

  const allowedFormats = useMemo(
    () => getAllowedFormatsForProduct(activeCategoryType, form.subCategory),
    [activeCategoryType, form.subCategory]
  );

  const visiblePlatformFormats = useMemo(
    () => getFormatsForPlatforms(activeCategoryType, form.platforms ?? [], form.subCategory),
    [activeCategoryType, form.platforms, form.subCategory]
  );

  const handleCategoryTypeChange = (nextCategory: ProductCategory) => {
    const typeSubs = (categoryConfig[nextCategory] ?? []).filter(
      (c) => !RESERVED_FILTER_CHIPS.has(c.toLowerCase())
    );
    const defaultSub = typeSubs[0] || '';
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

  const addTags = (rawValue: string) => {
    const incoming = rawValue
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    if (incoming.length === 0) return;
    setForm((prev) => {
      const current = [...(prev.tags ?? [])];
      const existingLower = new Set(current.map((t) => t.toLowerCase()));
      for (const tag of incoming) {
        if (current.length >= 12) break;
        if (!existingLower.has(tag.toLowerCase())) {
          current.push(tag);
          existingLower.add(tag.toLowerCase());
        }
      }
      return { ...prev, tags: current };
    });
    setTagInput('');
  };

  const removeTag = (tagToRemove: string) => {
    setForm((prev) => ({
      ...prev,
      tags: (prev.tags ?? []).filter((t) => t !== tagToRemove),
    }));
  };

  const togglePresetTag = (preset: string) => {
    const current = form.tags ?? [];
    const exists = current.some((t) => t.toLowerCase() === preset.toLowerCase());
    if (exists) {
      setForm((prev) => ({
        ...prev,
        tags: (prev.tags ?? []).filter((t) => t.toLowerCase() !== preset.toLowerCase()),
      }));
    } else {
      addTags(preset);
    }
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
      subCategory: form.subCategory?.trim() || '',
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
          : [normalizedCategory, form.subCategory?.trim().toLowerCase() ?? ''].filter(Boolean),
      priceCents: Math.max(0, Math.round(toFiniteNumber(form.priceCents, 0))),
      seoTitle: form.seoTitle?.trim() || undefined,
      seoDescription: form.seoDescription?.trim() || undefined,
      isbn: form.isbn?.trim() || undefined,
      trailerUrl: form.trailerUrl?.trim() || undefined,
      usageRights: form.usageRights?.trim() || undefined,
      compatibility: form.compatibility?.trim() || undefined,
      engineOrTool: form.engineOrTool?.trim() || undefined,
      status: desiredStatus,
    };
  };

  const ensureDraftCreated = async (): Promise<string | null> => {
    if (activeProductId) {
      if (
        existingProduct &&
        (existingProduct.category !== activeCategoryType ||
          existingProduct.subCategory !== form.subCategory)
      ) {
        const syncRes = await upsertProduct(
          buildSavePayload((form.status as PublishStatus) || 'draft')
        );
        if (!syncRes.ok) {
          setFormErrors([syncRes.error || 'Could not sync updated category before upload.']);
          return null;
        }
      }
      return activeProductId;
    }
    if (!form.name?.trim()) {
      setFormErrors(['Enter a name in Step 1 (Basic Info) before uploading files.']);
      setStep(1);
      return null;
    }
    if (!form.subCategory?.trim()) {
      setFormErrors(['Select or create a subcategory in Step 1 (Basic Info) before uploading files.']);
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
    if (!candidate.subCategory?.trim()) {
      setFormErrors(['Select or create a subcategory before saving.']);
      setStep(1);
      return;
    }
    if (desiredStatus === 'published') {
      const check = validatePublishReadiness(candidate);
      if (!check.ready) {
        setFormErrors(check.errors);
        return;
      }
      if (!candidate.downloadAvailable) {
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
      navigate('/security/products');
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
    const selectedFiles = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (selectedFiles.length === 0) return;

    const preparedFiles: File[] = [];
    for (const rawFile of selectedFiles) {
      const prepared = await prepareClientMediaFile(mediaType, rawFile);
      if (!prepared.valid || !prepared.file) {
        showToast(prepared.error || 'Invalid artwork file.');
        return;
      }
      preparedFiles.push(prepared.file);
    }

    const id = await ensureDraftCreated();
    if (!id) return;

    setMediaUploading(mediaType);
    const uploadedUrls: string[] = [];
    let lastError: string | undefined;

    for (const fileToUpload of preparedFiles) {
      const res = await uploadProductMedia(id, mediaType, fileToUpload);
      if (!res.ok) {
        lastError = res.error || `Failed to upload ${fileToUpload.name}.`;
        break;
      }
      if (res.mediaUrl) {
        uploadedUrls.push(res.mediaUrl);
      }
    }

    setMediaUploading(null);

    if (uploadedUrls.length === 0 && lastError) {
      showToast(lastError);
      return;
    }

    const updated = await fetchProductMedia(id);
    setMediaItems(updated);

    if (mediaType === 'icon' && uploadedUrls[0]) {
      setForm((prev) => ({ ...prev, artworkUrl: uploadedUrls[0], artworkVariant: 'image' }));
    } else if (
      (mediaType === 'screenshot' || mediaType === 'preview') &&
      uploadedUrls.length > 0
    ) {
      setForm((prev) => ({
        ...prev,
        screenshots: Array.from(new Set([...(prev.screenshots ?? []), ...uploadedUrls])),
      }));
    }

    if (lastError) {
      showToast(lastError);
    } else {
      showToast(
        preparedFiles.length === 1
          ? `Uploaded ${preparedFiles[0].name} to Google Drive.`
          : `Uploaded ${preparedFiles.length} images to Google Drive.`
      );
    }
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
    } else if (item.mediaType === 'screenshot' || item.mediaType === 'preview') {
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
    const detectedPlatforms = uploadedExt
      ? detectPlatformsFromFormat(uploadedExt, form.platforms ?? [])
      : form.platforms ?? ['Android'];
    const resolvedFormats =
      uploadedExt && allowedFormats.includes(uploadedExt)
        ? [uploadedExt]
        : form.formats;

    setForm((prev) => ({
      ...prev,
      version: versionStr,
      formats: resolvedFormats,
      platforms: detectedPlatforms,
      fileName: file.name,
      downloadSize: formatBytesReadable(file.size),
      downloadAvailable: true,
      uploadStatus: 'ready',
      uploadError: undefined,
    }));
    showToast(`Uploaded ${file.name} (.${uploadedExt.toLowerCase()} · v${versionStr}) to Google Drive.`);
  };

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
    const detectedPlatforms = detectPlatformsFromFormat(ext, form.platforms ?? []);

    setForm((prev) => ({
      ...prev,
      version: detected.versionName,
      versionCode: detected.versionCode,
      formats: ext && allowedFormats.includes(ext) ? [ext] : prev.formats,
      platforms: detectedPlatforms,
    }));
    setAutoVersionNote(
      `Auto-detected .${ext.toLowerCase()} (${detectedPlatforms.join(', ')}) · ${detected.sourceLabel}: v${detected.versionName} (Code ${detected.versionCode})`
    );

    await runPackageUpload(file, detected.versionName);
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
    productCode: form.productCode,
    slug: form.slug || 'preview',
    name: form.name?.trim() || 'Untitled Product',
    category: activeCategoryType,
    subCategory: form.subCategory || 'Uncategorized',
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
    tags: form.tags ?? [],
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

  const inputCls = ADMIN_INPUT_CLASS;

  const headerConfig = useMemo(
    () => ({
      title: activeProductId ? form.name || 'Edit Product' : 'New Product',
      subtitle: `Step ${step} of 4 · ${EDITOR_STEPS[step - 1].title}${
        activeProductId
          ? ` · PID ${getProductPid({ id: activeProductId, productCode: form.productCode })}`
          : ''
      }`,
      badge: <AdminStatusBadge label={form.status || 'draft'} emphasis="solid" />,
      backAriaLabel: 'Back to Products',
      onBack: () => goBack({ preferTarget: '/security/products' }),
      rightSlot: activeProductId ? (
        <button
          type="button"
          disabled={syncingJson}
          onClick={handleManualSyncJson}
          className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-3.5`}
        >
          <FolderSync className={`h-3.5 w-3.5 ${syncingJson ? 'animate-spin' : ''}`} />
          <span className="hidden sm:inline">{syncingJson ? 'Syncing...' : 'Sync product.json'}</span>
        </button>
      ) : undefined,
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [activeProductId, form.name, form.productCode, form.status, step, syncingJson, goBack]
  );

  useAdminHeader(headerConfig);

  return (
    <div className="space-y-6 pb-24">
      {/* Capsule Stepper */}
      <nav
        aria-label="Editor steps"
        className="flex items-center gap-1.5 overflow-x-auto rounded-full bg-black/[0.05] p-1 no-scrollbar dark:bg-white/[0.08]"
      >
        {EDITOR_STEPS.map((item) => {
          const active = step === item.number;
          const completed = !active && stepComplete[item.number];
          return (
            <button
              key={item.number}
              type="button"
              onClick={() => setStep(item.number)}
              className={`relative flex min-h-[38px] flex-1 shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-full px-4 text-[12.5px] font-semibold transition-colors ${
                active
                  ? 'text-[#1D1D1F] dark:text-[#F5F5F7]'
                  : 'text-[#6E6E73] hover:text-[#1D1D1F] dark:text-[#98989D] dark:hover:text-[#F5F5F7]'
              }`}
            >
              {active && (
                <motion.span
                  layoutId="editor-step-pill"
                  transition={{ type: 'spring', stiffness: 460, damping: 36 }}
                  className="absolute inset-0 rounded-full bg-white shadow-sm dark:bg-[#2C2C2E]"
                />
              )}
              <span
                className={`font-mono-tabular relative z-10 flex h-5 w-5 items-center justify-center rounded-full text-[11px] font-bold ${
                  active
                    ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                    : completed
                    ? 'bg-[#0B8F5F] text-white dark:bg-[#30D158] dark:text-[#04210F]'
                    : 'bg-black/[0.08] text-[#515154] dark:bg-white/[0.12] dark:text-[#A1A1A6]'
                }`}
              >
                {completed ? <Check className="h-3 w-3" /> : item.number}
              </span>
              <span className="relative z-10">{item.title}</span>
            </button>
          );
        })}
      </nav>

      {formErrors.length > 0 && (
        <div
          role="alert"
          className="rounded-[18px] bg-[#EF4444]/10 p-4 text-[12.5px] font-medium text-[#B91C1C] dark:bg-[#EF4444]/18 dark:text-[#FCA5A5]"
        >
          <ul className="list-disc space-y-1 pl-4">
            {formErrors.map((err) => (
              <li key={err}>{err}</li>
            ))}
          </ul>
        </div>
      )}

      {/* Step Content Container */}
      <AdminSurface className="p-5 sm:p-6">
        <motion.div
          key={step}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
        >
          {/* STEP 1: BASIC INFO */}
          {step === 1 && (
            <div className="space-y-5">
              <div className="border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
                <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  1. Basic Info
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  Listing title, type classification, and storefront summary.
                </p>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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
                  <label className="mb-1.5 block text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                    Category *
                  </label>
                  <AdminSegmentedTabs
                    layoutId="editor-category-tab"
                    items={CATEGORY_OPTIONS}
                    value={activeCategoryType}
                    onChange={handleCategoryTypeChange}
                  />
                </div>

                <div>
                  <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                    Subcategory *
                  </label>
                  <select
                    aria-label="Subcategory"
                    value={form.subCategory ?? ''}
                    onChange={(e) => setForm((p) => ({ ...p, subCategory: e.target.value }))}
                    className={inputCls}
                  >
                    {availableSubCategories.length === 0 ? (
                      <option value="">No categories yet — create one below</option>
                    ) : (
                      availableSubCategories.map((sub) => (
                        <option key={sub} value={sub}>
                          {sub}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                  New Subcategory Folder (Optional)
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={inlineCategoryName}
                    onChange={(e) => setInlineCategoryName(e.target.value)}
                    placeholder={`Create new ${activeCategoryType} folder...`}
                    className={`${ADMIN_INPUT_CLASS} mt-0 min-w-0 flex-1`}
                  />
                  <button
                    type="button"
                    disabled={creatingInlineCategory || !inlineCategoryName.trim()}
                    onClick={handleCreateInlineCategory}
                    className={ADMIN_BTN_PRIMARY}
                  >
                    <FolderPlus className="h-3.5 w-3.5" />
                    <span>{creatingInlineCategory ? 'Creating...' : 'Create'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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
                <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                  Description *
                </label>
                <textarea
                  rows={5}
                  value={form.about ?? ''}
                  onChange={(e) => setForm((p) => ({ ...p, about: e.target.value }))}
                  placeholder="Describe key features, gameplay or capabilities, and how it works..."
                  className={ADMIN_TEXTAREA_CLASS}
                />
              </div>
            </div>
          )}

          {/* STEP 2: BUILD & VERSION */}
          {step === 2 && (
            <div className="space-y-5">
              <div className="border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
                <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  2. Build &amp; Version
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  {(activeCategoryType === 'apps' || activeCategoryType === 'games')
                    ? 'Select a target platform to preview its formats, then upload a build for automatic detection.'
                    : 'Upload one file — format and version metadata detect automatically and sync to Google Drive.'}
                </p>
              </div>

              {/* 1. Platform Selection First + Single-Line Compact Formats Bar */}
              <div className="space-y-2.5">
                {(activeCategoryType === 'apps' || activeCategoryType === 'games') && (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                      Target Platform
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
                            className={`min-h-[34px] rounded-full px-4 text-[12px] font-semibold transition-colors ${
                              selected
                                ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                                : 'bg-black/[0.05] text-[#515154] hover:bg-black/[0.09] dark:bg-white/[0.09] dark:text-[#A1A1A6] dark:hover:bg-white/[0.14]'
                            }`}
                          >
                            {platform}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                <div className="flex items-center gap-2 rounded-full bg-[#F5F5F7] px-3.5 py-2 dark:bg-[#2C2C2E]">
                  <span className="shrink-0 text-[11px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                    Formats
                  </span>
                  <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto whitespace-nowrap no-scrollbar">
                    {visiblePlatformFormats.map((fmt) => {
                      const detectedMatch =
                        Boolean(form.downloadAvailable || form.fileName) &&
                        (form.formats ?? []).includes(fmt);
                      return (
                        <span
                          key={fmt}
                          className={`font-mono-tabular inline-flex min-h-[24px] shrink-0 items-center rounded-full px-2.5 text-[11px] font-semibold ${
                            detectedMatch
                              ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                              : 'bg-white text-[#515154] dark:bg-[#1C1C1E] dark:text-[#A1A1A6]'
                          }`}
                        >
                          .{fmt.toLowerCase()}
                        </span>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 2. Build Upload Bar */}
              <div className="space-y-3 rounded-2xl border border-black/[0.07] bg-[#F5F5F7] p-4 dark:border-white/[0.08] dark:bg-[#2C2C2E]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-[13.5px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {form.fileName
                          ? `${form.fileName}${form.downloadSize && form.downloadSize !== 'Pending upload' ? ` (${form.downloadSize})` : ''}`
                          : 'No build file uploaded yet'}
                      </p>
                      {(form.downloadAvailable || Boolean(form.fileName)) && (form.formats?.[0] || form.fileName) && (
                        <AdminStatusBadge
                          label={`.${(form.formats?.[0] || getExtensionUpper(form.fileName || '')).toLowerCase()}`}
                          emphasis="solid"
                        />
                      )}
                    </div>
                    <p className="mt-0.5 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                      {form.downloadAvailable || form.fileName
                        ? 'Format & platform auto-detected and stored in Google Drive.'
                        : 'Select any supported file; system auto-detects format, version & platform.'}
                    </p>
                  </div>

                  <label className={`${ADMIN_BTN_PRIMARY} cursor-pointer`}>
                    <Upload className="h-4 w-4" />
                    <span>
                      {packageProgress !== null && Number.isFinite(packageProgress)
                        ? `Uploading ${packageProgress}%`
                        : form.downloadAvailable
                        ? 'Upload New Build'
                        : 'Upload File'}
                    </span>
                    <input
                      type="file"
                      accept={getPackageAcceptAttr(activeCategoryType, form.subCategory)}
                      disabled={packageProgress !== null}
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
                  <p className="font-mono-tabular text-[11.5px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                    {autoVersionNote}
                  </p>
                )}

                {packageProgress !== null && Number.isFinite(packageProgress) && (
                  <div className="h-2 w-full overflow-hidden rounded-full bg-black/[0.08] dark:bg-white/[0.12]">
                    <div
                      className="h-full w-full origin-left rounded-full bg-[#0071E3] transition-transform duration-150 dark:bg-[#0A84FF]"
                      style={{
                        transform: `scaleX(${Math.min(1, Math.max(0, packageProgress / 100))})`,
                      }}
                    />
                  </div>
                )}

                {packageError && (
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-black/[0.06] pt-2.5 text-[12px] font-medium text-[#DC2626] dark:border-white/[0.08] dark:text-[#FF6961]">
                    <span>{packageError}</span>
                    {lastPackageFile && (
                      <button
                        type="button"
                        onClick={() => void runPackageUpload(lastPackageFile)}
                        className={`${ADMIN_BTN_PRIMARY} min-h-[34px] px-3.5`}
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>Retry</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* 3. Version Name & Version Code */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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
                  <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                    Version Code *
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
                <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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
            </div>
          )}

          {/* STEP 3: STORE LISTING */}
          {step === 3 && (
            <div className="space-y-5">
              <div className="border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
                <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  3. Store Listing
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  Artwork, screenshots, pricing, and storefront placement.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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
                  <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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
              <div className="flex flex-wrap items-center gap-4 rounded-2xl border border-black/[0.07] bg-[#F5F5F7] p-4 dark:border-white/[0.08] dark:bg-[#2C2C2E]">
                <div className="store-icon-shadow h-16 w-16 shrink-0 overflow-hidden rounded-[16px] bg-white dark:bg-[#1C1C1E]">
                  <ProductArtwork
                    product={previewProductModel}
                    aspect="square"
                    className="h-full w-full"
                  />
                </div>

                <div className="min-w-0 flex-1 space-y-2">
                  <p className="text-[13px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {form.artworkUrl ? 'App icon uploaded' : 'App Icon (.png, .webp, .jpg, .svg)'}
                  </p>
                  <label className={`${ADMIN_BTN_PRIMARY} min-h-[38px] cursor-pointer px-4`}>
                    <ImageIcon className="h-4 w-4" />
                    <span>{mediaUploading === 'icon' ? 'Uploading...' : 'Upload Icon'}</span>
                    <input
                      type="file"
                      accept={IMAGE_ICON_ACCEPT_ATTR}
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
                  <div>
                    <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                      Screenshots &amp; Visual Media
                    </label>
                    <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                      Screenshot &amp; Preview images appear in the horizontal scrolling gallery. Supports WebP, PNG &amp; JPG.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label="Gallery media category"
                      value={galleryType}
                      onChange={(e) =>
                        setGalleryType(e.target.value as 'screenshot' | 'preview' | 'promotional')
                      }
                      className={ADMIN_SELECT_CLASS}
                    >
                      <option value="screenshot">Screenshot</option>
                      <option value="preview">Preview</option>
                      <option value="promotional">Promotional</option>
                    </select>

                    <label className={`${ADMIN_BTN_PRIMARY} min-h-[38px] cursor-pointer px-4`}>
                      <Plus className="h-4 w-4" />
                      <span>
                        {mediaUploading === galleryType ? 'Uploading...' : `Upload ${galleryType}`}
                      </span>
                      <input
                        type="file"
                        accept={IMAGE_GALLERY_ACCEPT_ATTR}
                        multiple
                        disabled={Boolean(mediaUploading)}
                        onChange={(e) => handleMediaUpload(e, galleryType)}
                        className="sr-only"
                      />
                    </label>
                  </div>
                </div>

                {mediaItems.length === 0 ? (
                  <p className="rounded-2xl border border-dashed border-black/[0.12] px-4 py-6 text-center text-[12.5px] text-[#6E6E73] dark:border-white/[0.14] dark:text-[#98989D]">
                    No screenshots uploaded yet.
                  </p>
                ) : (
                  <div className="flex snap-x snap-mandatory gap-3 overflow-x-auto pb-2 no-scrollbar">
                    {mediaItems.map((item) => (
                      <div
                        key={item.id}
                        className="w-[260px] shrink-0 snap-start overflow-hidden rounded-2xl border border-black/[0.07] bg-[#F5F5F7] dark:border-white/[0.08] dark:bg-[#2C2C2E]"
                      >
                        <div className="aspect-[16/9] bg-black/[0.08] dark:bg-black/40">
                          <DriveMediaImage
                            src={item.url}
                            alt={item.fileName}
                            className="h-full w-full object-cover"
                          />
                        </div>
                        <div className="flex items-center justify-between gap-2 p-3">
                          <div className="min-w-0">
                            <p className="truncate text-[12.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {item.fileName}
                            </p>
                            <p className="font-mono-tabular text-[11px] capitalize text-[#6E6E73] dark:text-[#98989D]">
                              {item.mediaType} · {formatBytesReadable(item.fileSizeBytes)}
                            </p>
                          </div>
                          <button
                            type="button"
                            disabled={mediaUploading === item.id}
                            onClick={() => handleDeleteMedia(item)}
                            aria-label={`Remove ${item.fileName}`}
                            className={`${ADMIN_ICON_BTN} hover:bg-[#EF4444]/12 hover:text-[#DC2626] dark:hover:bg-[#EF4444]/20 dark:hover:text-[#FCA5A5]`}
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
              <div className="grid grid-cols-1 gap-4 border-t border-black/[0.06] pt-4 dark:border-white/[0.08] sm:grid-cols-2">
                <div>
                  <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                    Price (USD, 0 = Free)
                  </label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={priceText}
                    onChange={(e) => {
                      const raw = e.target.value;
                      if (!/^\d*\.?\d{0,2}$/.test(raw)) return;
                      setPriceText(raw);
                      const parsed = raw === '' || raw === '.' ? 0 : Number.parseFloat(raw);
                      const safeUsd = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
                      setForm((p) => ({ ...p, priceCents: Math.round(safeUsd * 100) }));
                    }}
                    onBlur={() => {
                      const cents = Math.max(0, toFiniteNumber(form.priceCents, 0));
                      setPriceText(cents === 0 ? '0' : (cents / 100).toFixed(2));
                    }}
                    placeholder="0.00"
                    className={`font-mono-tabular ${inputCls}`}
                  />
                </div>

                <div>
                  <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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

                {/* Display Tags Editor */}
                <div className="space-y-3 sm:col-span-2 rounded-2xl border border-black/[0.07] bg-[#F5F5F7] p-4 dark:border-white/[0.08] dark:bg-[#2C2C2E]">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <label
                      htmlFor="product-tag-input"
                      className="text-[12px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]"
                    >
                      Tags (shown on product page)
                    </label>
                    <span className="font-mono-tabular text-[11px] text-[#6E6E73] dark:text-[#98989D]">
                      {(form.tags ?? []).length} / 12
                    </span>
                  </div>

                  {(form.tags ?? []).length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {(form.tags ?? []).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex h-[32px] items-center gap-1.5 rounded-full bg-[#0071E3] pl-3.5 pr-2 text-[12px] font-semibold text-white dark:bg-[#0A84FF]"
                        >
                          <span>{tag}</span>
                          <button
                            type="button"
                            onClick={() => removeTag(tag)}
                            aria-label={`Remove tag ${tag}`}
                            className="flex h-5 w-5 items-center justify-center rounded-full bg-white/20 text-white transition-colors hover:bg-white/35"
                          >
                            <X className="h-3 w-3" strokeWidth={2.5} />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}

                  <div className="flex gap-2">
                    <input
                      id="product-tag-input"
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ',') {
                          e.preventDefault();
                          addTags(tagInput);
                        }
                      }}
                      placeholder="Add custom tag"
                      className={`${ADMIN_INPUT_CLASS} mt-0 min-w-0 flex-1 bg-white dark:bg-[#1C1C1E]`}
                    />
                    <button
                      type="button"
                      disabled={!tagInput.trim() || (form.tags ?? []).length >= 12}
                      onClick={() => addTags(tagInput)}
                      className={ADMIN_BTN_PRIMARY}
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Add</span>
                    </button>
                  </div>

                  {suggestedTags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {suggestedTags.map((preset) => {
                        const active = (form.tags ?? []).some(
                          (t) => t.toLowerCase() === preset.toLowerCase()
                        );
                        return (
                          <button
                            key={preset}
                            type="button"
                            onClick={() => togglePresetTag(preset)}
                            className={`inline-flex h-[30px] items-center rounded-full px-3 text-[11.5px] font-medium transition-colors ${
                              active
                                ? 'bg-[#0071E3]/15 text-[#0071E3] dark:bg-[#0A84FF]/25 dark:text-[#0A84FF]'
                                : 'bg-white text-[#515154] hover:text-[#1D1D1F] dark:bg-[#1C1C1E] dark:text-[#A1A1A6] dark:hover:text-[#F5F5F7]'
                            }`}
                          >
                            {preset}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap gap-2.5 sm:col-span-2">
                  <label className={`${ADMIN_TOGGLE_CARD_CLASS} flex-1`}>
                    <span className="text-[12.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Featured Listing
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(form.featured)}
                      onChange={(e) => setForm((p) => ({ ...p, featured: e.target.checked }))}
                      className="h-4 w-4 accent-[#0071E3] dark:accent-[#0A84FF]"
                    />
                  </label>
                  <label className={`${ADMIN_TOGGLE_CARD_CLASS} flex-1`}>
                    <span className="text-[12.5px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      Popular / Highlighted
                    </span>
                    <input
                      type="checkbox"
                      checked={Boolean(form.popular)}
                      onChange={(e) => setForm((p) => ({ ...p, popular: e.target.checked }))}
                      className="h-4 w-4 accent-[#0071E3] dark:accent-[#0A84FF]"
                    />
                  </label>
                </div>

                {collections.length > 0 && (
                  <div className="sm:col-span-2">
                    <p className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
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
                            className={`min-h-[34px] rounded-full px-4 text-[12px] font-semibold transition-colors ${
                              checked
                                ? 'bg-[#0071E3] text-white dark:bg-[#0A84FF]'
                                : 'bg-black/[0.05] text-[#515154] hover:bg-black/[0.09] dark:bg-white/[0.09] dark:text-[#A1A1A6] dark:hover:bg-white/[0.14]'
                            }`}
                          >
                            {col.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* SEO & Extended Product Metadata */}
                <div className="space-y-4 border-t border-black/[0.06] pt-4 sm:col-span-2 dark:border-white/[0.08]">
                  <div>
                    <h3 className="font-display text-[14px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      SEO &amp; Search Metadata
                    </h3>
                    <p className="mt-0.5 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                      Optional overrides. Leave blank to auto-generate search titles and descriptions.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <div className="sm:col-span-2">
                      <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                        Custom SEO Title (optional)
                      </label>
                      <input
                        type="text"
                        maxLength={120}
                        value={form.seoTitle ?? ''}
                        onChange={(e) => setForm((p) => ({ ...p, seoTitle: e.target.value }))}
                        placeholder="Auto-generated from product name, platform, and pricing"
                        className={inputCls}
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                        Custom SEO Meta Description (optional)
                      </label>
                      <textarea
                        rows={2}
                        maxLength={220}
                        value={form.seoDescription ?? ''}
                        onChange={(e) => setForm((p) => ({ ...p, seoDescription: e.target.value }))}
                        placeholder="Concise summary for search results (recommended 120–160 characters)"
                        className={ADMIN_TEXTAREA_CLASS}
                      />
                    </div>

                    <div>
                      <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                        Trailer Video URL (optional)
                      </label>
                      <input
                        type="url"
                        value={form.trailerUrl ?? ''}
                        onChange={(e) => setForm((p) => ({ ...p, trailerUrl: e.target.value }))}
                        placeholder="https://youtube.com/watch?v=... or MP4 URL"
                        className={inputCls}
                      />
                    </div>

                    {activeCategoryType === 'books' && (
                      <div>
                        <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                          ISBN (optional)
                        </label>
                        <input
                          type="text"
                          value={form.isbn ?? ''}
                          onChange={(e) => setForm((p) => ({ ...p, isbn: e.target.value }))}
                          placeholder="e.g. 978-3-16-148410-0"
                          className={inputCls}
                        />
                      </div>
                    )}

                    {activeCategoryType === 'assets' && (
                      <>
                        <div>
                          <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                            Engine / Tool (optional)
                          </label>
                          <input
                            type="text"
                            value={form.engineOrTool ?? ''}
                            onChange={(e) => setForm((p) => ({ ...p, engineOrTool: e.target.value }))}
                            placeholder="e.g. Unity, Unreal Engine, Blender, Figma"
                            className={inputCls}
                          />
                        </div>
                        <div>
                          <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                            Compatibility (optional)
                          </label>
                          <input
                            type="text"
                            value={form.compatibility ?? ''}
                            onChange={(e) => setForm((p) => ({ ...p, compatibility: e.target.value }))}
                            placeholder="e.g. Unity 2022+, Blender 4.0+"
                            className={inputCls}
                          />
                        </div>
                        <div className="sm:col-span-2">
                          <label className="text-[12px] font-semibold text-[#515154] dark:text-[#A1A1A6]">
                            Usage Rights (optional)
                          </label>
                          <input
                            type="text"
                            value={form.usageRights ?? ''}
                            onChange={(e) => setForm((p) => ({ ...p, usageRights: e.target.value }))}
                            placeholder="e.g. Commercial and personal projects allowed; no resale"
                            className={inputCls}
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* STEP 4: REVIEW & PUBLISH */}
          {step === 4 && (
            <div className="space-y-5">
              <div className="border-b border-black/[0.06] pb-3 dark:border-white/[0.08]">
                <h2 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  4. Review &amp; Publish
                </h2>
                <p className="mt-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  Verify release readiness, confirm distribution guidelines, and publish live.
                </p>
              </div>

              <div className="flex items-center gap-4 border-b border-black/[0.06] pb-4 dark:border-white/[0.08]">
                <div className="store-icon-shadow h-14 w-14 shrink-0 overflow-hidden rounded-[16px] bg-[#F5F5F7] dark:bg-[#2C2C2E]">
                  <ProductArtwork
                    product={previewProductModel}
                    aspect="square"
                    className="h-full w-full"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[15px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {previewProductModel.name}
                  </p>
                  <p className="truncate text-[12.5px] text-[#515154] dark:text-[#A1A1A6]">
                    {previewProductModel.developerOrAuthor} ·{' '}
                    <span className="capitalize">{previewProductModel.category}</span> ·{' '}
                    {previewProductModel.subCategory} ·{' '}
                    <span className="font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                      {formatPrice(previewProductModel.priceCents)}
                    </span>
                  </p>
                  <p className="font-mono-tabular mt-0.5 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                    v{previewProductModel.version} · Code {previewProductModel.versionCode} ·{' '}
                    {previewProductModel.downloadSize}
                  </p>
                  {activeProductId && (
                    <p className="font-mono-tabular mt-0.5 truncate text-[11.5px] text-[#0071E3] dark:text-[#0A84FF]">
                      {getProductPath({
                        id: activeProductId,
                        category: activeCategoryType,
                        slug: form.slug || '',
                        name: form.name || '',
                        productCode: form.productCode,
                      })}
                    </p>
                  )}
                  {(form.tags ?? []).length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {(form.tags ?? []).map((tag) => (
                        <span
                          key={tag}
                          className="inline-flex h-[24px] items-center rounded-full bg-black/[0.06] px-2.5 text-[11px] font-medium text-[#3A3A3C] dark:bg-white/[0.1] dark:text-[#E5E5EA]"
                        >
                          {tag}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Readiness Checks */}
              <div className="space-y-2.5">
                <p className="text-[12.5px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Release Checklist
                </p>
                <div className="flex items-center gap-2.5 text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      publishChecklist.ready
                        ? 'text-[#0B8F5F] dark:text-[#30D158]'
                        : 'text-[#8E8E93]'
                    }`}
                  />
                  <span>
                    {publishChecklist.ready
                      ? 'Basic info, description, and developer verified'
                      : publishChecklist.errors[0]}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      hasBinary ? 'text-[#0B8F5F] dark:text-[#30D158]' : 'text-[#8E8E93]'
                    }`}
                  />
                  <span>
                    {hasBinary
                      ? `Build file ready (${form.fileName})`
                      : 'Build file upload required in Step 2'}
                  </span>
                </div>
                <div className="flex items-center gap-2.5 text-[12.5px] text-[#1D1D1F] dark:text-[#F5F5F7]">
                  <CheckCircle2
                    className={`h-4 w-4 shrink-0 ${
                      guidelinesConfirmed
                        ? 'text-[#0B8F5F] dark:text-[#30D158]'
                        : 'text-[#8E8E93]'
                    }`}
                  />
                  <span>
                    {guidelinesConfirmed
                      ? 'Privacy and content guidelines confirmed'
                      : 'Privacy and content guidelines confirmation required'}
                  </span>
                </div>
              </div>

              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-black/[0.07] bg-[#F5F5F7] p-4 transition-colors hover:border-[#0071E3]/40 dark:border-white/[0.08] dark:bg-[#2C2C2E] dark:hover:border-[#0A84FF]/40">
                <input
                  type="checkbox"
                  checked={guidelinesConfirmed}
                  onChange={(e) => setGuidelinesConfirmed(e.target.checked)}
                  className="mt-0.5 h-4 w-4 shrink-0 accent-[#0071E3] dark:accent-[#0A84FF]"
                />
                <div className="min-w-0">
                  <span className="flex items-center gap-1.5 text-[13px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#0071E3] dark:text-[#0A84FF]" />
                    <span>Confirm Privacy &amp; Content Guidelines</span>
                  </span>
                  <span className="mt-0.5 block text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                    I confirm this product complies with HEAVEN privacy, malware-free distribution, and content guidelines.
                  </span>
                </div>
              </label>

              <div className="flex flex-wrap gap-2 pt-2">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveStatus('draft', true)}
                  className={ADMIN_BTN_SECONDARY}
                >
                  Save as Draft
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => handleSaveStatus('review', true)}
                  className={ADMIN_BTN_SUBTLE}
                >
                  Save for Review
                </button>
                {activeProductId && form.status === 'published' && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => handleQuickStatus('unpublished')}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    Unpublish
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving || !canPublish}
                  onClick={() => handleSaveStatus('published', true)}
                  className={ADMIN_BTN_PRIMARY}
                >
                  <Check className="h-4 w-4" />
                  <span>{saving ? 'Publishing...' : 'Publish'}</span>
                </button>
              </div>
            </div>
          )}
        </motion.div>
      </AdminSurface>

      {/* Bottom Capsule Stepper Footer */}
      <div className="store-glass store-card-shadow sticky bottom-3 z-20 flex items-center justify-between gap-2 rounded-full border border-black/[0.06] px-3 py-2 dark:border-white/[0.1]">
        <button
          type="button"
          disabled={step <= 1}
          onClick={() => setStep((s) => Math.max(1, s - 1))}
          className={ADMIN_BTN_SECONDARY}
        >
          Previous
        </button>

        <button
          type="button"
          disabled={saving}
          onClick={() => handleSaveStatus((form.status as PublishStatus) || 'draft', false)}
          className={ADMIN_BTN_SUBTLE}
        >
          {saving ? 'Saving...' : 'Save Progress'}
        </button>

        {step < 4 ? (
          <button
            type="button"
            onClick={() => setStep((s) => Math.min(4, s + 1))}
            className={ADMIN_BTN_PRIMARY}
          >
            Next Step
          </button>
        ) : (
          <button
            type="button"
            disabled={saving || !canPublish}
            onClick={() => handleSaveStatus('published', true)}
            className={ADMIN_BTN_PRIMARY}
          >
            Publish
          </button>
        )}
      </div>
    </div>
  );
};
