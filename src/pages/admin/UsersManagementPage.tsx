import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Shield, UserCheck, UserX } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { adminApi } from '../../services/adminApi';
import type { AccountModerationStatus, AdminUserDirectoryItem } from '../../types/store';
import { formatPrice } from '../../utils/catalog';
import {
  AdminConfirmDialog,
  AdminDrawerModal,
  AdminEmptyState,
  AdminErrorBanner,
  AdminFilterBar,
  AdminLoadingState,
  AdminPageHeader,
  AdminStatStrip,
  AdminStatusBadge,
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
    setActivity(null);
    setLoadingActivity(true);
    const res = await adminApi.getUserActivity(user.id);
    setLoadingActivity(false);
    if (res.ok && res.data?.activity) {
      setActivity(res.data.activity);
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

    showToast(
      `${moderationAction.user.email} is now ${moderationAction.nextStatus}.`
    );
    setModerationAction(null);
    setModerationReason('');
    setSelectedUser(null);
    await Promise.all([loadDirectory(), refreshAdminLogs()]);
  };

  return (
    <div className="space-y-5">
      <AdminPageHeader
        title="Users"
        subtitle="Inspect registered member accounts, download activity, and enforce account restrictions."
      />

      <AdminStatStrip
        columns={4}
        items={[
          { label: 'Total Accounts', value: stats.total },
          { label: 'Active', value: stats.active },
          { label: 'Restricted / Suspended', value: stats.moderated },
          { label: 'Email Verified', value: stats.verified },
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
          className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white"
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
          className="min-h-[40px] rounded-full border border-[#E5E5E5] bg-white px-4 text-[12px] font-semibold text-[#090909] dark:border-[#2E2E2E] dark:bg-[#141414] dark:text-white"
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
        <div className="space-y-2.5">
          {filtered.map((user) => (
            <article
              key={user.id}
              className="flex flex-col gap-3 rounded-[22px] border border-[#E5E5E5] bg-white p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-1.5">
                  <h2 className="truncate text-[14px] font-bold text-[#090909] dark:text-white">{user.fullName}</h2>
                  {user.role === 'admin' && <AdminStatusBadge label="admin" emphasis="solid" />}
                  <AdminStatusBadge
                    label={user.status}
                    emphasis={user.status === 'active' ? 'subtle' : 'solid'}
                  />
                  {user.verified && <AdminStatusBadge label="verified" />}
                </div>
                <p className="mt-0.5 truncate text-[12px] text-[#737373] dark:text-[#808080]">
                  {user.email}
                </p>
                <p className="font-mono-tabular mt-0.5 text-[11px] text-[#737373] dark:text-[#808080]">
                  Joined {formatShortDate(user.createdAt)} · {user.downloadCount} downloads ·{' '}
                  {user.purchaseCount} orders ({formatPrice(user.totalSpentCents)})
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-1.5 sm:shrink-0">
                <button
                  type="button"
                  onClick={() => openUserDrawer(user)}
                  className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
                >
                  Inspect Activity
                </button>
              </div>
            </article>
          ))}
        </div>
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
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-[20px] bg-[#F5F5F5] p-4 text-[12px] dark:bg-[#1E1E1E]">
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Role</p>
                <p className="mt-0.5 font-bold capitalize text-[#090909] dark:text-white">{selectedUser.role}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Account Status</p>
                <p className="mt-0.5 font-bold capitalize text-[#090909] dark:text-white">{selectedUser.status}</p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Registered</p>
                <p className="font-mono-tabular mt-0.5 text-[#090909] dark:text-white">
                  {formatShortDate(selectedUser.createdAt)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#737373] dark:text-[#808080]">Last Sign-In</p>
                <p className="font-mono-tabular mt-0.5 text-[#090909] dark:text-white">
                  {formatShortDateTime(selectedUser.lastSignInAt)}
                </p>
              </div>
            </div>

            {selectedUser.statusReason && (
              <div className="rounded-[18px] border border-[#E5E5E5] bg-[#F5F5F5] p-3 text-[12px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white">
                <span className="font-bold">Status Note:</span> {selectedUser.statusReason}
              </div>
            )}

            {/* Moderation Controls (non-admin only) */}
            {selectedUser.role === 'admin' ? (
              <div className="flex items-center gap-2 rounded-[18px] border border-[#E5E5E5] bg-[#F5F5F5] p-3.5 text-[12px] font-medium text-[#090909] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white">
                <Shield className="h-4 w-4 shrink-0" />
                <span>
                  Authorized Administrator accounts are protected and cannot be modified here.
                </span>
              </div>
            ) : (
              <div className="space-y-2.5 rounded-[20px] border border-[#E5E5E5] p-4 dark:border-[#2E2E2E]">
                <p className="text-[12px] font-bold text-[#090909] dark:text-white">Account Status Actions</p>
                <input
                  type="text"
                  value={moderationReason}
                  onChange={(e) => setModerationReason(e.target.value)}
                  placeholder="Optional moderation reason (logged)..."
                  className="min-h-[40px] w-full rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-3.5 text-[12px] text-[#090909] dark:border-[#2E2E2E] dark:bg-[#090909] dark:text-white"
                />
                <div className="flex flex-wrap gap-2 pt-1">
                  {selectedUser.status !== 'active' && (
                    <button
                      type="button"
                      onClick={() =>
                        setModerationAction({ user: selectedUser, nextStatus: 'active' })
                      }
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full bg-[#090909] px-4 text-[12px] font-semibold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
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
                      className="min-h-[38px] rounded-full bg-[#F5F5F5] px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:bg-[#262626] dark:text-white dark:hover:bg-[#333333]"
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
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-full border border-[#090909] bg-white px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] dark:border-white dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
                    >
                      <UserX className="h-3.5 w-3.5" />
                      <span>Suspend Account</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Activity History */}
            <div>
              <p className="text-[12px] font-bold text-[#090909] dark:text-white">Recent Activity</p>
              {loadingActivity ? (
                <p className="mt-2 text-[12px] text-[#737373] dark:text-[#808080]">
                  Loading user history...
                </p>
              ) : !activity ? (
                <p className="mt-2 text-[12px] text-[#737373] dark:text-[#808080]">
                  No activity loaded.
                </p>
              ) : (
                <div className="mt-2 space-y-3">
                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#737373] dark:text-[#808080]">
                      Downloads ({activity.downloads.length})
                    </p>
                    {activity.downloads.length === 0 ? (
                      <p className="mt-1 text-[12px] text-[#737373] dark:text-[#808080]">
                        No downloads yet.
                      </p>
                    ) : (
                      <div className="mt-1 space-y-1">
                        {activity.downloads.slice(0, 5).map((d) => (
                          <div
                            key={d.id}
                            className="flex items-center justify-between rounded-full bg-[#F5F5F5] px-4 py-2 text-[12px] dark:bg-[#1E1E1E]"
                          >
                            <span className="truncate font-semibold text-[#090909] dark:text-white">
                              {d.product_name} (v{d.version})
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[11px] text-[#737373] dark:text-[#808080]">
                              {formatShortDate(d.downloaded_at)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <p className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#737373] dark:text-[#808080]">
                      Orders ({activity.purchases.length})
                    </p>
                    {activity.purchases.length === 0 ? (
                      <p className="mt-1 text-[12px] text-[#737373] dark:text-[#808080]">
                        No orders recorded.
                      </p>
                    ) : (
                      <div className="mt-1 space-y-1">
                        {activity.purchases.slice(0, 5).map((p) => (
                          <div
                            key={p.id}
                            className="flex items-center justify-between rounded-full bg-[#F5F5F5] px-4 py-2 text-[12px] dark:bg-[#1E1E1E]"
                          >
                            <span className="truncate font-semibold text-[#090909] dark:text-white">
                              {p.product_name} · {p.receipt_code}
                            </span>
                            <span className="font-mono-tabular shrink-0 text-[11px] font-bold text-[#090909] dark:text-white">
                              {formatPrice(p.price_cents)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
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
        busy={updatingStatus}
        onCancel={() => setModerationAction(null)}
        onConfirm={handleConfirmModeration}
      />
    </div>
  );
};
