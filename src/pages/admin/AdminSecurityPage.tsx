import React, { useCallback, useEffect, useState } from 'react';
import { Lock, LogOut, RefreshCw, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminSecurityOverview } from '../../types/store';
import {
  ADMIN_BTN_SECONDARY,
  ADMIN_ICON_BTN,
  AdminConfirmDialog,
  AdminErrorBanner,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminSurface,
  formatShortDateTime,
} from './AdminShared';

export const AdminSecurityPage: React.FC = () => {
  const { currentUser, adminLogs, refreshAdminLogs, showToast } = useStore();

  const [overview, setOverview] = useState<AdminSecurityOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [confirmRevokeAll, setConfirmRevokeAll] = useState(false);
  const [revoking, setRevoking] = useState(false);

  const loadSecurity = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.listSecurityOverview();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Unable to inspect Admin security overview.');
      return;
    }
    setOverview(res.data);
  }, []);

  useEffect(() => {
    loadSecurity();
  }, [loadSecurity]);

  const handleRevokeOthers = async () => {
    setRevoking(true);
    const res = await adminApi.revokeOtherSessions();
    setRevoking(false);
    if (!res.ok) {
      showToast(res.error || 'Could not revoke other sessions.');
      return;
    }
    setConfirmRevokeAll(false);
    showToast('Revoked all other Admin 2FA sessions.');
    await Promise.all([loadSecurity(), refreshAdminLogs()]);
  };

  const handleRevokeSession = async (sessionRef: string) => {
    const res = await adminApi.revokeSessionByRef(sessionRef);
    if (!res.ok) {
      showToast(res.error || 'Failed to revoke session.');
      return;
    }
    showToast(`Revoked session ${sessionRef}.`);
    await Promise.all([loadSecurity(), refreshAdminLogs()]);
  };

  const activeNonCurrentCount =
    overview?.sessions.filter((s) => s.active && !s.isCurrent).length ?? 0;

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Admin & Security"
        subtitle="Verified 2FA sessions, OTP challenges, and administrative activity"
        action={
          <button
            type="button"
            onClick={loadSecurity}
            disabled={loading}
            aria-label="Refresh security overview"
            title="Refresh security overview"
            className={ADMIN_ICON_BTN}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          </button>
        }
      />

      {error && <AdminErrorBanner message={error} onRetry={loadSecurity} />}

      {/* Account & Mandatory 2FA Ribbon */}
      <AdminSurface>
        <div className="grid grid-cols-1 divide-y divide-[#E5E5E5] sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-[#242424]">
          <div className="px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] font-medium text-[#737373] dark:text-[#8A8A8A]">
                Authorized Admin
              </p>
              <AdminStatusBadge label="Admin" emphasis="solid" />
            </div>
            <p className="mt-1.5 truncate text-[15px] font-bold text-[#090909] dark:text-white">
              {overview?.account.email || currentUser?.email || '—'}
            </p>
          </div>

          <div className="px-5 py-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-[#737373] dark:text-[#8A8A8A]">
                <Lock className="h-3.5 w-3.5" />
                <span>Two-Factor Auth</span>
              </div>
              <AdminStatusBadge label="Enforced" emphasis="solid" />
            </div>
            <p className="font-mono-tabular mt-1.5 text-[15px] font-bold text-[#090909] dark:text-white">
              8-Digit Email OTP · 5 min TTL
            </p>
          </div>
        </div>
      </AdminSurface>

      {loading ? (
        <AdminLoadingState label="Loading verified Admin sessions..." />
      ) : (
        overview && (
          <>
            {/* Verified Sessions */}
            <AdminSurface>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4 text-[#090909] dark:text-white" />
                  <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
                    Verified Admin Sessions
                  </h2>
                  <span className="font-mono-tabular text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                    ({overview.sessions.length})
                  </span>
                </div>
                {activeNonCurrentCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeAll(true)}
                    className={ADMIN_BTN_SECONDARY}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Revoke Other Sessions ({activeNonCurrentCount})</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
                {overview.sessions.length === 0 ? (
                  <p className="px-5 py-8 text-center text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                    No verified sessions found.
                  </p>
                ) : (
                  overview.sessions.map((s) => (
                    <div
                      key={`${s.sessionRef}-${s.verifiedAt}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-[#FAFAFA] dark:hover:bg-[#171717]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono-tabular text-[13px] font-bold text-[#090909] dark:text-white">
                            Session {s.sessionRef}
                          </span>
                          {s.isCurrent && <AdminStatusBadge label="current" emphasis="solid" />}
                          <AdminStatusBadge label={s.active ? 'active' : 'revoked'} />
                        </div>
                        <p className="font-mono-tabular mt-0.5 text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                          Verified {formatShortDateTime(s.verifiedAt)} · Expires{' '}
                          {formatShortDateTime(s.expiresAt)}
                        </p>
                      </div>

                      {s.active && !s.isCurrent && (
                        <button
                          type="button"
                          onClick={() => handleRevokeSession(s.sessionRef)}
                          className={ADMIN_BTN_SECONDARY}
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </AdminSurface>

            {/* OTP Challenges & Audit Log Side-by-Side */}
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
              <AdminSurface>
                <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
                  <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
                    Recent OTP Challenges
                  </h2>
                  <span className="font-mono-tabular text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                    {Math.min(overview.challenges.length, 8)} shown
                  </span>
                </div>
                <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
                  {overview.challenges.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                      No OTP challenges recorded.
                    </p>
                  ) : (
                    overview.challenges.slice(0, 8).map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 text-[12px]"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tabular truncate font-semibold text-[#090909] dark:text-white">
                            Challenge {ch.id.slice(0, 8)} · {ch.attempts}/{ch.maxAttempts} attempts
                          </p>
                          <p className="font-mono-tabular mt-0.5 text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                            Issued {formatShortDateTime(ch.createdAt)}
                          </p>
                        </div>
                        <AdminStatusBadge label={ch.used ? 'consumed' : 'active'} />
                      </div>
                    ))
                  )}
                </div>
              </AdminSurface>

              <AdminSurface>
                <div className="flex items-center justify-between border-b border-[#E5E5E5] px-5 py-4 dark:border-[#242424]">
                  <h2 className="font-display text-[15px] font-bold text-[#090909] dark:text-white">
                    Audit Log
                  </h2>
                  <span className="font-mono-tabular text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                    {Math.min(adminLogs.length, 12)} entries
                  </span>
                </div>
                <div className="divide-y divide-[#F0F0F0] dark:divide-[#1F1F1F]">
                  {adminLogs.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[12px] text-[#737373] dark:text-[#8A8A8A]">
                      No recent administrative actions logged.
                    </p>
                  ) : (
                    adminLogs.slice(0, 12).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 text-[12px]"
                      >
                        <span className="min-w-0 truncate font-medium text-[#090909] dark:text-white">
                          <span className="font-semibold">{log.action}</span> · {log.targetName}
                        </span>
                        <span className="font-mono-tabular shrink-0 text-[11px] text-[#737373] dark:text-[#8A8A8A]">
                          {formatShortDateTime(log.timestamp)}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </AdminSurface>
            </div>
          </>
        )
      )}

      <AdminConfirmDialog
        open={confirmRevokeAll}
        title="Revoke all other Admin sessions?"
        description="Immediately invalidates every other verified 2FA Admin session while keeping your current session signed in."
        confirmLabel="Revoke Sessions"
        busy={revoking}
        onCancel={() => setConfirmRevokeAll(false)}
        onConfirm={handleRevokeOthers}
      />
    </div>
  );
};
