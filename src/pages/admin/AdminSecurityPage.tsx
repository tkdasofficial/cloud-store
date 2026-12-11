import React, { useCallback, useEffect, useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminSecurityOverview } from '../../types/store';
import {
  AdminConfirmDialog,
  AdminErrorBanner,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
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
    <div className="space-y-5">
      <AdminPageHeader
        title="Admin & Security"
        subtitle="Authorized Admin identity, mandatory 8-digit OTP 2FA, and verified session controls."
      />

      {error && <AdminErrorBanner message={error} onRetry={loadSecurity} />}

      {/* Account & Mandatory 2FA Card */}
      <section className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#121212]">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[12px] font-semibold uppercase tracking-[0.06em] text-[#888888]">
              Authorized Admin
            </p>
            <AdminStatusBadge label="Role: Admin" emphasis="solid" />
          </div>
          <p className="mt-2 truncate text-[15px] font-semibold">
            {overview?.account.email || currentUser?.email}
          </p>
          <p className="mt-1 text-[12px] text-[#666666] dark:text-[#888888]">
            Strict separation enforced by database triggers and RLS. Regular users cannot access{' '}
            <span className="font-mono-tabular">/admin/*</span> or elevate roles.
          </p>
        </div>

        <div className="rounded-2xl border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#121212]">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-[12px] font-semibold uppercase tracking-[0.06em] text-[#888888]">
              <Lock className="h-3.5 w-3.5" />
              <span>Mandatory 2FA</span>
            </div>
            <AdminStatusBadge label="Always Enabled" emphasis="solid" />
          </div>
          <p className="mt-2 text-[14px] font-semibold">
            8-Digit Email OTP Verification Required
          </p>
          <p className="mt-1 text-[12px] text-[#666666] dark:text-[#888888]">
            Cannot be disabled. Codes expire after 5 minutes, are single-use, and are stored solely
            as HMAC hashes.
          </p>
        </div>
      </section>

      {loading ? (
        <AdminLoadingState label="Loading verified Admin sessions..." />
      ) : (
        overview && (
          <>
            {/* Verified Sessions */}
            <section className="rounded-2xl border border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#121212]">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E5E5] px-4 py-3.5 dark:border-[#242424]">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="h-4 w-4" />
                  <h2 className="text-[14px] font-semibold">Verified Admin Sessions</h2>
                </div>
                {activeNonCurrentCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeAll(true)}
                    className="inline-flex min-h-[36px] items-center gap-1.5 rounded-full bg-[#090909] px-3.5 text-[11px] font-semibold text-white dark:bg-white dark:text-[#090909]"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Revoke Other Sessions ({activeNonCurrentCount})</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424]">
                {overview.sessions.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[12px] text-[#888888]">
                    No verified sessions found.
                  </p>
                ) : (
                  overview.sessions.map((s) => (
                    <div
                      key={`${s.sessionRef}-${s.verifiedAt}`}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3"
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-mono-tabular text-[13px] font-semibold">
                            Session {s.sessionRef}
                          </span>
                          {s.isCurrent && <AdminStatusBadge label="current" emphasis="solid" />}
                          <AdminStatusBadge label={s.active ? 'active' : 'expired / revoked'} />
                        </div>
                        <p className="mt-0.5 font-mono-tabular text-[11px] text-[#888888]">
                          Verified: {formatShortDateTime(s.verifiedAt)} · Expires:{' '}
                          {formatShortDateTime(s.expiresAt)}
                        </p>
                      </div>

                      {s.active && !s.isCurrent && (
                        <button
                          type="button"
                          onClick={() => handleRevokeSession(s.sessionRef)}
                          className="min-h-[36px] rounded-full border border-[#E5E5E5] px-3.5 text-[11px] font-semibold hover:bg-[#F5F5F5] dark:border-[#2A2A2A]"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>
            </section>

            {/* Recent OTP Challenges */}
            <section className="rounded-2xl border border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#121212]">
              <div className="border-b border-[#E5E5E5] px-4 py-3.5 dark:border-[#242424]">
                <h2 className="text-[14px] font-semibold">Recent OTP Challenges</h2>
              </div>
              <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424]">
                {overview.challenges.length === 0 ? (
                  <p className="px-4 py-6 text-center text-[12px] text-[#888888]">
                    No OTP challenges recorded.
                  </p>
                ) : (
                  overview.challenges.slice(0, 8).map((ch) => (
                    <div
                      key={ch.id}
                      className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px]"
                    >
                      <div>
                        <p className="font-mono-tabular font-medium">
                          Challenge {ch.id.slice(0, 8)} · {ch.attempts}/{ch.maxAttempts} attempts
                        </p>
                        <p className="font-mono-tabular text-[11px] text-[#888888]">
                          Issued: {formatShortDateTime(ch.createdAt)}
                        </p>
                      </div>
                      <AdminStatusBadge label={ch.used ? 'consumed' : 'active'} />
                    </div>
                  ))
                )}
              </div>
            </section>
          </>
        )
      )}

      {/* Security Activity Logs */}
      <section className="rounded-2xl border border-[#E5E5E5] bg-white dark:border-[#242424] dark:bg-[#121212]">
        <div className="border-b border-[#E5E5E5] px-4 py-3.5 dark:border-[#242424]">
          <h2 className="text-[14px] font-semibold">Audit Log</h2>
        </div>
        <div className="divide-y divide-[#E5E5E5] dark:divide-[#242424]">
          {adminLogs.slice(0, 12).map((log) => (
            <div
              key={log.id}
              className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-[12px]"
            >
              <span className="truncate font-medium">
                {log.action} · {log.targetName}
              </span>
              <span className="font-mono-tabular shrink-0 text-[11px] text-[#888888]">
                {formatShortDateTime(log.timestamp)}
              </span>
            </div>
          ))}
        </div>
      </section>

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
