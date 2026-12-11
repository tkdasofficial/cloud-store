import React, { useState } from 'react';
import { ArrowLeft, Monitor, Moon, Sun } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ThemePreference } from '../types/store';
import { ModalDialog } from '../components/StorePrimitives';

export const SettingsPage: React.FC = () => {
  const {
    goBack,
    navigate,
    settings,
    setTheme,
    updateSettings,
    currentUser,
    signOut,
    changePassword,
    deleteCurrentAccount,
  } = useStore();

  const [pwdOpen, setPwdOpen] = useState(false);
  const [curPwd, setCurPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [pwdErr, setPwdErr] = useState<string | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | 'support' | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    const res = await changePassword(curPwd, newPwd);
    if (!res.ok) {
      setPwdErr(res.error ?? 'Could not change password.');
      return;
    }
    setPwdErr(null);
    setCurPwd('');
    setNewPwd('');
    setPwdOpen(false);
  };

  return (
    <div className="min-h-screen bg-white pb-16 dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#252525] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="text-[16px] font-semibold tracking-[-0.015em] text-[#090909] dark:text-white">
            Settings
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-5 sm:px-6">
        {/* Appearance */}
        <section>
          <h2 className="text-[13px] font-medium text-[#888888]">Appearance</h2>
          <div className="mt-2.5 flex flex-wrap gap-2 sm:grid sm:grid-cols-3">
            {(
              [
                { id: 'light', label: 'Light', icon: Sun },
                { id: 'dark', label: 'Dark', icon: Moon },
                { id: 'system', label: 'System Default', icon: Monitor },
              ] as Array<{ id: ThemePreference; label: string; icon: typeof Sun }>
            ).map((opt) => {
              const Icon = opt.icon;
              const active = settings.theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setTheme(opt.id)}
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full border px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                    active
                      ? 'border-[#090909] bg-[#090909] text-white dark:border-white dark:bg-white dark:text-[#090909]'
                      : 'border-[#E5E5E5] bg-[#FAFAFA] text-[#090909] hover:bg-[#F0F0F0] dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1E1E1E]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Account */}
        <section>
          <h2 className="text-[13px] font-medium text-[#888888]">Account</h2>
          <div className="mt-3 divide-y divide-[#E5E5E5] rounded-3xl border border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
            {currentUser ? (
              <>
                <div className="flex items-center justify-between px-5 py-4">
                  <div>
                    <p className="text-xs text-[#888888]">Profile</p>
                    <p className="text-sm font-semibold text-[#090909] dark:text-white">
                      {currentUser.fullName}
                    </p>
                  </div>
                  <span className="text-xs text-[#888888]">{currentUser.email}</span>
                </div>
                <div className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setPwdOpen((v) => !v)}
                    className="min-h-[36px] text-sm font-semibold text-[#090909] hover:underline dark:text-white"
                  >
                    Change Password
                  </button>
                  {pwdOpen && (
                    <form onSubmit={handlePasswordChange} className="mt-3 space-y-3">
                      <label htmlFor="cur-pwd" className="sr-only">
                        Current Password
                      </label>
                      <input
                        id="cur-pwd"
                        type="password"
                        required
                        value={curPwd}
                        onChange={(e) => setCurPwd(e.target.value)}
                        placeholder="Current password"
                        className="h-11 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-sm text-[#090909] dark:border-[#252525] dark:bg-[#141414] dark:text-white"
                      />
                      <label htmlFor="nxt-pwd" className="sr-only">
                        New Password
                      </label>
                      <input
                        id="nxt-pwd"
                        type="password"
                        required
                        value={newPwd}
                        onChange={(e) => setNewPwd(e.target.value)}
                        placeholder="New password (8+ chars, letter + number)"
                        className="h-11 w-full rounded-xl border border-[#E5E5E5] bg-[#FAFAFA] px-3.5 text-sm text-[#090909] dark:border-[#252525] dark:bg-[#141414] dark:text-white"
                      />
                      {pwdErr && <p className="text-xs text-[#090909] dark:text-white">{pwdErr}</p>}
                      <button
                        type="submit"
                        className="min-h-[40px] rounded-full bg-[#090909] px-5 py-2 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
                      >
                        Update Password
                      </button>
                    </form>
                  )}
                </div>
                <div className="px-5 py-3">
                  <button
                    type="button"
                    onClick={signOut}
                    className="min-h-[40px] text-sm font-semibold text-[#090909] hover:underline dark:text-white"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between px-5 py-4">
                <span className="text-sm text-[#888888]">Not signed in</span>
                <button
                  type="button"
                  onClick={() => navigate('/auth')}
                  className="min-h-[38px] rounded-full bg-[#090909] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
                >
                  Sign In
                </button>
              </div>
            )}
          </div>
        </section>

        {/* Downloads */}
        <section>
          <h2 className="text-[13px] font-medium text-[#888888]">Downloads</h2>
          <div className="mt-3 divide-y divide-[#E5E5E5] rounded-3xl border border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
            <label className="flex cursor-pointer items-center justify-between px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-[#090909] dark:text-white">
                  Warn on metered connections
                </p>
                <p className="text-xs text-[#888888]">
                  Show a reminder before downloading large packages over cellular data
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.wifiOnlyHint}
                onChange={(e) => updateSettings({ wifiOnlyHint: e.target.checked })}
                className="h-5 w-5 accent-[#090909] dark:accent-white"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between px-5 py-4">
              <div>
                <p className="text-sm font-semibold text-[#090909] dark:text-white">
                  Check for package updates
                </p>
                <p className="text-xs text-[#888888]">
                  Highlight UPDATE state when publishers release newer versions
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoCheckUpdates}
                onChange={(e) => updateSettings({ autoCheckUpdates: e.target.checked })}
                className="h-5 w-5 accent-[#090909] dark:accent-white"
              />
            </label>
            <button
              type="button"
              onClick={() => navigate('/downloads')}
              className="flex min-h-[52px] w-full items-center justify-between px-5 py-3 text-left text-sm font-semibold text-[#090909] hover:bg-[#FAFAFA] dark:text-white dark:hover:bg-[#141414]"
            >
              <span>View Download History</span>
              <span className="rounded-full border border-[#E5E5E5] px-3 py-1 text-xs font-medium text-[#888888] dark:border-[#252525]">
                Open
              </span>
            </button>
          </div>
        </section>

        {/* Privacy & Security */}
        <section>
          <h2 className="text-[13px] font-medium text-[#888888]">
            Privacy and Security
          </h2>
          <div className="mt-2.5 divide-y divide-[#E5E5E5] rounded-3xl border border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
            <button
              type="button"
              onClick={() => setLegalDoc('privacy')}
              className="flex min-h-[52px] w-full items-center justify-between px-5 py-3 text-left text-sm font-semibold text-[#090909] hover:bg-[#FAFAFA] dark:text-white dark:hover:bg-[#141414]"
            >
              <span>Privacy Policy</span>
              <span className="rounded-full border border-[#E5E5E5] px-3 py-1 text-xs font-medium text-[#888888] dark:border-[#252525]">
                Read
              </span>
            </button>
            {currentUser && (
              <div className="px-5 py-4">
                {!deleteConfirm ? (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(true)}
                    className="min-h-[38px] text-sm font-semibold text-[#090909] hover:underline dark:text-white"
                  >
                    Request Account Deletion
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-[#888888]">
                      Confirm permanent removal of your local account profile?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={deleteCurrentAccount}
                        className="min-h-[38px] rounded-full bg-[#090909] px-4 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm(false)}
                        className="min-h-[38px] rounded-full border border-[#E5E5E5] px-4 py-1.5 text-xs font-semibold dark:border-[#252525]"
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
          <h2 className="text-[13px] font-medium text-[#888888]">About</h2>
          <div className="mt-3 divide-y divide-[#E5E5E5] rounded-3xl border border-[#E5E5E5] dark:divide-[#252525] dark:border-[#252525]">
            <div className="flex items-center justify-between px-5 py-4">
              <span className="text-[14px] font-medium text-[#090909] dark:text-white">
                Cloud Store
              </span>
              <span className="font-mono-tabular text-[12px] text-[#888888]">v1.0.0</span>
            </div>
            <button
              type="button"
              onClick={() => setLegalDoc('terms')}
              className="flex min-h-[52px] w-full items-center justify-between px-5 py-3 text-left text-[14px] font-medium text-[#090909] hover:bg-[#FAFAFA] dark:text-white dark:hover:bg-[#141414]"
            >
              <span>Terms of Service</span>
              <span className="rounded-full border border-[#E5E5E5] px-3 py-1 text-[12px] font-medium text-[#888888] dark:border-[#252525]">
                Read
              </span>
            </button>
            <button
              type="button"
              onClick={() => setLegalDoc('support')}
              className="flex min-h-[52px] w-full items-center justify-between px-5 py-3 text-left text-[14px] font-medium text-[#090909] hover:bg-[#FAFAFA] dark:text-white dark:hover:bg-[#141414]"
            >
              <span>Contact &amp; Support</span>
              <span className="rounded-full border border-[#E5E5E5] px-3 py-1 text-[12px] font-medium text-[#888888] dark:border-[#252525]">
                View
              </span>
            </button>
          </div>
        </section>
      </main>

      {legalDoc && (
        <ModalDialog
          title={
            legalDoc === 'privacy'
              ? 'Privacy Policy'
              : legalDoc === 'terms'
              ? 'Terms of Service'
              : 'Contact & Support'
          }
          onClose={() => setLegalDoc(null)}
        >
          <p className="text-[14px] leading-relaxed text-[#252525] dark:text-[#CCCCCC]">
            {legalDoc === 'privacy'
              ? 'Cloud Store operates with email-only authentication and minimal data retention. In this frontend-only build, preferences, search history, and session records remain strictly inside your browser storage.'
              : legalDoc === 'terms'
              ? 'All digital products distributed through Cloud Store are subject to their respective publisher or asset licenses displayed on each product details page.'
              : 'For publisher inquiries, licensing verification, or technical assistance, reach Cloud Store operations at support@heaven.cloud.'}
          </p>
        </ModalDialog>
      )}
    </div>
  );
};
