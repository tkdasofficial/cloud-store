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
  storeTagline: 'Independent monochrome marketplace for Apps, Games, Books, and Digital Assets.',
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
                : 'border border-[#E5E5E5] bg-white text-[#666666] dark:border-[#242424] dark:bg-[#121212] dark:text-[#AAAAAA]'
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
          <section className="flex flex-wrap items-center gap-4 rounded-2xl border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#121212]">
            <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl border border-[#E5E5E5] bg-white p-2 dark:border-[#2A2A2A]">
              <img
                src={HEAVEN_OFFICIAL_LOGO_URL}
                alt="HEAVEN Official Logo"
                className="h-9 w-9 object-contain"
              />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-[14px] font-semibold">{config.storeName}</p>
              <p className="truncate text-[12px] text-[#666666] dark:text-[#888888]">
                Official HEAVEN monochrome branding synced across storefront &amp; transactional
                emails.
              </p>
            </div>
          </section>

          <section className="space-y-4 rounded-2xl border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#121212] sm:p-5">
            <h2 className="text-[14px] font-semibold">Store Information &amp; Display</h2>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="text-[12px] font-medium text-[#666666] dark:text-[#AAAAAA]">
                  Store Name
                </label>
                <input
                  type="text"
                  required
                  value={config.storeName}
                  onChange={(e) => setConfig((c) => ({ ...c, storeName: e.target.value }))}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[13px] dark:border-[#242424] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label className="text-[12px] font-medium text-[#666666] dark:text-[#AAAAAA]">
                  Support Email
                </label>
                <input
                  type="email"
                  required
                  value={config.supportEmail}
                  onChange={(e) => setConfig((c) => ({ ...c, supportEmail: e.target.value }))}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[13px] dark:border-[#242424] dark:bg-[#191919]"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="text-[12px] font-medium text-[#666666] dark:text-[#AAAAAA]">
                  Store Tagline
                </label>
                <input
                  type="text"
                  value={config.storeTagline}
                  onChange={(e) => setConfig((c) => ({ ...c, storeTagline: e.target.value }))}
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[13px] dark:border-[#242424] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label className="text-[12px] font-medium text-[#666666] dark:text-[#AAAAAA]">
                  Default License Label
                </label>
                <input
                  type="text"
                  value={config.defaultLicenseType}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, defaultLicenseType: e.target.value }))
                  }
                  className="mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[13px] dark:border-[#242424] dark:bg-[#191919]"
                />
              </div>

              <div>
                <label className="text-[12px] font-medium text-[#666666] dark:text-[#AAAAAA]">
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
                  className="font-mono-tabular mt-1.5 min-h-[42px] w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-[13px] dark:border-[#242424] dark:bg-[#191919]"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-2.5 pt-2 sm:grid-cols-2">
              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 dark:border-[#242424] dark:bg-[#191919]">
                <span className="text-[12px] font-medium">Allow Guest Free Downloads</span>
                <input
                  type="checkbox"
                  checked={config.allowGuestDownloads}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, allowGuestDownloads: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 dark:border-[#242424] dark:bg-[#191919]">
                <span className="text-[12px] font-medium">Show Featured Collections</span>
                <input
                  type="checkbox"
                  checked={config.showFeaturedCollections}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, showFeaturedCollections: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 dark:border-[#242424] dark:bg-[#191919]">
                <span className="text-[12px] font-medium">Verify Paid Downloads via Auth</span>
                <input
                  type="checkbox"
                  checked={config.requireSignedInPaidDownloads}
                  onChange={(e) =>
                    setConfig((c) => ({ ...c, requireSignedInPaidDownloads: e.target.checked }))
                  }
                  className="h-4 w-4 accent-[#090909] dark:accent-white"
                />
              </label>

              <label className="flex min-h-[44px] cursor-pointer items-center justify-between rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 dark:border-[#242424] dark:bg-[#191919]">
                <span className="text-[12px] font-medium">Storefront Maintenance Flag</span>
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
                className="min-h-[44px] rounded-full bg-[#090909] px-6 text-[12px] font-semibold text-white hover:bg-[#252525] disabled:opacity-50 dark:bg-white dark:text-[#090909]"
              >
                {saving ? 'Saving...' : 'Save Store Settings'}
              </button>
            </div>
          </section>
        </form>
      ) : tab === 'health' ? (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <p className="text-[12px] text-[#888888]">
              Last verified: {formatShortDateTime(health?.checkedAt)}
            </p>
            <button
              type="button"
              onClick={loadSettingsAndHealth}
              className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full border border-[#E5E5E5] bg-white px-3.5 text-[12px] font-medium dark:border-[#242424] dark:bg-[#121212]"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Re-check Health</span>
            </button>
          </div>

          {health && (
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {/* Supabase */}
              <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#121212]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-semibold">
                    <Database className="h-4 w-4" />
                    <span>Supabase DB</span>
                  </div>
                  <AdminStatusBadge
                    label={health.supabase.connected ? 'connected' : 'error'}
                    emphasis={health.supabase.connected ? 'solid' : 'subtle'}
                  />
                </div>
                <p className="font-mono-tabular mt-2 text-[12px] text-[#666666] dark:text-[#888888]">
                  {health.supabase.productCount} products stored
                </p>
              </div>

              {/* Google Drive */}
              <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#121212]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-semibold">
                    <Cloud className="h-4 w-4" />
                    <span>Google Drive</span>
                  </div>
                  <AdminStatusBadge
                    label={health.googleDrive.connected ? 'connected' : 'offline'}
                    emphasis={health.googleDrive.connected ? 'solid' : 'subtle'}
                  />
                </div>
                <p className="mt-2 truncate text-[12px] text-[#666666] dark:text-[#888888]">
                  {health.googleDrive.accountEmail || health.googleDrive.error || 'Connected'}
                </p>
                {health.googleDrive.rootFolderId && (
                  <p className="font-mono-tabular mt-1 truncate text-[11px] text-[#888888]">
                    Root: {health.googleDrive.rootFolderId}
                  </p>
                )}
              </div>

              {/* Email / 2FA */}
              <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#121212]">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-[13px] font-semibold">
                    <Mail className="h-4 w-4" />
                    <span>Email &amp; 2FA</span>
                  </div>
                  <AdminStatusBadge
                    label={health.email.configured ? 'active' : 'unconfigured'}
                    emphasis={health.email.configured ? 'solid' : 'subtle'}
                  />
                </div>
                <p className="mt-2 text-[12px] text-[#666666] dark:text-[#888888]">
                  {health.email.senderName} · {health.email.otpDigits}-digit OTP
                </p>
                <div className="mt-1 flex items-center gap-1 text-[11px] text-[#888888]">
                  {health.email.authTemplatesSynced ? (
                    <CheckCircle2 className="h-3 w-3" />
                  ) : (
                    <ShieldAlert className="h-3 w-3" />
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
