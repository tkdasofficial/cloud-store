import React, { useCallback, useEffect, useState } from 'react';
import { CheckCircle2, Cloud, Database, Mail, RefreshCw, ShieldAlert } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { StoreSystemConfig, SystemHealthStatus } from '../../types/store';
import { HEAVEN_OFFICIAL_LOGO_URL } from '../../utils/emailTemplates';
import { EmailTemplatesPreview } from '../../components/EmailTemplatesPreview';
import {
  AdminErrorBanner,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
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
    <div className="space-y-5">
      <AdminPageHeader
        title="Store Settings"
        subtitle="Manage store identity, download policies, system integration status, and email templates."
      />

      {error && <AdminErrorBanner message={error} onRetry={loadSettingsAndHealth} />}

      <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
        {(
          [
            { id: 'general', label: 'General & Policies' },
            { id: 'health', label: 'Integration Health' },
            { id: 'emails', label: 'Email Templates' },
          ] as const
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            onClick={() => setTab(item.id)}
            className={`min-h-[38px] shrink-0 whitespace-nowrap rounded-full px-4 text-[12px] font-semibold transition-colors ${
              tab === item.id
                ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {loading ? (
        <AdminLoadingState label="Loading store configuration..." />
      ) : tab === 'general' ? (
        <form onSubmit={handleSave} className="space-y-5">
          {/* Brand Identity Preview */}
          <section className="flex flex-wrap items-center gap-4 rounded-[24px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414]">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full border border-[#E5E5E5] bg-white p-2 dark:border-[#2E2E2E]">
              <img
                src={HEAVEN_OFFICIAL_LOGO_URL}
                alt="HEAVEN Official Logo"
                className="h-9 w-9 object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="font-display text-[15px] font-bold text-[#090909] dark:text-white">{config.storeName}</p>
              <p className="truncate text-[12px] text-[#737373] dark:text-[#808080]">
                Official HEAVEN branding synced across storefront &amp; transactional emails.
              </p>
            </div>
          </section>

          <section className="space-y-4 rounded-[24px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:p-5">
            <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">Store Information &amp; Display</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={config.storeName}
                  onChange={(e) => setConfig((c) => ({ ...c, storeName: e.target.value }))}
                  className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white dark:focus:border-white"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Support Email
                </label>
                <input
                  type="email"
                  required
                  value={config.supportEmail}
                  onChange={(e) => setConfig((c) => ({ ...c, supportEmail: e.target.value }))}
                  className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white dark:focus:border-white"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Store Tagline
                </label>
                <input
                  type="text"
                  value={config.storeTagline}
                  onChange={(e) => setConfig((c) => ({ ...c, storeTagline: e.target.value }))}
                  className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white dark:focus:border-white"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
                  Default License Label
                </label>
                <input
                  type="text"
                  value={config.defaultLicenseType}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, defaultLicenseType: e.target.value }))
                  }
                  className="mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white dark:focus:border-white"
                />
              </div>

              <div>
                <label className="text-[12px] font-semibold text-[#525252] dark:text-[#B3B3B3]">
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
                  className="font-mono-tabular mt-1.5 min-h-[42px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[13px] text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white dark:focus:border-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#2E2E2E] dark:bg-[#090909]">
                <span className="text-[12px] font-semibold text-[#090909] dark:text-white">Allow Guest Free Downloads</span>
                <input
                  type="checkbox"
                  checked={config.allowGuestDownloads}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, allowGuestDownloads: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#2E2E2E] dark:bg-[#090909]">
                <span className="text-[12px] font-semibold text-[#090909] dark:text-white">Show Featured Collections</span>
                <input
                  type="checkbox"
                  checked={config.showFeaturedCollections}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, showFeaturedCollections: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#2E2E2E] dark:bg-[#090909]">
                <span className="text-[12px] font-semibold text-[#090909] dark:text-white">Verify Paid Downloads via Auth</span>
                <input
                  type="checkbox"
                  checked={config.requireSignedInPaidDownloads}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, requireSignedInPaidDownloads: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 dark:border-[#2E2E2E] dark:bg-[#090909]">
                <span className="text-[12px] font-semibold text-[#090909] dark:text-white">Storefront Maintenance Flag</span>
                <input
                  type="checkbox"
                  checked={config.maintenanceMode}
                  onChange={(e) => setConfig((c) => ({ ...c, maintenanceMode: e.target.checked }))}
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="min-h-[44px] rounded-full bg-[#090909] px-6 text-[12px] font-semibold text-white hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
              >
                {saving ? 'Saving...' : 'Save Store Settings'}
              </button>
            </div>
          </section>
        </form>
      ) : tab === 'health' ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] text-[#737373] dark:text-[#808080]">
              Last verified: {formatShortDateTime(health?.checkedAt)}
            </p>
            <button
              type="button"
              onClick={loadSettingsAndHealth}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Re-check Health</span>
            </button>
          </div>

          {health && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {/* Supabase */}
              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#090909] dark:text-white">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                      <Database className="h-4 w-4" />
                    </span>
                    <span>Supabase DB</span>
                  </div>
                  <AdminStatusBadge
                    label={health.supabase.connected ? 'connected' : 'error'}
                    emphasis={health.supabase.connected ? 'solid' : 'subtle'}
                  />
                </div>
                <p className="font-mono-tabular mt-3 text-[12px] text-[#737373] dark:text-[#808080]">
                  {health.supabase.productCount} products stored
                </p>
              </div>

              {/* Google Drive */}
              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#090909] dark:text-white">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                      <Cloud className="h-4 w-4" />
                    </span>
                    <span>Google Drive</span>
                  </div>
                  <AdminStatusBadge
                    label={health.googleDrive.connected ? 'connected' : 'offline'}
                    emphasis={health.googleDrive.connected ? 'solid' : 'subtle'}
                  />
                </div>
                <p className="mt-3 truncate text-[12px] text-[#737373] dark:text-[#808080]">
                  {health.googleDrive.accountEmail || health.googleDrive.error || 'Connected'}
                </p>
                {health.googleDrive.rootFolderId && (
                  <p className="font-mono-tabular mt-1 truncate text-[11px] text-[#737373] dark:text-[#808080]">
                    Root: {health.googleDrive.rootFolderId}
                  </p>
                )}
              </div>

              {/* Email / 2FA */}
              <div className="rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-bold text-[#090909] dark:text-white">
                    <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] dark:bg-[#262626] dark:text-white">
                      <Mail className="h-4 w-4" />
                    </span>
                    <span>Email &amp; 2FA</span>
                  </div>
                  <AdminStatusBadge
                    label={health.email.configured ? 'active' : 'unconfigured'}
                    emphasis={health.email.configured ? 'solid' : 'subtle'}
                  />
                </div>
                <p className="mt-3 text-[12px] text-[#737373] dark:text-[#808080]">
                  {health.email.senderName} · {health.email.otpDigits}-digit OTP
                </p>
                <div className="mt-1 flex items-center gap-1 text-[11px] text-[#090909] dark:text-white">
                  {health.email.authTemplatesSynced ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : (
                    <ShieldAlert className="h-3.5 w-3.5" />
                  )}
                  <span>Templates synchronized</span>
                </div>
              </div>
            </div>
          )}
        </section>
      ) : (
        <EmailTemplatesPreview adminEmail={currentUser?.email || ''} />
      )}
    </div>
  );
};
