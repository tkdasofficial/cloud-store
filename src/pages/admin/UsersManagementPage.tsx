import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Shield, UserCheck, UserX } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AccountModerationStatus, AdminUserDirectoryItem } from '../../types/store';
import { formatPrice, toFiniteNumber } from '../../utils/catalog';
import {
  ADMIN_BTN_DANGER,
  ADMIN_BTN_PRIMARY,
  ADMIN_BTN_SUBTLE,
  ADMIN_INPUT_CLASS,
  ADMIN_SELECT_CLASS,
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
  AdminSurface,
  formatShortDate,
  formatShortDateTime,
} from './AdminShared';

interface UserActivityState {
  downloads: Array<{
    id: string;
    product_name: string;
    version: string;
    status: string;
    downloaded_at: string;
  }>;
  purchases: Array<{
    id: string;
    product_name: string;
    price_cents: number;
    receipt_code: string;
    payment_status?: string;
    purchased_at: string;
  }>;
  reviews: Array<{
    id: string;
    product_id: string;
    rating: number;
    title: string;
    status: string;
    created_at: string;
  }>;
  reports: Array<{
    id: string;
    product_name: string;
    reason: string;
    status: string;
    created_at: string;
  }>;
}

export const UsersManagementPage: React.FC = () => {
  const { refreshAdminLogs, showToast } = useStore();

  const [users, setUsers] = useState<AdminUserDirectoryItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | AccountModerationStatus>('all');
  const [roleFilter, setRoleFilter] = useState<'all' | 'user' | 'admin'>('all');

  const [selectedUser, setSelectedUser] = useState<AdminUserDirectoryItem | null>(null);
  const [activity, setActivity] = useState<UserActivityState | null>(null);
  const [activityError, setActivityError] = useState<string | null>(null);
  const [loadingActivity, setLoadingActivity] = useState(false);

  const [moderationAction, setModerationAction] = useState<{
    user: AdminUserDirectoryItem;
    nextStatus: AccountModerationStatus;
  } | null>(null);
  const [moderationReason, setModerationReason] = useState('');
  const [updatingStatus, setUpdatingStatus] = useState(false);

  const loadDirectory = useCallback(async () => {
    setLoading(true);
    setError(null);
    const res = await adminApi.listUsersDirectory();
    setLoading(false);
    if (!res.ok || !res.data) {
      setError(res.error || 'Could not load user directory.');
      return;
    }
    setUsers(res.data.users);
  }, []);

  useEffect(() => {
    loadDirectory();
  }, [loadDirectory]);

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((u) => u.status === 'active').length,
      moderated: users.filter((u) => u.status !== 'active').length,
      verified: users.filter((u) => u.verified).length,
    }),
    [users]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return users.filter((u) => {
      if (statusFilter !== 'all' && u.status !== statusFilter) return false;
      if (roleFilter !== 'all' && u.role !== roleFilter) return false;
      if (!q) return true;
      return (
        u.fullName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.id.toLowerCase().includes(q)
      );
    });
  }, [roleFilter, search, statusFilter, users]);

  const openUserDrawer = async (user: AdminUserDirectoryItem) => {
    setSelectedUser(user);
    setModerationReason('');
    setActivity(null);
    setActivityError(null);
    setLoadingActivity(true);
    const res = await adminApi.getUserActivity(user.id);
    setLoadingActivity(false);
    if (res.ok && res.data?.activity) {
      setActivity(res.data.activity);
    } else {
      setActivityError(res.error || 'Unable to load activity history for this account.');
    }
  };

  const handleConfirmModeration = async () => {
    if (!moderationAction) return;
    setUpdatingStatus(true);
    const res = await adminApi.updateUserStatus(
      moderationAction.user.id,
      moderationAction.nextStatus,
      moderationReason.trim()
    );
    setUpdatingStatus(false);

    if (!res.ok) {
      showToast(res.error || 'Failed to update account status.');
      return;
    }

    showToast(`${moderationAction.user.email} is now ${moderationAction.nextStatus}.`);
    setModerationAction(null);
    setModerationReason('');
    setSelectedUser(null);
    await Promise.all([loadDirectory(), refreshAdminLogs()]);
  };

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Users"
        subtitle="Member directory, verification status, and account moderation."
      />

      <AdminStatStrip
        columns={4}
        items={[
          { label: 'Total Accounts', value: stats.total, accent: 'blue' },
          { label: 'Active', value: stats.active, accent: 'emerald' },
          {
            label: 'Restricted / Suspended',
            value: stats.moderated,
            accent: stats.moderated > 0 ? 'amber' : undefined,
          },
          { label: 'Email Verified', value: stats.verified, accent: 'indigo' },
        ]}
      />

      {error && <AdminErrorBanner message={error} onRetry={loadDirectory} />}

      <AdminFilterBar
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search name or email..."
      >
        <select
          aria-label="Filter by account status"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | AccountModerationStatus)}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="all">All Status</option>
          <option value="active">Active</option>
          <option value="restricted">Restricted</option>
          <option value="suspended">Suspended</option>
        </select>
        <select
          aria-label="Filter by role"
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value as 'all' | 'user' | 'admin')}
          className={ADMIN_SELECT_CLASS}
        >
          <option value="all">All Roles</option>
          <option value="user">Regular Users</option>
          <option value="admin">Administrators</option>
        </select>
      </AdminFilterBar>

      {loading ? (
        <AdminLoadingState label="Loading registered accounts..." />
      ) : filtered.length === 0 ? (
        <AdminEmptyState
          title="No matching user accounts"
          description="Try clearing search filters or wait for member signups."
        />
      ) : (
        <AdminSurface>
          <div className="divide-y divide-black/[0.06] dark:divide-white/[0.08]">
            {filtered.map((user) => (
              <article
                key={user.id}
                className="flex flex-col gap-3 px-4 py-3.5 transition-colors hover:bg-black/[0.02] dark:hover:bg-white/[0.03] sm:flex-row sm:items-center sm:justify-between sm:px-5"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="font-display flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-[#0071E3]/10 text-[13.5px] font-bold text-[#0071E3] dark:bg-[#0A84FF]/18 dark:text-[#66B0FF]">
                    {(user.fullName || user.email || '?').slice(0, 1).toUpperCase()}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <h2 className="truncate text-[14px] font-bold tracking-[-0.01em] text-[#1D1D1F] dark:text-[#F5F5F7]">
                        {user.fullName}
                      </h2>
                      {user.role === 'admin' && <AdminStatusBadge label="admin" emphasis="solid" />}
                      {user.status !== 'active' && (
                        <AdminStatusBadge label={user.status} emphasis="solid" />
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                      {user.email}
                      {user.verified ? ' · Verified' : ''} ·{' '}
                      <span className="font-mono-tabular">
                        Joined {formatShortDate(user.createdAt)} ·{' '}
                        {toFiniteNumber(user.downloadCount, 0)} dl ·{' '}
                        {toFiniteNumber(user.purchaseCount, 0)} orders (
                        {formatPrice(toFiniteNumber(user.totalSpentCents, 0))})
                      </span>
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => openUserDrawer(user)}
                  className={`${ADMIN_BTN_SUBTLE} min-h-[36px] px-4`}
                >
                  Inspect
                </button>
              </article>
            ))}
          </div>
        </AdminSurface>
      )}

      {/* User Account & Activity Drawer */}
      <AdminDrawerModal
        open={Boolean(selectedUser)}
        title={selectedUser?.fullName || ''}
        subtitle={selectedUser?.email}
        onClose={() => setSelectedUser(null)}
        maxWidthClass="sm:max-w-xl"
      >
        {selectedUser && (
          <div className="space-y-5">
            <div className="grid grid-cols-2 gap-4 border-b border-black/[0.06] pb-4 text-[12.5px] dark:border-white/[0.08]">
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Role</p>
                <p className="mt-0.5 font-bold capitalize text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {selectedUser.role}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Account Status</p>
                <div className="mt-0.5">
                  <AdminStatusBadge label={selectedUser.status} emphasis="solid" />
                </div>
              </div>
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Registered</p>
                <p className="font-mono-tabular mt-0.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {formatShortDate(selectedUser.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">Last Sign-In</p>
                <p className="font-mono-tabular mt-0.5 text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {formatShortDateTime(selectedUser.lastSignInAt)}
                </p>
              </div>
            </div>

            {selectedUser.statusReason && (
              <div className="rounded-2xl bg-[#F5F5F7] p-3.5 text-[12.5px] text-[#1D1D1F] dark:bg-[#2C2C2E] dark:text-[#F5F5F7]">
                <span className="font-semibold">Status Note:</span> {selectedUser.statusReason}
              </div>
            )}

            {/* Moderation Controls (non-admin only) */}
            {selectedUser.role === 'admin' ? (
              <div className="flex items-center gap-2.5 rounded-2xl bg-[#0071E3]/[0.07] p-3.5 text-[12.5px] font-medium text-[#0071E3] dark:bg-[#0A84FF]/15 dark:text-[#66B0FF]">
                <Shield className="h-4 w-4 shrink-0" />
                <span>
                  Authorized Administrator accounts are protected and cannot be modified here.
                </span>
              </div>
            ) : (
              <div className="space-y-3 border-b border-black/[0.06] pb-5 dark:border-white/[0.08]">
                <p className="text-[12.5px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  Account Status Actions
                </p>
                <input
                  type="text"
                  value={moderationReason}
                  onChange={(e) => setModerationReason(e.target.value)}
                  placeholder="Optional moderation reason (logged)..."
                  className={ADMIN_INPUT_CLASS}
                />
                <div className="flex flex-wrap gap-2">
                  {selectedUser.status !== 'active' && (
                    <button
                      type="button"
                      onClick={() =>
                        setModerationAction({ user: selectedUser, nextStatus: 'active' })
                      }
                      className={ADMIN_BTN_PRIMARY}
                    >
                      <UserCheck className="h-3.5 w-3.5" />
                      <span>Reactivate</span>
                    </button>
                  )}
                  {selectedUser.status !== 'restricted' && (
                    <button
                      type="button"
                      onClick={() =>
                        setModerationAction({ user: selectedUser, nextStatus: 'restricted' })
                      }
                      className={ADMIN_BTN_SUBTLE}
                    >
                      Restrict
                    </button>
                  )}
                  {selectedUser.status !== 'suspended' && (
                    <button
                      type="button"
                      onClick={() =>
                        setModerationAction({ user: selectedUser, nextStatus: 'suspended' })
                      }
                      className={ADMIN_BTN_DANGER}
                    >
                      <UserX className="h-3.5 w-3.5" />
                      <span>Suspend Account</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Activity History */}
            <div className="space-y-4">
              <p className="text-[12.5px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                Recent Activity
              </p>
              {loadingActivity ? (
                <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  Loading user history...
                </p>
              ) : activityError ? (
                <p className="rounded-xl bg-[#EF4444]/10 px-3.5 py-2.5 text-[12.5px] font-medium text-[#DC2626] dark:bg-[#EF4444]/18 dark:text-[#FCA5A5]">
                  {activityError}
                </p>
              ) : !activity ? (
                <p className="text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  No activity loaded.
                </p>
              ) : (
                <div className="space-y-4">
                  <div>
                    <p className="text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                      Downloads ({activity.downloads.length})
                    </p>
                    {activity.downloads.length === 0 ? (
                      <p className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                        No downloads yet.
                      </p>
                    ) : (
                      <div className="mt-1.5 divide-y divide-black/[0.06] rounded-2xl border border-black/[0.08] bg-[#F5F5F7]/50 dark:divide-white/[0.08] dark:border-white/[0.1] dark:bg-[#2C2C2E]/50">
                        {activity.downloads.slice(0, 5).map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between px-4 py-2.5 text-[12.5px]"
                          >
                            <span className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {d.product_name} (v{d.version})
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[11.5px] text-[#6E6E73] dark:text-[#98989D]">
                              {formatShortDate(d.downloaded_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                      Orders ({activity.purchases.length})
                    </p>
                    {activity.purchases.length === 0 ? (
                      <p className="mt-1 text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                        No orders recorded.
                      </p>
                    ) : (
                      <div className="mt-1.5 divide-y divide-black/[0.06] rounded-2xl border border-black/[0.08] bg-[#F5F5F7]/50 dark:divide-white/[0.08] dark:border-white/[0.1] dark:bg-[#2C2C2E]/50">
                        {activity.purchases.slice(0, 5).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between px-4 py-2.5 text-[12.5px]"
                          >
                            <span className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {p.product_name} · {p.receipt_code}
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[11.5px] font-bold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {formatPrice(toFiniteNumber(p.price_cents, 0))}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {activity.reviews.length > 0 && (
                    <div>
                      <p className="text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                        Reviews ({activity.reviews.length})
                      </p>
                      <div className="mt-1.5 divide-y divide-black/[0.06] rounded-2xl border border-black/[0.08] bg-[#F5F5F7]/50 dark:divide-white/[0.08] dark:border-white/[0.1] dark:bg-[#2C2C2E]/50">
                        {activity.reviews.slice(0, 5).map((r) => (
                          <div
                            key={r.id}
                            className="flex items-center justify-between gap-2 px-4 py-2.5 text-[12.5px]"
                          >
                            <span className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {r.title || 'Review'} · {r.rating}/5
                            </span>
                            <AdminStatusBadge label={r.status} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {activity.reports.length > 0 && (
                    <div>
                      <p className="text-[11.5px] font-semibold text-[#6E6E73] dark:text-[#98989D]">
                        Reports ({activity.reports.length})
                      </p>
                      <div className="mt-1.5 divide-y divide-black/[0.06] rounded-2xl border border-black/[0.08] bg-[#F5F5F7]/50 dark:divide-white/[0.08] dark:border-white/[0.1] dark:bg-[#2C2C2E]/50">
                        {activity.reports.slice(0, 5).map((rep) => (
                          <div
                            key={rep.id}
                            className="flex items-center justify-between gap-2 px-4 py-2.5 text-[12.5px]"
                          >
                            <span className="truncate font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                              {rep.product_name} · {rep.reason}
                            </span>
                            <AdminStatusBadge label={rep.status} />
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </AdminDrawerModal>

      <AdminConfirmDialog
        open={Boolean(moderationAction)}
        title={`Set account to ${moderationAction?.nextStatus}?`}
        description={
          moderationAction?.nextStatus === 'suspended'
            ? `Suspending ${moderationAction.user.email} immediately signs them out and blocks new logins until reactivated.`
            : `Updates ${moderationAction?.user.email} account status to ${moderationAction?.nextStatus}.`
        }
        confirmLabel="Apply Status"
        tone={moderationAction?.nextStatus === 'suspended' ? 'danger' : 'primary'}
        busy={updatingStatus}
        onCancel={() => setModerationAction(null)}
        onConfirm={handleConfirmModeration}
      />
    </div>
  );
};
