import React, { useState } from 'react';
import { ArrowLeft, Monitor, Moon, Sun } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import type { ThemePreference } from '../types/store';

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
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
            Settings
          </h1>
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-6 px-4 pt-5 sm:px-6">
        <section>
          <h2 className="font-display text-[13px] font-bold text-[#737373] dark:text-[#B3B3B3]">
            Appearance
          </h2>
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
                  className={`flex min-h-[44px] flex-1 items-center justify-center gap-2 rounded-full px-4 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#090909] text-white dark:bg-white dark:text-[#090909]'
                      : 'bg-[#F5F5F5] text-[#525252] hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#262626]'
                  }`}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span>{opt.label}</span>
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <h2 className="font-display text-[13px] font-bold text-[#737373] dark:text-[#B3B3B3]">
            Account
          </h2>
          <div className="mt-2.5 divide-y divide-[#E5E5E5] overflow-hidden rounded-[26px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
            {currentUser ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2 px-5 py-4">
                  <div>
                    <p className="text-xs text-[#737373] dark:text-[#808080]">Profile</p>
                    <p className="font-display text-sm font-bold text-[#090909] dark:text-white">
                      {currentUser.fullName}
                    </p>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-[#525252] dark:bg-[#262626] dark:text-[#B3B3B3]">
                    {currentUser.email}
                  </span>
                </div>
                <div className="px-5 py-4">
                  <button
                    type="button"
                    onClick={() => setPwdOpen((v) => !v)}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-[#E5E5E5] bg-white px-4 text-xs font-bold text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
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
                        className="h-11 w-full rounded-2xl bg-white px-4 text-sm text-[#090909] focus:outline-2 focus:outline-[#090909] dark:bg-[#262626] dark:text-white dark:focus:outline-white"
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
                        className="h-11 w-full rounded-2xl bg-white px-4 text-sm text-[#090909] focus:outline-2 focus:outline-[#090909] dark:bg-[#262626] dark:text-white dark:focus:outline-white"
                      />
                      {pwdErr && (
                        <p className="rounded-full bg-[#090909] px-3 py-1.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]">
                          {pwdErr}
                        </p>
                      )}
                      <button
                        type="submit"
                        className="min-h-[40px] rounded-full bg-[#090909] px-5 py-2 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                      >
                        Update Password
                      </button>
                    </form>
                  )}
                </div>
                <div className="px-5 py-3.5">
                  <button
                    type="button"
                    onClick={signOut}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-[#E5E5E5] bg-white px-4 text-xs font-bold text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
                  >
                    Sign Out
                  </button>
                </div>
              </>
            ) : (
              <div className="flex items-center justify-between px-5 py-4">
                <span className="text-sm text-[#737373] dark:text-[#B3B3B3]">Not signed in</span>
                <button
                  type="button"
                  onClick={() => navigate('/auth')}
                  className="min-h-[38px] rounded-full bg-[#090909] px-5 py-1.5 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                >
                  Sign In
                </button>
              </div>
            )}
          </div>
        </section>

        <section>
          <h2 className="font-display text-[13px] font-bold text-[#737373] dark:text-[#B3B3B3]">
            Downloads
          </h2>
          <div className="mt-2.5 divide-y divide-[#E5E5E5] overflow-hidden rounded-[26px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
            <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-display text-sm font-bold text-[#090909] dark:text-white">
                  Warn on metered connections
                </p>
                <p className="text-xs text-[#737373] dark:text-[#B3B3B3]">
                  Show a reminder before downloading large packages over cellular data
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.wifiOnlyHint}
                onChange={(e) => updateSettings({ wifiOnlyHint: e.target.checked })}
                className="h-5 w-5 shrink-0 accent-[#090909] dark:accent-white"
              />
            </label>
            <label className="flex cursor-pointer items-center justify-between gap-4 px-5 py-4">
              <div>
                <p className="font-display text-sm font-bold text-[#090909] dark:text-white">
                  Check for package updates
                </p>
                <p className="text-xs text-[#737373] dark:text-[#B3B3B3]">
                  Highlight UPDATE state when publishers release newer versions
                </p>
              </div>
              <input
                type="checkbox"
                checked={settings.autoCheckUpdates}
                onChange={(e) => updateSettings({ autoCheckUpdates: e.target.checked })}
                className="h-5 w-5 shrink-0 accent-[#090909] dark:accent-white"
              />
            </label>
            <button
              type="button"
              onClick={() => navigate('/downloads')}
              className="flex min-h-[56px] w-full items-center justify-between px-5 py-3 text-left font-display text-sm font-bold text-[#090909] hover:bg-[#EBEBEB] dark:text-white dark:hover:bg-[#1E1E1E]"
            >
              <span>View Download History</span>
              <span className="rounded-full bg-[#090909] px-3.5 py-1 text-xs font-bold text-white dark:bg-white dark:text-[#090909]">
                Open
              </span>
            </button>
          </div>
        </section>

        <section>
          <h2 className="font-display text-[13px] font-bold text-[#737373] dark:text-[#B3B3B3]">
            Privacy and Security
          </h2>
          <div className="mt-2.5 divide-y divide-[#E5E5E5] overflow-hidden rounded-[26px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
            <button
              type="button"
              onClick={() => navigate('/privacy-policy')}
              className="flex min-h-[56px] w-full items-center justify-between px-5 py-3 text-left font-display text-sm font-bold text-[#090909] hover:bg-[#EBEBEB] dark:text-white dark:hover:bg-[#1E1E1E]"
            >
              <span>Privacy Policy</span>
              <span className="rounded-full bg-white px-3.5 py-1 text-xs font-semibold text-[#090909] dark:bg-[#262626] dark:text-white">
                Read
              </span>
            </button>
            {currentUser && (
              <div className="px-5 py-4">
                {!deleteConfirm ? (
                  <button
                    type="button"
                    onClick={() => setDeleteConfirm(true)}
                    className="inline-flex min-h-[38px] items-center rounded-full border border-[#E5E5E5] bg-white px-4 text-xs font-bold text-[#090909] transition-colors hover:bg-[#090909] hover:text-white dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
                  >
                    Request Account Deletion
                  </button>
                ) : (
                  <div className="space-y-3">
                    <p className="text-xs text-[#737373] dark:text-[#B3B3B3]">
                      Confirm permanent removal of your account and synced library data?
                    </p>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={deleteCurrentAccount}
                        className="min-h-[38px] rounded-full bg-[#090909] px-4 py-1.5 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
                      >
                        Confirm Delete
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteConfirm(false)}
                        className="min-h-[38px] rounded-full bg-white px-4 py-1.5 text-xs font-semibold text-[#090909] dark:bg-[#262626] dark:text-white"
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

        <section>
          <h2 className="font-display text-[13px] font-bold text-[#737373] dark:text-[#B3B3B3]">
            About
          </h2>
          <div className="mt-2.5 divide-y divide-[#E5E5E5] overflow-hidden rounded-[26px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
            <div className="flex items-center justify-between px-5 py-4">
              <span className="font-display text-[14px] font-bold text-[#090909] dark:text-white">
                Cloud Store
              </span>
              <span className="font-mono-tabular rounded-full bg-[#EBEBEB] px-3 py-0.5 text-[12px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
                v1.0.0
              </span>
            </div>
            <button
              type="button"
              onClick={() => navigate('/terms-of-service')}
              className="flex min-h-[56px] w-full items-center justify-between px-5 py-3 text-left font-display text-[14px] font-bold text-[#090909] hover:bg-[#EBEBEB] dark:text-white dark:hover:bg-[#1E1E1E]"
            >
              <span>Terms of Service</span>
              <span className="rounded-full bg-white px-3.5 py-1 text-[12px] font-semibold text-[#090909] dark:bg-[#262626] dark:text-white">
                Read
              </span>
            </button>
            <button
              type="button"
              onClick={() => navigate('/contact')}
              className="flex min-h-[56px] w-full items-center justify-between px-5 py-3 text-left font-display text-[14px] font-bold text-[#090909] hover:bg-[#EBEBEB] dark:text-white dark:hover:bg-[#1E1E1E]"
            >
              <span>Contact &amp; Support</span>
              <span className="rounded-full bg-white px-3.5 py-1 text-[12px] font-semibold text-[#090909] dark:bg-[#262626] dark:text-white">
                View
              </span>
            </button>
          </div>
        </section>
      </main>
    </div>
  );
};
