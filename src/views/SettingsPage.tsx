import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  ChevronRight,
  Download,
  FileText,
  HelpCircle,
  Mail,
  Monitor,
  Moon,
  RefreshCw,
  Shield,
  Sun,
  Trash2,
  User,
  Volume2,
  VolumeX,
  Wifi,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
import type { ThemePreference } from '../types/store';
import {
  isSoundEffectsEnabled,
  playSound,
  setSoundEffectsEnabled,
} from '../utils/soundEffects';

export const SettingsPage: React.FC = () => {
  const {
    goBack,
    navigate,
    settings,
    setTheme,
    updateSettings,
    currentUser,
    signOut,
    deleteCurrentAccount,
  } = useStore();

  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState<boolean>(() => isSoundEffectsEnabled());

  const handleToggleSound = () => {
    const next = !soundEnabled;
    if (!next) {
      playSound('toggleOff', { force: true });
    }
    setSoundEnabled(next);
    setSoundEffectsEnabled(next);
    if (next) {
      playSound('toggleOn', { force: true });
    }
  };

  return (
    <div className="min-h-screen bg-[#F5F5F7] pb-16 text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader title="Settings" onBack={goBack} maxWidthClassName="max-w-3xl" />

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-6 sm:px-6">
        <h1 className="sr-only">Settings</h1>
        {/* Appearance */}
        <section>
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
            Appearance
          </h2>
          <div className="store-card-shadow mt-2 grid grid-cols-3 gap-2 rounded-[22px] bg-white p-2 dark:bg-[#1C1C1E]">
            {(
              [
                {
                  id: 'light',
                  label: 'Light',
                  icon: Sun,
                  activeClass: 'bg-gradient-to-br from-[#FFB340] to-[#E66E00] text-white shadow-sm',
                },
                {
                  id: 'dark',
                  label: 'Dark',
                  icon: Moon,
                  activeClass: 'bg-gradient-to-br from-[#6D6AFF] to-[#4530C9] text-white shadow-sm',
                },
                {
                  id: 'system',
                  label: 'System',
                  icon: Monitor,
                  activeClass: 'bg-gradient-to-br from-[#0A84FF] to-[#0055D4] text-white shadow-sm',
                },
              ] as Array<{
                id: ThemePreference;
                label: string;
                icon: typeof Sun;
                activeClass: string;
              }>
            ).map((opt) => {
              const Icon = opt.icon;
              const active = settings.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(opt.id)}
                  className={`flex min-h-[44px] items-center justify-center gap-2 rounded-[14px] px-3 text-[13.5px] font-semibold transition-all whitespace-nowrap active:scale-[0.97] ${
                    active
                      ? opt.activeClass
                      : 'text-[#515154] hover:bg-black/[0.04] dark:text-[#A1A1A6] dark:hover:bg-white/[0.06]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" strokeWidth={2.1} />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Sound & Feedback */}
        <section>
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
            Sound and Feedback
          </h2>
          <div className="store-card-shadow mt-2 overflow-hidden rounded-[22px] bg-white dark:bg-[#1C1C1E]">
            <div className="flex min-h-[60px] items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex min-w-0 items-center gap-3.5">
                <span
                  className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] text-white shadow-xs transition-colors ${
                    soundEnabled
                      ? 'bg-gradient-to-br from-[#30D158] to-[#0B8F5F]'
                      : 'bg-[#8E8E93]'
                  }`}
                >
                  {soundEnabled ? (
                    <Volume2 className="h-[18px] w-[18px]" strokeWidth={2.1} />
                  ) : (
                    <VolumeX className="h-[18px] w-[18px]" strokeWidth={2.1} />
                  )}
                </span>
                <div className="min-w-0">
                  <p className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Sound Effects
                  </p>
                  <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                    Subtle taps and chimes synthesized locally
                  </p>
                </div>
              </div>

              <button
                type="button"
                role="switch"
                aria-checked={soundEnabled}
                aria-label="Toggle sound effects"
                data-sound="none"
                onClick={handleToggleSound}
                className={`relative inline-flex h-[31px] w-[51px] shrink-0 items-center rounded-full p-[2px] transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF] ${
                  soundEnabled ? 'bg-[#30D158]' : 'bg-black/[0.14] dark:bg-white/[0.18]'
                }`}
              >
                <motion.span
                  layout
                  transition={{ type: 'spring', stiffness: 520, damping: 34 }}
                  className={`h-[27px] w-[27px] rounded-full bg-white shadow-sm ${
                    soundEnabled ? 'ml-auto' : 'mr-auto'
                  }`}
                />
              </button>
            </div>
          </div>
        </section>

        {/* Account */}
        <section>
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
            Account
          </h2>
          <div className="store-card-shadow mt-2 divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
            {currentUser ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-4">
                  <div className="flex items-center gap-3.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#0A84FF] to-[#0055D4] text-white shadow-xs">
                      <User className="h-[18px] w-[18px]" strokeWidth={2.1} />
                    </span>
                    <div>
                      <p className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {currentUser.fullName}
                      </p>
                      <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                        {currentUser.email}
                      </p>
                    </div>
                  </div>
                  <span className="rounded-full bg-[#30D158]/15 px-3 py-1 text-[11.5px] font-semibold text-[#0B8F5F] dark:bg-[#30D158]/20 dark:text-[#6EE7B7]">
                    Email OTP
                  </span>
                </div>
                <div className="flex items-center justify-between px-5 py-3.5">
                  <span className="text-[14px] text-[#6E6E73] dark:text-[#98989D]">Session</span>
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex h-[34px] items-center rounded-full bg-[#F2F2F7] px-4 text-[13px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2] dark:bg-[#2C2C2E] dark:text-[#FF6B6B] dark:hover:bg-[#3A2224]"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between gap-3 px-5 py-4">
                <div className="flex items-center gap-3.5">
                  <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#0A84FF] to-[#0055D4] text-white shadow-xs">
                    <User className="h-[18px] w-[18px]" strokeWidth={2.1} />
                  </span>
                  <span className="text-[14.5px] font-medium text-[#515154] dark:text-[#A1A1A6]">
                    Not signed in
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/auth')}
                  className="inline-flex h-[36px] items-center rounded-full bg-[#0071E3] px-5 text-[13px] font-semibold text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
                >
                  Sign In
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Downloads */}
        <section>
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
            Downloads
          </h2>
          <div className="store-card-shadow mt-2 divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
            <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#2AC9DE] to-[#007C9E] text-white shadow-xs">
                  <Wifi className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Warn on metered connections
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.wifiOnlyHint}
                onChange={(e) => updateSettings({ wifiOnlyHint: e.target.checked })}
                className="h-5 w-5 shrink-0 accent-[#0071E3] dark:accent-[#0A84FF]"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-3.5">
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#30D158] to-[#0B8F5F] text-white shadow-xs">
                  <RefreshCw className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Check for updates
                </span>
              </div>
              <input
                type="checkbox"
                checked={settings.autoCheckUpdates}
                onChange={(e) => updateSettings({ autoCheckUpdates: e.target.checked })}
                className="h-5 w-5 shrink-0 accent-[#0071E3] dark:accent-[#0A84FF]"
              />
            </label>
            <button
              type="button"
              onClick={() => navigate('/downloads')}
              className="flex min-h-[58px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#0A84FF] to-[#0055D4] text-white shadow-xs">
                  <Download className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Download History
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
            </button>
          </div>
        </section>

        {/* Privacy & Security */}
        <section>
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
            Privacy and Security
          </h2>
          <div className="store-card-shadow mt-2 divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
            <button
              type="button"
              onClick={() => navigate('/privacy-policy')}
              className="flex min-h-[58px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#00BFA5] to-[#00697A] text-white shadow-xs">
                  <Shield className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Privacy Policy
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
            </button>
            {currentUser && (
              <div className="px-5 py-4">
                {!deleteConfirm ? (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(true)}
                    className="flex w-full items-center justify-between text-left"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#FF4567] to-[#B81448] text-white shadow-xs">
                        <Trash2 className="h-[17px] w-[17px]" strokeWidth={2.1} />
                      </span>
                      <span className="font-display text-[15px] font-semibold text-[#DC2626] dark:text-[#FF6B6B]">
                        Request Account Deletion
                      </span>
                    </div>
                    <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-[13.5px] leading-relaxed text-[#515154] dark:text-[#A1A1A6]">
                      Confirm permanent removal of your account and synced library data?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={deleteCurrentAccount}
                        className="inline-flex h-[38px] items-center rounded-full bg-[#DC2626] px-5 text-[13px] font-semibold text-white hover:bg-[#B91C1C]"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm(false)}
                        className="inline-flex h-[38px] items-center rounded-full bg-[#F2F2F7] px-5 text-[13px] font-semibold text-[#1D1D1F] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]"
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </section>

        {/* About */}
        <section>
          <h2 className="px-2 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#6E6E73] dark:text-[#8E8E93]">
            About
          </h2>
          <div className="store-card-shadow mt-2 divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
            <div className="flex min-h-[54px] items-center justify-between px-5 py-3">
              <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Cloud Store
              </span>
              <span className="font-mono-tabular text-[13px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                v1.0.0
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/terms-service')}
              className="flex min-h-[58px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#6D6AFF] to-[#4530C9] text-white shadow-xs">
                  <FileText className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Terms of Service
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/support')}
              className="flex min-h-[58px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#D95BFF] to-[#8F24C7] text-white shadow-xs">
                  <Mail className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Support
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
            </button>
            <button
              type="button"
              onClick={() => navigate('/faq')}
              className="flex min-h-[58px] w-full items-center justify-between px-5 py-3 text-left transition-colors hover:bg-black/[0.03] dark:hover:bg-white/[0.05]"
            >
              <div className="flex items-center gap-3.5">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[11px] bg-gradient-to-br from-[#FF6B4A] to-[#E83B5E] text-white shadow-xs">
                  <HelpCircle className="h-[18px] w-[18px]" strokeWidth={2.1} />
                </span>
                <span className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  FAQ
                </span>
              </div>
              <ChevronRight className="h-4 w-4 text-[#8E8E93]" strokeWidth={2.2} />
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
