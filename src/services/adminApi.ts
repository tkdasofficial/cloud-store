import { SUPABASE_LINK_CONFIG, supabase } from '../../supabase/config/index.ts';
import type {
  AdminCategoryItem,
  AdminOrderRecord,
  AdminSecurityOverview,
  AdminUserDirectoryItem,
  DriveAuditSnapshot,
  ProductCategory,
  ProductMediaItem,
  ProductReportItem,
  ProductReviewItem,
  ProductVersionRecord,
  StoreCollection,
  StoreSystemConfig,
  SystemHealthStatus,
} from '../types/store';

export interface AdminApiResult<T = Record<string, unknown>> {
  ok: boolean;
  error?: string;
  data?: T;
}

async function getAdminBearerToken(): Promise<string | null> {
  const { data } = await supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

export async function invokeDriveAdmin<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<AdminApiResult<T>> {
  const token = await getAdminBearerToken();
  if (!token) {
    return { ok: false, error: 'Verified Administrator session required.' };
  }

  try {
    const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/drive-admin`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_LINK_CONFIG.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, ...payload }),
    });
    const json = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
    if (!res.ok || json.ok === false) {
      return {
        ok: false,
        error: json.error || `Request failed (${res.status})`,
      };
    }
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Unable to reach backend Admin service.' };
  }
}

export async function invokeAdminSecurityApi<T = Record<string, unknown>>(
  action: string,
  payload: Record<string, unknown> = {}
): Promise<AdminApiResult<T>> {
  const token = await getAdminBearerToken();
  if (!token) {
    return { ok: false, error: 'Verified Administrator session required.' };
  }

  try {
    const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/admin-auth-otp`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: SUPABASE_LINK_CONFIG.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ action, ...payload }),
    });
    const json = (await res.json().catch(() => ({}))) as T & { ok?: boolean; error?: string };
    if (!res.ok || json.ok === false) {
      return {
        ok: false,
        error: json.error || `Security request failed (${res.status})`,
      };
    }
    return { ok: true, data: json };
  } catch {
    return { ok: false, error: 'Unable to reach Admin Security service.' };
  }
}

export async function uploadCollectionHeroToDrive(
  collectionId: string,
  file: File
): Promise<AdminApiResult<{ mediaUrl: string; mediaId: string }>> {
  const token = await getAdminBearerToken();
  if (!token) {
    return { ok: false, error: 'Verified Administrator session required.' };
  }

  try {
    const fd = new FormData();
    fd.append('action', 'upload_media');
    fd.append('mediaType', 'collection_hero');
    fd.append('collectionId', collectionId);
    fd.append('file', file);

    const res = await fetch(`${SUPABASE_LINK_CONFIG.url}/functions/v1/drive-admin`, {
      method: 'POST',
      headers: {
        apikey: SUPABASE_LINK_CONFIG.anonKey,
        Authorization: `Bearer ${token}`,
      },
      body: fd,
    });
    const json = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      error?: string;
      mediaUrl?: string;
      mediaId?: string;
    };
    if (!res.ok || json.ok === false || !json.mediaUrl) {
      return { ok: false, error: json.error || 'Failed to upload collection artwork.' };
    }
    return {
      ok: true,
      data: {
        mediaUrl: json.mediaUrl,
        mediaId: json.mediaId ?? '',
      },
    };
  } catch {
    return { ok: false, error: 'Network error uploading collection artwork.' };
  }
}

export const adminApi = {
  // Categories
  listCategories: () =>
    invokeDriveAdmin<{ categories: AdminCategoryItem[] }>('list_categories'),
  createCategory: (productType: ProductCategory, name: string) =>
    invokeDriveAdmin<{ categoryId: string; driveFolderId: string; normalizedName: string }>(
      'ensure_category',
      { productType, name }
    ),
  updateCategory: (payload: {
    categoryId: string;
    name: string;
    productType: ProductCategory;
    description: string;
    displayOrder: number;
    isVisible: boolean;
  }) => invokeDriveAdmin<{ categoryId: string }>('update_category', payload),
  deleteCategory: (categoryId: string) =>
    invokeDriveAdmin<{ categoryId: string }>('delete_category', { categoryId }),

  // Collections
  saveCollection: (collection: Partial<StoreCollection>, productIds?: string[]) =>
    invokeDriveAdmin<{ collectionId: string }>('save_collection', {
      collection,
      productIds,
    }),
  reorderCollections: (orderedIds: string[]) =>
    invokeDriveAdmin('reorder_collections', { orderedIds }),
  deleteCollection: (collectionId: string) =>
    invokeDriveAdmin<{ collectionId: string }>('delete_collection', { collectionId }),

  // Files, Media & Releases
  listFilesOverview: () =>
    invokeDriveAdmin<{
      media: ProductMediaItem[];
      versions: ProductVersionRecord[];
      audits: DriveAuditSnapshot[];
    }>('list_files_overview'),
  verifySingleFile: (driveFileId: string) =>
    invokeDriveAdmin<{
      exists: boolean;
      meta: {
        id: string;
        name: string;
        mimeType: string;
        size?: string;
        md5Checksum?: string;
        modifiedTime?: string;
      } | null;
    }>('verify_single_file', { driveFileId }),
  updateVersion: (payload: {
    versionId: string;
    releaseNotes?: string;
    releaseDate?: string;
    status?: 'published' | 'unpublished' | 'archived';
    isCurrent?: boolean;
  }) => invokeDriveAdmin<{ versionId: string }>('update_version', payload),

  // Users
  listUsersDirectory: () =>
    invokeDriveAdmin<{ users: AdminUserDirectoryItem[] }>('list_users_directory'),
  getUserActivity: (userId: string) =>
    invokeDriveAdmin<{
      activity: {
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
      };
    }>('get_user_activity', { userId }),
  updateUserStatus: (userId: string, status: 'active' | 'restricted' | 'suspended', reason: string) =>
    invokeDriveAdmin('update_user_status', { userId, status, reason }),

  // Orders & Refunds
  listOrders: () =>
    invokeDriveAdmin<{ orders: AdminOrderRecord[] }>('list_orders'),
  refundOrder: (orderId: string, reason: string) =>
    invokeDriveAdmin('refund_order', { orderId, reason }),

  // Moderation
  listModerationData: () =>
    invokeDriveAdmin<{ reports: ProductReportItem[]; reviews: ProductReviewItem[] }>(
      'list_moderation_data'
    ),
  moderateReport: (
    reportId: string,
    status: 'open' | 'reviewing' | 'resolved' | 'dismissed',
    resolutionNote: string
  ) => invokeDriveAdmin('moderate_report', { reportId, status, resolutionNote }),
  moderateReview: (
    reviewId: string,
    status: 'published' | 'hidden' | 'flagged',
    adminNote: string
  ) => invokeDriveAdmin('moderate_review', { reviewId, status, adminNote }),
  deleteReview: (reviewId: string) =>
    invokeDriveAdmin('delete_review', { reviewId }),

  // Security & Sessions
  listSecurityOverview: () =>
    invokeAdminSecurityApi<AdminSecurityOverview>('list_security_overview'),
  revokeOtherSessions: () => invokeAdminSecurityApi('revoke_other_sessions'),
  revokeSessionByRef: (sessionRef: string) =>
    invokeAdminSecurityApi('revoke_session_by_ref', { code: sessionRef }),

  // Store Settings & Health
  getSystemHealth: () =>
    invokeDriveAdmin<{
      storeSettings: StoreSystemConfig | null;
      health: SystemHealthStatus;
    }>('get_system_health'),
  saveStoreSettings: (storeSettings: StoreSystemConfig) =>
    invokeDriveAdmin<{ storeSettings: StoreSystemConfig }>('save_store_settings', {
      storeSettings,
    }),
};
