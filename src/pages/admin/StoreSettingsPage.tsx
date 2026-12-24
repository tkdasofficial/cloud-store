import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  Cloud,
  Database,
  Mail,
  Plus,
  RefreshCw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type {
  FaqCategory,
  FaqItem,
  LegalDocument,
  LegalSection,
  StoreSystemConfig,
  SupportRequestItem,
  SupportRequestStatus,
  SystemHealthStatus,
} from '../../types/store';
import { EmailTemplatesPreview } from '../../components/EmailTemplatesPreview';
import { normalizeLegalDocument } from '../../utils/legalDocs';
import {
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SECONDARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_ICON_BTN,
  AdminErrorBanner,
  AdminLoadingState,
  AdminPageHeader,
  AdminSegmentedTabs,
  AdminStatusBadge,
  AdminSurface,
  formatShortDateTime,
} from './AdminShared';

const FAQ_CATEGORIES: FaqCategory[] = [
  'Account & Login',
  'Email OTP & Verification',
  'Downloads',
  'App Installation',
  'Updates',
  'Store Policies',
  'Privacy & Security',
  'Product Support',
  'Technical Issues',
  'General Questions',
];

const SUPPORT_STATUS_OPTIONS: Array<{ value: SupportRequestStatus; label: string }> = [
  { value: 'open', label: 'Open' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

const DEFAULT_STORE_CONFIG: StoreSystemConfig = {
  storeName: 'HEAVEN Cloud Store',
  storeTagline: 'Discover and download apps, games, books, and digital assets on HEAVEN Cloud Store.',
  logoUrl: '',
  supportEmail: '',
  supportAvailability: '',
  supportInstructions: '',
  supportFormEnabled: true,
  minimumAgeYears: 13,
  allowGuestDownloads: true,
  maintenanceMode: false,
  defaultLicenseType: 'HEAVEN Standard Digital License',
  featuredLimit: 8,
  showFeaturedCollections: true,
  requireSignedInPaidDownloads: true,
};

function createEmptyLegalDoc(key: 'legal_terms' | 'legal_privacy'): LegalDocument {
  return {
    key,
    title: key === 'legal_terms' ? 'Terms of Service' : 'Privacy Policy',
    subtitle: '',
    version: '1.0',
    lastUpdated: new Date().toISOString().slice(0, 10),
    status: 'published',
    sections: [{ id: 'overview', title: 'Overview', body: '' }],
  };
}

const PILL_INPUT_CLASS =
  'mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-[13px] text-[#090909] transition-colors focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#262626] dark:bg-[#0D0D0D] dark:text-white dark:focus:border-white dark:focus:bg-[#141414]';

const TEXTAREA_CLASS =
  'mt-1.5 w-full rounded-[18px] border border-[#E5E5E5] bg-[#FAFAFA] px-4 py-3 text-[13px] leading-relaxed text-[#090909] transition-colors focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#262626] dark:bg-[#0D0D0D] dark:text-white dark:focus:border-white dark:focus:bg-[#141414]';

const PILL_TOGGLE_CLASS =
  'flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-4 transition-colors hover:border-[#090909]/30 dark:border-[#262626] dark:bg-[#0D0D0D] dark:hover:border-white/30';

type SettingsTab = 'general' | 'legal' | 'faq' | 'support' | 'health' | 'emails';

export const StoreSettingsPage: React.FC = () => {
  const { currentUser, refreshAdminLogs, reloadPublicConfig, showToast } = useStore();

  const [tab, setTab] = useState<SettingsTab>('general');
  const [config, setConfig] = useState<StoreSystemConfig>(DEFAULT_STORE_CONFIG);
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Legal docs state
  const [legalDocs, setLegalDocs] = useState<{
    legal_terms: LegalDocument;
    legal_privacy: LegalDocument;
  }>({
    legal_terms: createEmptyLegalDoc('legal_terms'),
    legal_privacy: createEmptyLegalDoc('legal_privacy'),
  });
  const [activeLegalKey, setActiveLegalKey] = useState<'legal_terms' | 'legal_privacy'>(
    'legal_terms'
  );
  const [legalLoading, setLegalLoading] = useState(false);
  const [legalSaving, setLegalSaving] = useState(false);
  const [legalLoaded, setLegalLoaded] = useState(false);

  // FAQ state
  const [faqItems, setFaqItems] = useState<FaqItem[]>([]);
  const [faqLoading, setFaqLoading] = useState(false);
  const [faqLoaded, setFaqLoaded] = useState(false);
  const [faqSaving, setFaqSaving] = useState(false);
  const [faqCategoryFilter, setFaqCategoryFilter] = useState<string>('all');
  const [editingFaq, setEditingFaq] = useState<{
    id?: string;
    category: FaqCategory;
    question: string;
    answer: string;
    isPublished: boolean;
    sortOrder: number;
  } | null>(null);

  // Support requests state
  const [supportRequests, setSupportRequests] = useState<SupportRequestItem[]>([]);
  const [supportLoading, setSupportLoading] = useState(false);
  const [supportLoaded, setSupportLoaded] = useState(false);
  const [supportStatusFilter, setSupportStatusFilter] = useState<'all' | SupportRequestStatus>(
    'all'
  );
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [resolutionStatus, setResolutionStatus] = useState<SupportRequestStatus>('open');
  const [resolutionNote, setResolutionNote] = useState('');
  const [supportSaving, setSupportSaving] = useState(false);

  const loadSettingsAndHealth = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.getSystemHealth();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Unable to inspect Store Settings.');
      return;
    }
    if (res.data.storeSettings) {
      setConfig({ ...DEFAULT_STORE_CONFIG, ...res.data.storeSettings });
    }
    setHealth(res.data.health);
  }, []);

  const loadLegalDocuments = useCallback(async () => {
    setLegalLoading(true);
    setError(null);
    const res = await adminApi.getLegalDocuments();
    setLegalLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Unable to load legal documents.');
      return;
    }
    const normalizedTerms = normalizeLegalDocument('legal_terms', res.data.documents.legal_terms);
    const normalizedPrivacy = normalizeLegalDocument(
      'legal_privacy',
      res.data.documents.legal_privacy
    );
    setLegalDocs({
      legal_terms: normalizedTerms ?? createEmptyLegalDoc('legal_terms'),
      legal_privacy: normalizedPrivacy ?? createEmptyLegalDoc('legal_privacy'),
    });
    setLegalLoaded(true);
  }, []);

  const loadFaqItems = useCallback(async () => {
    setFaqLoading(true);
    setError(null);
    const res = await adminApi.listFaqItems();
    setFaqLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Unable to load FAQ items.');
      return;
    }
    setFaqItems(res.data.items);
    setFaqLoaded(true);
  }, []);

  const loadSupportRequests = useCallback(
    async (statusFilter?: 'all' | SupportRequestStatus) => {
      setSupportLoading(true);
      setError(null);
      const effective = statusFilter ?? supportStatusFilter;
      const res = await adminApi.listSupportRequests(effective === 'all' ? undefined : effective);
      setSupportLoading(false);
      if (!res.ok || !res.data) {
        setError(res.error || 'Unable to load support requests.');
        return;
      }
      setSupportRequests(res.data.requests);
      setSupportLoaded(true);
    },
    [supportStatusFilter]
  );

  useEffect(() => {
    loadSettingsAndHealth();
  }, [loadSettingsAndHealth]);

  useEffect(() => {
    if (tab === 'legal' && !legalLoaded) loadLegalDocuments();
    if (tab === 'faq' && !faqLoaded) loadFaqItems();
    if (tab === 'support' && !supportLoaded) loadSupportRequests();
  }, [
    tab,
    legalLoaded,
    faqLoaded,
    supportLoaded,
    loadLegalDocuments,
    loadFaqItems,
    loadSupportRequests,
  ]);

  const handleRefreshActive = () => {
    if (tab === 'legal') return loadLegalDocuments();
    if (tab === 'faq') return loadFaqItems();
    if (tab === 'support') return loadSupportRequests();
    return loadSettingsAndHealth();
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await adminApi.saveStoreSettings(config);
    setSaving(false);
    if (!res.ok || !res.data) {
      showToast(res.error || 'Could not save store settings.');
      return;
    }
    setConfig({ ...DEFAULT_STORE_CONFIG, ...res.data.storeSettings });
    await reloadPublicConfig();
    showToast('Store settings saved.');
    await refreshAdminLogs();
  };

  // Legal doc helpers
  const activeLegalDoc = legalDocs[activeLegalKey];

  const updateActiveLegalDoc = (patch: Partial<LegalDocument>) => {
    setLegalDocs((prev) => ({
      ...prev,
      [activeLegalKey]: { ...prev[activeLegalKey], ...patch },
    }));
  };

  const updateLegalSection = (index: number, patch: Partial<LegalSection>) => {
    const sections = activeLegalDoc.sections.map((s, idx) =>
      idx === index ? { ...s, ...patch } : s
    );
    updateActiveLegalDoc({ sections });
  };

  const addLegalSection = () => {
    const nextIndex = activeLegalDoc.sections.length + 1;
    updateActiveLegalDoc({
      sections: [
        ...activeLegalDoc.sections,
        { id: `section-${nextIndex}`, title: '', body: '' },
      ],
    });
  };

  const removeLegalSection = (index: number) => {
    if (activeLegalDoc.sections.length <= 1) {
      showToast('A legal document must keep at least one section.');
      return;
    }
    updateActiveLegalDoc({
      sections: activeLegalDoc.sections.filter((_, idx) => idx !== index),
    });
  };

  const moveLegalSection = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activeLegalDoc.sections.length) return;
    const next = [...activeLegalDoc.sections];
    const [moved] = next.splice(index, 1);
    next.splice(target, 0, moved);
    updateActiveLegalDoc({ sections: next });
  };

  const handleSaveLegalDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    setLegalSaving(true);
    const res = await adminApi.saveLegalDocument(activeLegalKey, activeLegalDoc);
    setLegalSaving(false);
    if (!res.ok || !res.data) {
      showToast(res.error || 'Could not save legal document.');
      return;
    }
    setLegalDocs((prev) => ({ ...prev, [activeLegalKey]: res.data!.document }));
    await reloadPublicConfig();
    showToast(
      `${activeLegalKey === 'legal_terms' ? 'Terms of Service' : 'Privacy Policy'} saved.`
    );
    await refreshAdminLogs();
  };

  // FAQ helpers
  const allFaqCategories = useMemo(() => {
    const merged = new Set<string>(FAQ_CATEGORIES);
    for (const item of faqItems) {
      if (item.category) merged.add(item.category);
    }
    return Array.from(merged);
  }, [faqItems]);

  const visibleFaqItems = useMemo(() => {
    if (faqCategoryFilter === 'all') return faqItems;
    return faqItems.filter((item) => item.category === faqCategoryFilter);
  }, [faqItems, faqCategoryFilter]);

  const startNewFaq = () => {
    setEditingFaq({
      category:
        faqCategoryFilter !== 'all' ? (faqCategoryFilter as FaqCategory) : 'General Questions',
      question: '',
      answer: '',
      isPublished: true,
      sortOrder: (faqItems.length + 1) * 10,
    });
  };

  const handleSaveFaq = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingFaq) return;
    setFaqSaving(true);
    const res = await adminApi.saveFaqItem(editingFaq);
    setFaqSaving(false);
    if (!res.ok || !res.data) {
      showToast(res.error || 'Could not save FAQ item.');
      return;
    }
    const saved = res.data.item;
    setFaqItems((prev) => {
      const exists = prev.some((x) => x.id === saved.id);
      const next = exists ? prev.map((x) => (x.id === saved.id ? saved : x)) : [...prev, saved];
      return [...next].sort((a, b) => a.sortOrder - b.sortOrder);
    });
    setEditingFaq(null);
    await reloadPublicConfig();
    showToast('FAQ item saved.');
    await refreshAdminLogs();
  };

  const handleDeleteFaq = async (id: string) => {
    const res = await adminApi.deleteFaqItem(id);
    if (!res.ok) {
      showToast(res.error || 'Could not delete FAQ item.');
      return;
    }
    setFaqItems((prev) => prev.filter((item) => item.id !== id));
    if (editingFaq?.id === id) setEditingFaq(null);
    await reloadPublicConfig();
    showToast('FAQ item deleted.');
    await refreshAdminLogs();
  };

  const handleToggleFaqPublish = async (item: FaqItem) => {
    const res = await adminApi.saveFaqItem({ ...item, isPublished: !item.isPublished });
    if (!res.ok || !res.data) {
      showToast(res.error || 'Could not update FAQ visibility.');
      return;
    }
    setFaqItems((prev) => prev.map((x) => (x.id === item.id ? res.data!.item : x)));
    await reloadPublicConfig();
    showToast(res.data.item.isPublished ? 'FAQ published.' : 'FAQ moved to draft.');
  };

  const handleMoveFaq = async (id: string, direction: -1 | 1) => {
    const index = faqItems.findIndex((x) => x.id === id);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= faqItems.length) return;
    const reordered = [...faqItems];
    const [moved] = reordered.splice(index, 1);
    reordered.splice(target, 0, moved);
    const normalized = reordered.map((item, idx) => ({ ...item, sortOrder: (idx + 1) * 10 }));
    setFaqItems(normalized);
    const res = await adminApi.reorderFaqItems(normalized.map((item) => item.id));
    if (!res.ok) {
      showToast(res.error || 'Failed to reorder FAQ items.');
      await loadFaqItems();
      return;
    }
    await reloadPublicConfig();
  };

  // Support requests helpers
  const selectedRequest = useMemo(
    () => supportRequests.find((r) => r.id === selectedRequestId) ?? null,
    [supportRequests, selectedRequestId]
  );

  const selectSupportRequest = (req: SupportRequestItem) => {
    setSelectedRequestId(req.id);
    setResolutionStatus(req.status);
    setResolutionNote(req.admin_note ?? req.resolution_note ?? '');
  };

  const handleUpdateSupportRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedRequest) return;
    setSupportSaving(true);
    const res = await adminApi.updateSupportRequest(
      selectedRequest.id,
      resolutionStatus,
      resolutionNote
    );
    setSupportSaving(false);
    if (!res.ok || !res.data) {
      showToast(res.error || 'Could not update support request.');
      return;
    }
    const updated = res.data.request;
    setSupportRequests((prev) => prev.map((r) => (r.id === updated.id ? updated : r)));
    showToast('Support request updated.');
    await refreshAdminLogs();
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Store Settings"
        subtitle="Configure storefront policies, legal pages, FAQs, support inbox, and system health"
        action={
          <button
            type="button"
            onClick={handleRefreshActive}
            disabled={loading || legalLoading || faqLoading || supportLoading}
            aria-label="Refresh store settings"
            title="Refresh store settings"
            className={ADMIN_ICON_BTN}
          >
            <RefreshCw
              className={`h-4 w-4 ${
                loading || legalLoading || faqLoading || supportLoading ? 'animate-spin' : ''
              }`}
            />
          </button>
        }
      />

      {error && <AdminErrorBanner message={error} onRetry={handleRefreshActive} />}

      <AdminSegmentedTabs
        layoutId="settings-tab"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'general', label: 'General & Policies' },
          { id: 'legal', label: 'Legal Pages' },
          { id: 'faq', label: 'FAQ', count: faqLoaded ? faqItems.length : undefined },
          {
            id: 'support',
            label: 'Support Inbox',
            count: supportLoaded ? supportRequests.length : undefined,
          },
          { id: 'health', label: 'Health' },
          { id: 'emails', label: 'Emails' },
        ]}
      />

      {loading && tab === 'general' ? (
        <AdminLoadingState label="Loading store configuration..." />
      ) : tab === 'general' ? (
        <form onSubmit={handleSaveSettings}>
          <AdminSurface>
            <div className="border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
              <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
                Store Information &amp; Policies
              </h2>
            </div>

            <div className="space-y-5 p-5">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Store Name
                  </label>
                  <input
                    type="text"
                    required
                    value={config.storeName}
                    onChange={(e) => setConfig((c) => ({ ...c, storeName: e.target.value }))}
                    className={PILL_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Support Email (Optional)
                  </label>
                  <input
                    type="email"
                    placeholder="Leave empty to hide email publicly"
                    value={config.supportEmail}
                    onChange={(e) => setConfig((c) => ({ ...c, supportEmail: e.target.value }))}
                    className={PILL_INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Store Logo URL (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="Relative path or HTTPS URL"
                    value={config.logoUrl}
                    onChange={(e) => setConfig((c) => ({ ...c, logoUrl: e.target.value }))}
                    className={PILL_INPUT_CLASS}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Store Tagline
                  </label>
                  <input
                    type="text"
                    value={config.storeTagline}
                    onChange={(e) => setConfig((c) => ({ ...c, storeTagline: e.target.value }))}
                    className={PILL_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Support Availability
                  </label>
                  <input
                    type="text"
                    placeholder="e.g., Mon–Fri, response times vary"
                    value={config.supportAvailability}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, supportAvailability: e.target.value }))
                    }
                    className={PILL_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Minimum Account Age (Years)
                  </label>
                  <input
                    type="number"
                    min={13}
                    max={21}
                    value={config.minimumAgeYears}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        minimumAgeYears: Math.min(21, Math.max(13, Number(e.target.value) || 13)),
                      }))
                    }
                    className={`font-mono-tabular ${PILL_INPUT_CLASS}`}
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Support Instructions (Shown on /support)
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1200}
                    placeholder="Optional guidance for users submitting a support request"
                    value={config.supportInstructions}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, supportInstructions: e.target.value }))
                    }
                    className={TEXTAREA_CLASS}
                  />
                </div>

                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Default License Label
                  </label>
                  <input
                    type="text"
                    value={config.defaultLicenseType}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, defaultLicenseType: e.target.value }))
                    }
                    className={PILL_INPUT_CLASS}
                  />
                </div>

                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Featured Shelf Limit
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={24}
                    value={config.featuredLimit}
                    onChange={(e) =>
                      setConfig((c) => ({
                        ...c,
                        featuredLimit: Math.min(24, Math.max(1, Number(e.target.value) || 8)),
                      }))
                    }
                    className={`font-mono-tabular ${PILL_INPUT_CLASS}`}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2.5 pt-1 sm:grid-cols-2">
                <label className={PILL_TOGGLE_CLASS}>
                  <span className="text-[12px] font-semibold text-[#090909] dark:text-white">
                    Enable Public Support Form
                  </span>
                  <input
                    type="checkbox"
                    checked={config.supportFormEnabled}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, supportFormEnabled: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>

                <label className={PILL_TOGGLE_CLASS}>
                  <span className="text-[12px] font-semibold text-[#090909] dark:text-white">
                    Allow Guest Free Downloads
                  </span>
                  <input
                    type="checkbox"
                    checked={config.allowGuestDownloads}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, allowGuestDownloads: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>

                <label className={PILL_TOGGLE_CLASS}>
                  <span className="text-[12px] font-semibold text-[#090909] dark:text-white">
                    Show Featured Collections
                  </span>
                  <input
                    type="checkbox"
                    checked={config.showFeaturedCollections}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, showFeaturedCollections: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>

                <label className={PILL_TOGGLE_CLASS}>
                  <span className="text-[12px] font-semibold text-[#090909] dark:text-white">
                    Verify Paid Downloads via Auth
                  </span>
                  <input
                    type="checkbox"
                    checked={config.requireSignedInPaidDownloads}
                    onChange={(e) =>
                      setConfig((c) => ({ ...c, requireSignedInPaidDownloads: e.target.checked }))
                    }
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>

                <label className={PILL_TOGGLE_CLASS}>
                  <span className="text-[12px] font-semibold text-[#090909] dark:text-white">
                    Storefront Maintenance Mode
                  </span>
                  <input
                    type="checkbox"
                    checked={config.maintenanceMode}
                    onChange={(e) => setConfig((c) => ({ ...c, maintenanceMode: e.target.checked }))}
                    className="h-4 w-4 accent-[#090909] dark:accent-white"
                  />
                </label>
              </div>
            </div>

            <div className="flex items-center justify-end border-t border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
              <button type="submit" disabled={saving} className={ADMIN_BTN_PRIMARY}>
                {saving ? 'Saving...' : 'Save Store Settings'}
              </button>
            </div>
          </AdminSurface>
        </form>
      ) : tab === 'legal' ? (
        legalLoading ? (
          <AdminLoadingState label="Loading legal documents..." />
        ) : (
          <form onSubmit={handleSaveLegalDoc} className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex items-center gap-1 rounded-full border border-[#E5E5E5] bg-[#F5F5F5] p-1 dark:border-[#242424] dark:bg-[#141414]">
                {[
                  { key: 'legal_terms' as const, label: 'Terms of Service' },
                  { key: 'legal_privacy' as const, label: 'Privacy Policy' },
                ].map((opt) => (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => setActiveLegalKey(opt.key)}
                    className={`min-h-[34px] rounded-full px-4 text-[12px] font-semibold transition-colors ${
                      activeLegalKey === opt.key
                        ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                        : 'text-[#525252] hover:text-[#090909] dark:text-[#A3A3A3] dark:hover:text-white'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
              <AdminStatusBadge
                label={activeLegalDoc.status}
                emphasis={activeLegalDoc.status === 'published' ? 'solid' : 'subtle'}
              />
            </div>

            <AdminSurface>
              <div className="grid grid-cols-1 gap-4 border-b border-[#E5E5E5] p-5 sm:grid-cols-2 dark:border-[#242424]">
                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Document Title
                  </label>
                  <input
                    type="text"
                    required
                    value={activeLegalDoc.title}
                    onChange={(e) => updateActiveLegalDoc({ title: e.target.value })}
                    className={PILL_INPUT_CLASS}
                  />
                </div>
                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Status
                  </label>
                  <select
                    value={activeLegalDoc.status}
                    onChange={(e) =>
                      updateActiveLegalDoc({
                        status: e.target.value === 'draft' ? 'draft' : 'published',
                      })
                    }
                    className={PILL_INPUT_CLASS}
                  >
                    <option value="published">Published (Visible Publicly)</option>
                    <option value="draft">Draft (Admin Preview Only)</option>
                  </select>
                </div>
                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Version
                  </label>
                  <input
                    type="text"
                    value={activeLegalDoc.version}
                    onChange={(e) => updateActiveLegalDoc({ version: e.target.value })}
                    className={`font-mono-tabular ${PILL_INPUT_CLASS}`}
                  />
                </div>
                <div>
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Last Updated Date
                  </label>
                  <input
                    type="date"
                    value={activeLegalDoc.lastUpdated}
                    onChange={(e) => updateActiveLegalDoc({ lastUpdated: e.target.value })}
                    className={`font-mono-tabular ${PILL_INPUT_CLASS}`}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                    Subtitle / Intro Summary
                  </label>
                  <input
                    type="text"
                    value={activeLegalDoc.subtitle}
                    onChange={(e) => updateActiveLegalDoc({ subtitle: e.target.value })}
                    className={PILL_INPUT_CLASS}
                  />
                </div>
              </div>

              <div className="space-y-4 p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-[14px] font-bold text-[#090909] dark:text-white">
                    Sections ({activeLegalDoc.sections.length})
                  </h3>
                  <button type="button" onClick={addLegalSection} className={ADMIN_BTN_SECONDARY}>
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Section</span>
                  </button>
                </div>

                {activeLegalDoc.sections.map((section, idx) => (
                  <div
                    key={`${activeLegalKey}-${idx}`}
                    className="rounded-[20px] border border-[#E5E5E5] bg-[#FAFAFA] p-4 dark:border-[#242424] dark:bg-[#0D0D0D]"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono-tabular text-[11px] font-semibold text-[#737373] dark:text-[#8A8A8A]">
                        Section {idx + 1}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => moveLegalSection(idx, -1)}
                          disabled={idx === 0}
                          aria-label="Move section up"
                          className={ADMIN_ICON_BTN}
                        >
                          <ArrowUp className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => moveLegalSection(idx, 1)}
                          disabled={idx === activeLegalDoc.sections.length - 1}
                          aria-label="Move section down"
                          className={ADMIN_ICON_BTN}
                        >
                          <ArrowDown className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => removeLegalSection(idx)}
                          aria-label="Remove section"
                          className={ADMIN_ICON_BTN}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                      <div className="sm:col-span-2">
                        <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                          Heading
                        </label>
                        <input
                          type="text"
                          required
                          value={section.title}
                          onChange={(e) => updateLegalSection(idx, { title: e.target.value })}
                          className={PILL_INPUT_CLASS}
                        />
                      </div>
                      <div>
                        <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                          Anchor ID
                        </label>
                        <input
                          type="text"
                          value={section.id}
                          onChange={(e) => updateLegalSection(idx, { id: e.target.value })}
                          className={`font-mono-tabular ${PILL_INPUT_CLASS}`}
                        />
                      </div>
                    </div>

                    <div className="mt-3">
                      <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                        Content
                      </label>
                      <textarea
                        rows={4}
                        required
                        value={section.body}
                        onChange={(e) => updateLegalSection(idx, { body: e.target.value })}
                        className={TEXTAREA_CLASS}
                      />
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end border-t border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
                <button type="submit" disabled={legalSaving} className={ADMIN_BTN_PRIMARY}>
                  {legalSaving
                    ? 'Saving...'
                    : activeLegalKey === 'legal_terms'
                    ? 'Save Terms of Service'
                    : 'Save Privacy Policy'}
                </button>
              </div>
            </AdminSurface>
          </form>
        )
      ) : tab === 'faq' ? (
        faqLoading ? (
          <AdminLoadingState label="Loading FAQ items..." />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <select
                value={faqCategoryFilter}
                onChange={(e) => setFaqCategoryFilter(e.target.value)}
                aria-label="Filter FAQ by category"
                className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-medium text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#242424] dark:bg-[#121212] dark:text-white dark:focus:border-white"
              >
                <option value="all">All Categories ({faqItems.length})</option>
                {allFaqCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat} ({faqItems.filter((x) => x.category === cat).length})
                  </option>
                ))}
              </select>

              <button type="button" onClick={startNewFaq} className={ADMIN_BTN_PRIMARY}>
                <Plus className="h-3.5 w-3.5" />
                <span>New FAQ Item</span>
              </button>
            </div>

            {editingFaq && (
              <form onSubmit={handleSaveFaq}>
                <AdminSurface>
                  <div className="space-y-4 p-5">
                    <h3 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
                      {editingFaq.id ? 'Edit FAQ Item' : 'Create FAQ Item'}
                    </h3>
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                          Category
                        </label>
                        <select
                          value={editingFaq.category}
                          onChange={(e) =>
                            setEditingFaq((prev) =>
                              prev ? { ...prev, category: e.target.value as FaqCategory } : prev
                            )
                          }
                          className={PILL_INPUT_CLASS}
                        >
                          {allFaqCategories.map((cat) => (
                            <option key={cat} value={cat}>
                              {cat}
                            </option>
                          ))}
                        </select>
                      </div>
                      <label className={`${PILL_TOGGLE_CLASS} sm:mt-5`}>
                        <span className="text-[12px] font-semibold text-[#090909] dark:text-white">
                          Published on /faq
                        </span>
                        <input
                          type="checkbox"
                          checked={editingFaq.isPublished}
                          onChange={(e) =>
                            setEditingFaq((prev) =>
                              prev ? { ...prev, isPublished: e.target.checked } : prev
                            )
                          }
                          className="h-4 w-4 accent-[#090909] dark:accent-white"
                        />
                      </label>
                    </div>
                    <div>
                      <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                        Question
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={300}
                        value={editingFaq.question}
                        onChange={(e) =>
                          setEditingFaq((prev) =>
                            prev ? { ...prev, question: e.target.value } : prev
                          )
                        }
                        className={PILL_INPUT_CLASS}
                      />
                    </div>
                    <div>
                      <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                        Answer
                      </label>
                      <textarea
                        rows={4}
                        required
                        maxLength={4000}
                        value={editingFaq.answer}
                        onChange={(e) =>
                          setEditingFaq((prev) =>
                            prev ? { ...prev, answer: e.target.value } : prev
                          )
                        }
                        className={TEXTAREA_CLASS}
                      />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 border-t border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
                    <button
                      type="button"
                      onClick={() => setEditingFaq(null)}
                      className={ADMIN_BTN_SECONDARY}
                    >
                      Cancel
                    </button>
                    <button type="submit" disabled={faqSaving} className={ADMIN_BTN_PRIMARY}>
                      {faqSaving ? 'Saving...' : 'Save FAQ'}
                    </button>
                  </div>
                </AdminSurface>
              </form>
            )}

            <AdminSurface>
              {visibleFaqItems.length === 0 ? (
                <div className="p-8 text-center text-[13px] text-[#737373] dark:text-[#8A8A8A]">
                  No FAQ items in this category yet.
                </div>
              ) : (
                <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424]">
                  {visibleFaqItems.map((item) => {
                    const globalIdx = faqItems.findIndex((x) => x.id === item.id);
                    return (
                      <div
                        key={item.id}
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-start sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#737373] dark:text-[#8A8A8A]">
                              {item.category}
                            </span>
                            <AdminStatusBadge
                              label={item.isPublished ? 'published' : 'draft'}
                              emphasis={item.isPublished ? 'solid' : 'subtle'}
                            />
                          </div>
                          <p className="mt-1 text-[14px] font-semibold text-[#090909] dark:text-white">
                            {item.question}
                          </p>
                          <p className="mt-1 line-clamp-2 text-[12px] leading-relaxed text-[#525252] dark:text-[#A3A3A3]">
                            {item.answer}
                          </p>
                        </div>

                        <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleMoveFaq(item.id, -1)}
                            disabled={globalIdx <= 0}
                            aria-label="Move FAQ up"
                            className={ADMIN_ICON_BTN}
                          >
                            <ArrowUp className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleMoveFaq(item.id, 1)}
                            disabled={globalIdx === faqItems.length - 1}
                            aria-label="Move FAQ down"
                            className={ADMIN_ICON_BTN}
                          >
                            <ArrowDown className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFaqPublish(item)}
                            className={ADMIN_BTN_SUBTLE}
                          >
                            {item.isPublished ? 'Unpublish' : 'Publish'}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              setEditingFaq({
                                id: item.id,
                                category: item.category,
                                question: item.question,
                                answer: item.answer,
                                isPublished: item.isPublished,
                                sortOrder: item.sortOrder,
                              })
                            }
                            className={ADMIN_BTN_SECONDARY}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteFaq(item.id)}
                            aria-label="Delete FAQ item"
                            className={ADMIN_ICON_BTN}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </AdminSurface>
          </div>
        )
      ) : tab === 'support' ? (
        supportLoading ? (
          <AdminLoadingState label="Loading support requests..." />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'open', 'in_progress', 'resolved', 'closed'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setSupportStatusFilter(status);
                    loadSupportRequests(status);
                  }}
                  className={`min-h-[36px] rounded-full border px-3.5 text-[12px] font-semibold capitalize transition-colors ${
                    supportStatusFilter === status
                      ? 'border-[#090909] bg-[#090909] text-white dark:border-white dark:bg-white dark:text-[#090909]'
                      : 'border-[#E5E5E5] bg-white text-[#525252] hover:text-[#090909] dark:border-[#242424] dark:bg-[#121212] dark:text-[#A3A3A3] dark:hover:text-white'
                  }`}
                >
                  {status.replace('_', ' ')}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
              <AdminSurface className="lg:col-span-3">
                {supportRequests.length === 0 ? (
                  <div className="p-8 text-center text-[13px] text-[#737373] dark:text-[#8A8A8A]">
                    No support requests match this filter.
                  </div>
                ) : (
                  <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424]">
                    {supportRequests.map((req) => {
                      const active = req.id === selectedRequestId;
                      return (
                        <button
                          key={req.id}
                          type="button"
                          onClick={() => selectSupportRequest(req)}
                          className={`block w-full p-4 text-left transition-colors ${
                            active
                              ? 'bg-[#F5F5F5] dark:bg-[#1B1B1B]'
                              : 'hover:bg-[#FAFAFA] dark:hover:bg-[#161616]'
                          }`}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#737373] dark:text-[#8A8A8A]">
                              {req.category}
                            </span>
                            <AdminStatusBadge
                              label={req.status.replace('_', ' ')}
                              emphasis={req.status === 'open' ? 'solid' : 'subtle'}
                            />
                          </div>
                          <p className="mt-1 text-[14px] font-semibold text-[#090909] dark:text-white">
                            {req.subject}
                          </p>
                          <p className="mt-1 text-[12px] text-[#525252] dark:text-[#A3A3A3]">
                            {req.name ? `${req.name} · ` : ''}{req.email}
                          </p>
                          <p className="font-mono-tabular mt-1 text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                            {formatShortDateTime(req.created_at)}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                )}
              </AdminSurface>

              <AdminSurface className="lg:col-span-2">
                {!selectedRequest ? (
                  <div className="p-8 text-center text-[13px] text-[#737373] dark:text-[#8A8A8A]">
                    Select a support request to inspect details and update status.
                  </div>
                ) : (
                  <form onSubmit={handleUpdateSupportRequest} className="space-y-4 p-5">
                    <div>
                      <p className="text-[11px] font-semibold uppercase tracking-[0.04em] text-[#737373] dark:text-[#8A8A8A]">
                        {selectedRequest.category}
                      </p>
                      <h3 className="mt-1 font-display text-[16px] font-bold text-[#090909] dark:text-white">
                        {selectedRequest.subject}
                      </h3>
                      <p className="mt-1 text-[12px] text-[#525252] dark:text-[#A3A3A3]">
                        From {selectedRequest.name ? `${selectedRequest.name} (${selectedRequest.email})` : selectedRequest.email}
                      </p>
                    </div>

                    <div className="rounded-[16px] border border-[#E5E5E5] bg-[#FAFAFA] p-3.5 text-[13px] leading-relaxed text-[#090909] whitespace-pre-wrap dark:border-[#242424] dark:bg-[#0D0D0D] dark:text-[#E5E5E5]">
                      {selectedRequest.message}
                    </div>

                    <div>
                      <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                        Status
                      </label>
                      <select
                        value={resolutionStatus}
                        onChange={(e) =>
                          setResolutionStatus(e.target.value as SupportRequestStatus)
                        }
                        className={PILL_INPUT_CLASS}
                      >
                        {SUPPORT_STATUS_OPTIONS.map((opt) => (
                          <option key={opt.value} value={opt.value}>
                            {opt.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="pl-2 text-[11px] font-semibold text-[#525252] dark:text-[#A3A3A3]">
                        Resolution Note (Internal)
                      </label>
                      <textarea
                        rows={3}
                        maxLength={2000}
                        value={resolutionNote}
                        onChange={(e) => setResolutionNote(e.target.value)}
                        placeholder="Record follow-up actions or resolution summary..."
                        className={TEXTAREA_CLASS}
                      />
                    </div>

                    {selectedRequest.resolved_at && (
                      <p className="font-mono-tabular text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                        Last resolved by {selectedRequest.resolved_by || 'admin'} on{' '}
                        {formatShortDateTime(selectedRequest.resolved_at)}
                      </p>
                    )}

                    <button
                      type="submit"
                      disabled={supportSaving}
                      className={`${ADMIN_BTN_PRIMARY} w-full`}
                    >
                      {supportSaving ? 'Updating...' : 'Update Request'}
                    </button>
                  </form>
                )}
              </AdminSurface>
            </div>
          </div>
        )
      ) : tab === 'health' ? (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-mono-tabular text-[12px] text-[#737373] dark:text-[#8A8A8A]">
              Last verified {formatShortDateTime(health?.checkedAt)}
            </p>
            <button
              type="button"
              onClick={loadSettingsAndHealth}
              className={ADMIN_BTN_SUBTLE}
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Re-check Health</span>
            </button>
          </div>

          {health && (
            <AdminSurface>
              <div className="grid grid-cols-1 divide-y divide-[#E5E5E5] md:grid-cols-3 md:divide-x md:divide-y-0 dark:divide-[#242424]">
                {/* Supabase */}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-[13px] font-bold text-[#090909] dark:text-white">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#222222] dark:text-white">
                        <Database className="h-4 w-4" />
                      </span>
                      <span>Supabase DB</span>
                    </div>
                    <AdminStatusBadge
                      label={health.supabase.connected ? 'connected' : 'error'}
                      emphasis={health.supabase.connected ? 'solid' : 'subtle'}
                    />
                  </div>
                  <p className="font-mono-tabular mt-4 text-[13px] font-semibold text-[#090909] dark:text-white">
                    {health.supabase.productCount} products stored
                  </p>
                  <p className="mt-1 text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                    Primary catalog &amp; auth datastore
                  </p>
                </div>

                {/* Google Drive */}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-[13px] font-bold text-[#090909] dark:text-white">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#222222] dark:text-white">
                        <Cloud className="h-4 w-4" />
                      </span>
                      <span>Google Drive</span>
                    </div>
                    <AdminStatusBadge
                      label={health.googleDrive.connected ? 'connected' : 'offline'}
                      emphasis={health.googleDrive.connected ? 'solid' : 'subtle'}
                    />
                  </div>
                  <p className="mt-4 truncate text-[13px] font-semibold text-[#090909] dark:text-white">
                    {health.googleDrive.accountEmail || health.googleDrive.error || 'Connected'}
                  </p>
                  {health.googleDrive.rootFolderId && (
                    <p className="font-mono-tabular mt-1 truncate text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                      Root: {health.googleDrive.rootFolderId}
                    </p>
                  )}
                </div>

                {/* Email / 2FA */}
                <div className="p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 text-[13px] font-bold text-[#090909] dark:text-white">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#222222] dark:text-white">
                        <Mail className="h-4 w-4" />
                      </span>
                      <span>Email &amp; 2FA</span>
                    </div>
                    <AdminStatusBadge
                      label={health.email.configured ? 'active' : 'unconfigured'}
                      emphasis={health.email.configured ? 'solid' : 'subtle'}
                    />
                  </div>
                  <p className="mt-4 text-[13px] font-semibold text-[#090909] dark:text-white">
                    {health.email.senderName} · {health.email.otpDigits}-digit OTP
                  </p>
                  <div className="mt-1 flex items-center gap-1.5 text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                    {health.email.authTemplatesSynced ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#16A34A] dark:text-[#22C55E]" />
                    ) : (
                      <ShieldAlert className="h-3.5 w-3.5 text-[#D97706] dark:text-[#F59E0B]" />
                    )}
                    <span>
                      {health.email.authTemplatesSynced
                        ? 'Templates synchronized'
                        : 'Template sync pending'}
                    </span>
                  </div>
                </div>
              </div>
            </AdminSurface>
          )}
        </section>
      ) : (
        <EmailTemplatesPreview adminEmail={currentUser?.email || ''} />
      )}
    </div>
  );
};
