import React, { useMemo, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Edit3,
  Layers,
  Plus,
  ShieldAlert,
  Trash2,
  Upload,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { Product, ProductCategory, PublishStatus } from '../types/store';
import { formatPrice, validatePublishReadiness } from '../utils/catalog';
import { ModalDialog } from '../components/StorePrimitives';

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
  formats: ['ZIP'],
  platforms: ['Web', 'macOS'],
  version: '1.0.0',
  downloadSize: '12 MB',
  fileName: 'package-1.0.0.zip',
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
    goBack,
    navigate,
    products,
    users,
    downloads,
    purchases,
    collections,
    categoryConfig,
    updateCategoryConfig,
    adminLogs,
    upsertProduct,
    deleteProduct,
    setProductStatus,
    bumpProductVersion,
    showToast,
  } = useStore();

  const [tab, setTab] = useState<'products' | 'collections' | 'logs'>('products');
  const [newCategoryInputs, setNewCategoryInputs] = useState<Record<ProductCategory, string>>({
    apps: '',
    games: '',
    books: '',
    assets: '',
  });
  const [editingId, setEditingId] = useState<string | 'new' | null>(null);
  const [form, setForm] = useState<Partial<Product>>(EMPTY_FORM);
  const [formErrors, setFormErrors] = useState<string[]>([]);
  const [versionModalId, setVersionModalId] = useState<string | null>(null);
  const [nextVersion, setNextVersion] = useState('');
  const [nextNotes, setNextNotes] = useState('');
  const [nextSize, setNextSize] = useState('');
  const [nextFile, setNextFile] = useState('');
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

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

  // Role-based access gate
  if (!currentUser || currentUser.role !== 'admin') {
    return (
      <div className="min-h-screen bg-white px-4 py-8 dark:bg-[#090909] sm:px-6">
        <div className="mx-auto max-w-lg">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] dark:border-[#252525] dark:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>

          <div className="mt-8 rounded-3xl border border-[#E5E5E5] bg-[#FAFAFA] p-8 text-center dark:border-[#252525] dark:bg-[#121212]">
            <ShieldAlert className="mx-auto h-8 w-8 text-[#090909] dark:text-white" />
            <h1 className="mt-3 text-[22px] font-semibold tracking-[-0.02em] text-[#090909] dark:text-white">
              Administrator Access Required
            </h1>
            <p className="mt-2 text-sm text-[#888888]">
              Publishing controls and catalog management are restricted to authorized HEAVEN
              administrators.
            </p>
            <p className="mt-3 font-mono-tabular text-xs text-[#888888]">
              Admin credential: admin@heaven.cloud / HeavenAdmin2026
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => navigate('/auth/login')}
                className="min-h-[44px] rounded-full bg-[#090909] px-6 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
              >
                Sign In as Admin
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="min-h-[44px] rounded-full border border-[#E5E5E5] px-6 py-2.5 text-xs font-semibold dark:border-[#252525]"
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
    setEditingId('new');
  };

  const startEdit = (product: Product) => {
    setForm({ ...product });
    setFormErrors([]);
    setEditingId(product.id);
  };

  const handleFileUpload = (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'artwork' | 'package'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      showToast('File size exceeds 4 MB frontend storage limit.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      const result = typeof reader.result === 'string' ? reader.result : '';
      if (target === 'artwork') {
        setForm((prev) => ({
          ...prev,
          artworkUrl: result,
          artworkVariant: 'image',
        }));
      } else {
        const sizeLabel =
          file.size > 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(1)} MB`
            : `${Math.max(1, Math.round(file.size / 1024))} KB`;
        setForm((prev) => ({
          ...prev,
          fileName: file.name,
          downloadSize: sizeLabel,
          fileDataUrl: result,
        }));
      }
    };
    reader.readAsDataURL(file);
  };

  const saveProductForm = (desiredStatus: PublishStatus) => {
    const candidate: Partial<Product> = {
      ...form,
      status: desiredStatus,
    };

    if (desiredStatus === 'published') {
      const check = validatePublishReadiness(candidate);
      if (!check.ready) {
        setFormErrors(check.errors);
        return;
      }
    } else if (!candidate.name?.trim()) {
      setFormErrors(['Product name is required even for drafts.']);
      return;
    }

    const now = new Date().toISOString();
    const id =
      editingId === 'new'
        ? `${candidate.category}-${Date.now()}`
        : (editingId as string);
    const slug = (candidate.name || 'product')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');

    const complete: Product = {
      id,
      slug,
      name: candidate.name!.trim(),
      category: (candidate.category ?? 'apps') as ProductCategory,
      subCategory: candidate.subCategory?.trim() || 'General',
      developerOrAuthor: candidate.developerOrAuthor?.trim() || 'HEAVEN Studio',
      publisherInfo: candidate.publisherInfo?.trim() || 'HEAVEN Cloud Labs',
      shortDescription: candidate.shortDescription?.trim() || '',
      about: candidate.about?.trim() || candidate.shortDescription?.trim() || '',
      whatsNew: candidate.whatsNew?.trim() || 'Release update.',
      features:
        candidate.features && candidate.features.length > 0
          ? candidate.features
          : ['Verified HEAVEN release'],
      requirements:
        candidate.requirements && candidate.requirements.length > 0
          ? candidate.requirements
          : ['Compatible platform'],
      formats:
        candidate.formats && candidate.formats.length > 0 ? candidate.formats : ['ZIP'],
      platforms:
        candidate.platforms && candidate.platforms.length > 0 ? candidate.platforms : ['Web'],
      version: candidate.version?.trim() || '1.0.0',
      versionHistory:
        candidate.versionHistory && candidate.versionHistory.length > 0
          ? candidate.versionHistory
          : [
              {
                version: candidate.version?.trim() || '1.0.0',
                releaseDate: now.slice(0, 10),
                releaseNotes: candidate.whatsNew?.trim() || 'Initial release.',
                fileSize: candidate.downloadSize?.trim() || '12 MB',
                fileName: candidate.fileName?.trim() || `${slug}.zip`,
              },
            ],
      downloadSize: candidate.downloadSize?.trim() || '12 MB',
      fileName: candidate.fileName?.trim() || `${slug}.zip`,
      fileDataUrl: candidate.fileDataUrl,
      priceCents: Number(candidate.priceCents ?? 0),
      artworkUrl: candidate.artworkUrl ?? '',
      artworkVariant: candidate.artworkUrl ? 'image' : candidate.artworkVariant ?? 'monolith',
      screenshots: candidate.screenshots ?? [],
      keywords:
        candidate.keywords && candidate.keywords.length > 0
          ? candidate.keywords
          : [slug, candidate.category ?? 'apps'],
      featured: Boolean(candidate.featured),
      popular: Boolean(candidate.popular),
      collectionIds: candidate.collectionIds ?? [],
      status: desiredStatus,
      createdAt: candidate.createdAt ?? now,
      updatedAt: now,
    };

    upsertProduct(complete);
    setEditingId(null);
    setFormErrors([]);
    showToast(
      desiredStatus === 'published'
        ? `${complete.name} published to Cloud Store.`
        : `${complete.name} saved as ${desiredStatus}.`
    );
  };

  const handlePublishStatusQuick = (product: Product, next: PublishStatus) => {
    if (next === 'published') {
      const check = validatePublishReadiness(product);
      if (!check.ready) {
        showToast(check.errors[0]);
        return;
      }
    }
    setProductStatus(product.id, next);
    showToast(`${product.name} status updated to ${next}.`);
  };

  const handleVersionBump = (e: React.FormEvent) => {
    e.preventDefault();
    if (!versionModalId || !nextVersion.trim()) return;
    bumpProductVersion(
      versionModalId,
      nextVersion.trim(),
      nextNotes.trim() || 'Maintenance update.',
      nextSize.trim() || '14 MB',
      nextFile.trim() || `update-${nextVersion.trim()}.zip`
    );
    setVersionModalId(null);
    showToast(`Published version ${nextVersion.trim()}.`);
  };

  return (
    <div className="min-h-screen bg-white pb-16 dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={goBack}
              aria-label="Back"
              className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
            >
              <ArrowLeft className="h-4 w-4" />
            </button>
            <div>
              <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                Publishing Dashboard
              </h1>
              <p className="text-[11px] text-[#888888]">{currentUser.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={startCreate}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#090909] px-4 py-2 text-[12px] font-medium text-white hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Product</span>
          </button>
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
            <div
              key={m.label}
              className="rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] p-4 dark:border-[#252525] dark:bg-[#121212]"
            >
              <p className="text-[11px] text-[#888888]">{m.label}</p>
              <p className="font-mono-tabular mt-1 text-[22px] font-semibold text-[#090909] dark:text-white">
                {m.value}
              </p>
            </div>
          ))}
        </section>

        {/* Tabs */}
        <div
          role="tablist"
          className="mt-6 flex gap-2 border-b border-[#E5E5E5] pb-4 dark:border-[#252525]"
        >
          {(
            [
              { id: 'products', label: 'Products' },
              { id: 'collections', label: 'Collections' },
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

        {/* Product Editor Drawer/Form */}
        {editingId && (
          <section className="mt-6 rounded-3xl border border-[#090909] bg-[#FAFAFA] p-6 dark:border-white dark:bg-[#121212]">
            <div className="flex items-center justify-between border-b border-[#E5E5E5] pb-4 dark:border-[#252525]">
              <h2 className="text-[18px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
                {editingId === 'new' ? 'Create New Product' : `Edit ${form.name}`}
              </h2>
              <button
                type="button"
                onClick={() => setEditingId(null)}
                className="text-xs font-semibold text-[#888888] hover:text-[#090909] dark:hover:text-white"
              >
                Cancel
              </button>
            </div>

            {formErrors.length > 0 && (
              <div
                role="alert"
                className="mt-4 rounded-2xl border border-[#090909] p-4 text-xs dark:border-white"
              >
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
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-category" className="block text-xs font-semibold">
                  Category
                </label>
                <select
                  id="adm-category"
                  value={form.category ?? 'apps'}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, category: e.target.value as ProductCategory }))
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
                >
                  <option value="apps">Apps</option>
                  <option value="games">Games</option>
                  <option value="books">Books</option>
                  <option value="assets">Assets</option>
                </select>
              </div>

              <div>
                <label htmlFor="adm-subcat" className="block text-xs font-semibold">
                  Subcategory / Genre / Type
                </label>
                <input
                  id="adm-subcat"
                  type="text"
                  value={form.subCategory ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, subCategory: e.target.value }))}
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
                />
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
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-ver" className="block text-xs font-semibold">
                  Version
                </label>
                <input
                  id="adm-ver"
                  type="text"
                  value={form.version ?? ''}
                  onChange={(e) => setForm((f) => ({ ...f, version: e.target.value }))}
                  className="font-mono-tabular mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-price" className="block text-xs font-semibold">
                  Price (USD cents, 0 = Free)
                </label>
                <input
                  id="adm-price"
                  type="number"
                  min={0}
                  value={form.priceCents ?? 0}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, priceCents: Math.max(0, Number(e.target.value)) }))
                  }
                  className="font-mono-tabular mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-formats" className="block text-xs font-semibold">
                  Formats (comma separated)
                </label>
                <input
                  id="adm-formats"
                  type="text"
                  value={(form.formats ?? []).join(', ')}
                  onChange={(e) =>
                    setForm((f) => ({
                      ...f,
                      formats: e.target.value
                        .split(',')
                        .map((s) => s.trim())
                        .filter(Boolean),
                    }))
                  }
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label htmlFor="adm-size" className="block text-xs font-semibold">
                  File Name & Size
                </label>
                <div className="mt-1 flex gap-2">
                  <input
                    id="adm-size"
                    type="text"
                    value={form.fileName ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, fileName: e.target.value }))}
                    placeholder="package.zip"
                    className="h-11 flex-1 rounded-xl border border-[#E5E5E5] bg-white px-3 text-sm dark:border-[#252525] dark:bg-[#191919]"
                  />
                  <input
                    aria-label="Download size"
                    type="text"
                    value={form.downloadSize ?? ''}
                    onChange={(e) => setForm((f) => ({ ...f, downloadSize: e.target.value }))}
                    placeholder="24 MB"
                    className="h-11 w-28 rounded-xl border border-[#E5E5E5] bg-white px-3 text-sm dark:border-[#252525] dark:bg-[#191919]"
                  />
                </div>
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
                  className="mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-white px-3.5 text-sm dark:border-[#252525] dark:bg-[#191919]"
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
                  className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-white p-3 text-sm dark:border-[#252525] dark:bg-[#191919]"
                />
              </div>

              {/* File uploads */}
              <div>
                <label className="block text-xs font-semibold">Upload Artwork Image</label>
                <label className="mt-1 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#888888] px-3.5 text-xs font-medium">
                  <Upload className="h-4 w-4" />
                  <span>{form.artworkUrl ? 'Artwork Attached (Replace)' : 'Choose Image'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="sr-only"
                    onChange={(e) => handleFileUpload(e, 'artwork')}
                  />
                </label>
              </div>

              <div>
                <label className="block text-xs font-semibold">Upload Downloadable Package</label>
                <label className="mt-1 flex min-h-[44px] cursor-pointer items-center gap-2 rounded-xl border border-dashed border-[#888888] px-3.5 text-xs font-medium">
                  <Upload className="h-4 w-4" />
                  <span>{form.fileDataUrl ? `Attached: ${form.fileName}` : 'Choose File'}</span>
                  <input
                    type="file"
                    className="sr-only"
                    onChange={(e) => handleFileUpload(e, 'package')}
                  />
                </label>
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
              <button
                type="button"
                onClick={() => saveProductForm('draft')}
                className="min-h-[42px] rounded-full border border-[#E5E5E5] px-5 py-2 text-xs font-semibold dark:border-[#252525]"
              >
                Save Draft
              </button>
              <button
                type="button"
                onClick={() => saveProductForm('review')}
                className="min-h-[42px] rounded-full border border-[#E5E5E5] px-5 py-2 text-xs font-semibold dark:border-[#252525]"
              >
                Submit for Review
              </button>
              <button
                type="button"
                onClick={() => saveProductForm('published')}
                className="min-h-[42px] rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
              >
                Publish Product
              </button>
            </div>
          </section>
        )}

        {/* Tab Content */}
        {tab === 'products' && (
          <section className="mt-6 divide-y divide-[#E5E5E5] rounded-3xl border border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
            {products.map((product) => (
              <div
                key={product.id}
                className="flex flex-col justify-between gap-4 p-4 sm:flex-row sm:items-center sm:px-6"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <h3 className="truncate text-[14px] font-semibold text-[#090909] dark:text-white">
                      {product.name}
                    </h3>
                    <span className="text-[12px] capitalize text-[#888888]">
                      · {product.status}
                    </span>
                  </div>
                  <p className="font-mono-tabular mt-0.5 text-[12px] text-[#888888]">
                    {product.category} · v{product.version} · {product.downloadSize} ·{' '}
                    {formatPrice(product.priceCents)}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => startEdit(product)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] px-3.5 text-xs font-semibold dark:border-[#252525]"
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
                      setNextSize(product.downloadSize);
                      setNextFile(product.fileName);
                    }}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] px-3.5 text-xs font-semibold dark:border-[#252525]"
                  >
                    <Layers className="h-3.5 w-3.5" />
                    <span>New Version</span>
                  </button>

                  {product.status !== 'published' ? (
                    <button
                      type="button"
                      onClick={() => handlePublishStatusQuick(product, 'published')}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#090909] px-3.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Publish</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handlePublishStatusQuick(product, 'unpublished')}
                      className="min-h-[36px] rounded-full border border-[#E5E5E5] px-3.5 text-xs font-semibold dark:border-[#252525]"
                    >
                      Unpublish
                    </button>
                  )}

                  {deleteConfirmId === product.id ? (
                    <button
                      type="button"
                      onClick={() => {
                        deleteProduct(product.id);
                        setDeleteConfirmId(null);
                        showToast(`Deleted ${product.name}.`);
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
                      className="flex h-9 w-9 items-center justify-center rounded-full border border-[#E5E5E5] text-[#888888] hover:text-[#090909] dark:border-[#252525] dark:hover:text-white"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </section>
        )}

        {tab === 'collections' && (
          <div className="mt-6 space-y-6">
            <section className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {collections.map((col) => (
                <div
                  key={col.id}
                  className="rounded-3xl border border-[#E5E5E5] p-5 dark:border-[#252525]"
                >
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

            <section className="rounded-3xl border border-[#E5E5E5] p-5 dark:border-[#252525]">
              <h3 className="text-[16px] font-semibold tracking-[-0.01em] text-[#090909] dark:text-white">
                Category Filter Configuration
              </h3>
              <p className="mt-1 text-xs text-[#888888]">
                Manage filter chips displayed on Apps, Games, Books, and Assets pages.
              </p>
              <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2">
                {(['apps', 'games', 'books', 'assets'] as const).map((cat) => (
                  <div
                    key={cat}
                    className="rounded-2xl border border-[#E5E5E5] p-4 dark:border-[#252525]"
                  >
                    <p className="text-[13px] font-semibold capitalize text-[#090909] dark:text-white">
                      {cat}
                    </p>
                    <p className="mt-1 text-[12px] text-[#888888]">
                      {(categoryConfig[cat] ?? []).join(' · ')}
                    </p>
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        const val = newCategoryInputs[cat].trim();
                        if (!val) return;
                        const current = categoryConfig[cat] ?? [];
                        if (!current.some((c) => c.toLowerCase() === val.toLowerCase())) {
                          updateCategoryConfig(cat, [...current, val]);
                          showToast(`Added "${val}" to ${cat} filters.`);
                        }
                        setNewCategoryInputs((prev) => ({ ...prev, [cat]: '' }));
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
                        className="h-9 flex-1 rounded-full border border-[#E5E5E5] bg-white px-3 text-xs dark:border-[#252525] dark:bg-[#191919]"
                      />
                      <button
                        type="submit"
                        className="h-9 rounded-full bg-[#090909] px-3.5 text-xs font-medium text-white dark:bg-white dark:text-[#090909]"
                      >
                        Add
                      </button>
                    </form>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {tab === 'logs' && (
          <section className="mt-6 divide-y divide-[#E5E5E5] rounded-3xl border border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
            {adminLogs.length === 0 ? (
              <p className="p-8 text-center text-xs text-[#888888]">
                No administrative actions recorded in this session yet.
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

      {/* Version Update Modal */}
      {versionModalId && (
        <ModalDialog title="Release New Version" onClose={() => setVersionModalId(null)}>
          <form onSubmit={handleVersionBump} className="space-y-4">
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
                className="font-mono-tabular mt-1 h-11 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[14px] dark:border-[#252525] dark:bg-[#191919]"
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
                className="mt-1 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] p-3 text-[14px] dark:border-[#252525] dark:bg-[#191919]"
              />
            </div>
            <div className="flex gap-2">
              <input
                aria-label="Package size"
                type="text"
                value={nextSize}
                onChange={(e) => setNextSize(e.target.value)}
                className="h-11 w-28 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[14px] dark:border-[#252525] dark:bg-[#191919]"
              />
              <input
                aria-label="Package filename"
                type="text"
                value={nextFile}
                onChange={(e) => setNextFile(e.target.value)}
                className="h-11 flex-1 rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3 text-[14px] dark:border-[#252525] dark:bg-[#191919]"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setVersionModalId(null)}
                className="min-h-[40px] rounded-full border border-[#E5E5E5] px-4 text-[12px] font-medium dark:border-[#252525]"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="min-h-[40px] rounded-full bg-[#090909] px-5 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
              >
                Publish Update
              </button>
            </div>
          </form>
        </ModalDialog>
      )}
    </div>
  );
};
