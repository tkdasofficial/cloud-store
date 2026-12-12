import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Cloud, Database, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { StoreSystemConfig, SystemHealthStatus } from '../../types/store';
import { HEAVEN_OFFICIAL_LOGO_URL } from '../../utils/emailTemplates';
import { EmailTemplatesPreview } from '../../components/EmailTemplatesPreview';
import {
  ADMIN_BTN_PRIMARY,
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

const DEFAULT_STORE_CONFIG: StoreSystemConfig = {
  storeName: 'HEAVEN Cloud Store',
  storeTagline: 'Discover and download apps, games, books, and digital assets on HEAVEN Cloud Store.',
  supportEmail: 'support@heaven.cloud',
  allowGuestDownloads: true,
  maintenanceMode: false,
  defaultLicenseType: 'HEAVEN Standard Digital License',
  featuredLimit: 8,
  showFeaturedCollections: true,
  requireSignedInPaidDownloads: true,
};

const PILL_INPUT_CLASS =
  'mt-1.5 min-h-[42px] w-full rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-[13px] text-[#090909] transition-colors focus:border-[#090909] focus:bg-white focus:outline-none dark:border-[#262626] dark:bg-[#0D0D0D] dark:text-white dark:focus:border-white dark:focus:bg-[#141414]';

const PILL_TOGGLE_CLASS =
  'flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-full border border-[#E5E5E5] bg-[#FAFAFA] px-4 transition-colors hover:border-[#090909]/30 dark:border-[#262626] dark:bg-[#0D0D0D] dark:hover:border-white/30';

export const StoreSettingsPage: React.FC = () => {
  const { currentUser, refreshAdminLogs, showToast } = useStore();

  const [tab, setTab] = useState<'general' | 'health' | 'emails'>('general');
  const [config, setConfig] = useState<StoreSystemConfig>(DEFAULT_STORE_CONFIG);
  const [health, setHealth] = useState<SystemHealthStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  useEffect(() => {
    loadSettingsAndHealth();
  }, [loadSettingsAndHealth]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const res = await adminApi.saveStoreSettings(config);
    setSaving(false);
    if (!res.ok || !res.data) {
      showToast(res.error || 'Could not save store settings.');
      return;
    }
    setConfig(res.data.storeSettings);
    showToast('Store settings saved.');
    await refreshAdminLogs();
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Store Settings"
        subtitle="Configure storefront policies, integration diagnostics, and email templates"
        action={
          <button
            type="button"
            onClick={loadSettingsAndHealth}
            disabled={loading}
            aria-label="Refresh store settings and health"
            title="Refresh store settings and health"
            className={ADMIN_ICON_BTN}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {error && <AdminErrorBanner message={error} onRetry={loadSettingsAndHealth} />}

      <AdminSegmentedTabs
        layoutId="settings-tab"
        value={tab}
        onChange={setTab}
        items={[
          { id: 'general', label: 'General & Policies' },
          { id: 'health', label: 'Integration Health' },
          { id: 'emails', label: 'Email Templates' },
        ]}
      />

      {loading ? (
        <AdminLoadingState label="Loading store configuration..." />
      ) : tab === 'general' ? (
        <form onSubmit={handleSave}>
          <AdminSurface>
            <div className="flex items-center gap-3 border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
              <img
                src={HEAVEN_OFFICIAL_LOGO_URL}
                alt="HEAVEN Logo"
                className="h-8 w-8 rounded-full border border-[#E5E5E5] bg-white object-contain p-1 dark:border-[#2A2A2A]"
              />
              <div>
                <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
                  Store Information &amp; Policies
                </h2>
                <p className="text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                  Public identity, licensing defaults, and download verification rules
                </p>
              </div>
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
                    Support Email
                  </label>
                  <input
                    type="email"
                    required
                    value={config.supportEmail}
                    onChange={(e) => setConfig((c) => ({ ...c, supportEmail: e.target.value }))}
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
                    Storefront Maintenance Flag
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
