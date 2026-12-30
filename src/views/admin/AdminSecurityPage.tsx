import React, { useCallback, useEffect, useState } from 'react';
import { Lock, LogOut, RefreshCw, ShieldCheck, UserCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AdminSecurityOverview } from '../../types/store';
import {
  ADMIN_BTN_DANGER,
  ADMIN_ICON_BTN,
  AdminConfirmDialog,
  AdminErrorBanner,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatusBadge,
  AdminStudioBadge,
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
  const [revokingRef, setRevokingRef] = useState<string | null>(null);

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
    if (revokingRef) return;
    setRevokingRef(sessionRef);
    const res = await adminApi.revokeSessionByRef(sessionRef);
    setRevokingRef(null);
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
        subtitle="Verified 2FA sessions, OTP challenges, and administrative activity."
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
        <div className="grid grid-cols-1 divide-y divide-black/[0.06] sm:grid-cols-2 sm:divide-x sm:divide-y-0 dark:divide-white/[0.08]">
          <div className="flex items-center gap-3.5 px-5 py-4">
            <AdminStudioBadge gradient="from-[#0071E3] to-[#2563EB]">
              <UserCheck className="h-4 w-4" />
            </AdminStudioBadge>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Authorized Admin
                </p>
                <AdminStatusBadge label="Admin" emphasis="solid" />
              </div>
              <p className="mt-1 truncate text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                {overview?.account.email || currentUser?.email || '—'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3.5 px-5 py-4">
            <AdminStudioBadge gradient="from-[#10B981] to-[#059669]">
              <Lock className="h-4 w-4" />
            </AdminStudioBadge>
            <div className="min-w-0 flex-1">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11.5px] font-medium text-[#6E6E73] dark:text-[#98989D]">
                  Two-Factor Auth
                </p>
                <AdminStatusBadge label="Enforced" emphasis="solid" />
              </div>
              <p className="font-mono-tabular mt-1 truncate text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                8-Digit Email OTP · 5 min TTL
              </p>
            </div>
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
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
                <div className="flex items-center gap-2.5">
                  <ShieldCheck className="h-4 w-4 text-[#0B8F5F] dark:text-[#30D158]" />
                  <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Verified Admin Sessions
                  </h2>
                  <span className="font-mono-tabular text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                    ({overview.sessions.length})
                  </span>
                </div>
                {activeNonCurrentCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setConfirmRevokeAll(true)}
                    className={ADMIN_BTN_DANGER}
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Revoke Other Sessions ({activeNonCurrentCount})</span>
                  </button>
                )}
              </div>

              <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                {overview.sessions.length === 0 ? (
                  <p className="px-5 py-8 text-center text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                    No verified sessions found.
                  </p>
                ) : (
                  overview.sessions.map((s) => (
                    <div
                      key={`${s.sessionRef}-${s.verifiedAt}`}
                      className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03]"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-mono-tabular text-[13.5px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            Session {s.sessionRef}
                          </span>
                          {s.isCurrent && <AdminStatusBadge label="current" emphasis="solid" />}
                          <AdminStatusBadge label={s.active ? 'active' : 'revoked'} />
                        </div>
                        <p className="font-mono-tabular mt-0.5 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                          Verified {formatShortDateTime(s.verifiedAt)} · Expires{' '}
                          {formatShortDateTime(s.expiresAt)}
                        </p>
                      </div>

                      {s.active && !s.isCurrent && (
                        <button
                          type="button"
                          disabled={revokingRef !== null}
                          onClick={() => handleRevokeSession(s.sessionRef)}
                          className={`${ADMIN_BTN_DANGER} min-h-[34px] px-4`}
                        >
                          {revokingRef === s.sessionRef ? 'Revoking...' : 'Revoke'}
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
                <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
                  <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Recent OTP Challenges
                  </h2>
                  <span className="font-mono-tabular text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                    {Math.min(overview.challenges.length, 8)} shown
                  </span>
                </div>
                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {overview.challenges.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                      No OTP challenges recorded.
                    </p>
                  ) : (
                    overview.challenges.slice(0, 8).map((ch) => (
                      <div
                        key={ch.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 text-[12.5px]"
                      >
                        <div className="min-w-0">
                          <p className="font-mono-tabular truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                            Challenge {ch.id.slice(0, 8)} · {ch.attempts}/{ch.maxAttempts} attempts
                          </p>
                          <p className="font-mono-tabular mt-0.5 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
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
                <div className="flex items-center justify-between border-b border-black/[0.06] px-5 py-4 dark:border-white/[0.08]">
                  <h2 className="font-display text-[15px] font-bold tracking-[-0.015em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                    Audit Log
                  </h2>
                  <span className="font-mono-tabular text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                    {Math.min(adminLogs.length, 12)} entries
                  </span>
                </div>
                <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
                  {adminLogs.length === 0 ? (
                    <p className="px-5 py-8 text-center text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                      No recent administrative actions logged.
                    </p>
                  ) : (
                    adminLogs.slice(0, 12).map((log) => (
                      <div
                        key={log.id}
                        className="flex items-center justify-between gap-3 px-5 py-3.5 text-[12.5px]"
                      >
                        <span className="min-w-0 truncate font-medium text-[#1D1D1F] dark:text-[#F5F5F7]">
                          <span className="font-semibold">{log.action}</span> · {log.targetName}
                        </span>
                        <span className="font-mono-tabular shrink-0 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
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
        tone="danger"
        busy={revoking}
        onCancel={() => setConfirmRevokeAll(false)}
        onConfirm={handleRevokeOthers}
      />
    </div>
  );
};
