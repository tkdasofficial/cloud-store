import type {
  AdminActivityLog,
  DownloadRecord,
  Product,
  ProductCategory,
  ProductMediaItem,
  ProductVersion,
  PublishStatus,
  PurchaseRecord,
  StoreCollection,
  StoreSettings,
  ThemePreference,
  UploadSyncStatus,
  UserAccount,
  UserRole,
} from '../types/store';
import {
  normalizeSupportedPlatforms,
  toFiniteNumber,
  toOptionalPositiveInt,
} from './catalog';
import { deriveVersionCodeFromSemver } from './buildMetadata';

export interface ProductRow {
  id: string;
  product_code?: string | null;
  slug: string;
  name: string;
  category: ProductCategory;
  category_id?: string | null;
  sub_category: string;
  developer_or_author: string;
  publisher_info: string;
  short_description: string;
  about: string;
  whats_new: string;
  features: string[];
  requirements: string[];
  permissions: string[] | null;
  privacy_policy_summary: string | null;
  license_info: string | null;
  license_type?: string | null;
  polygon_count: string | null;
  page_count: number | null;
  reading_preview: string[] | null;
  formats: string[];
  platforms: string[];
  languages?: string[] | null;
  tags?: string[] | null;
  version: string;
  version_history: ProductVersion[];
  download_size: string;
  file_name: string;
  download_available?: boolean;
  upload_status?: UploadSyncStatus;
  upload_error?: string | null;
  drive_folder_id?: string | null;
  drive_versions_folder_id?: string | null;
  drive_public_folder_id?: string | null;
  drive_json_file_id?: string | null;
  last_synced_at?: string | null;
  price_cents: number;
  artwork_url: string;
  artwork_variant: Product['artworkVariant'];
  screenshots: string[];
  keywords: string[];
  seo_title?: string | null;
  seo_description?: string | null;
  isbn?: string | null;
  trailer_url?: string | null;
  usage_rights?: string | null;
  compatibility?: string | null;
  engine_or_tool?: string | null;
  malware_scan_status?: Product['malwareScanStatus'];
  featured: boolean;
  popular: boolean;
  collection_ids: string[];
  status: PublishStatus;
  created_at: string;
  updated_at: string;
}

export interface ProductMediaRow {
  id: string;
  product_id: string | null;
  collection_id: string | null;
  media_type: ProductMediaItem['mediaType'];
  file_name: string;
  mime_type: string;
  file_size_bytes: number;
  drive_folder_id: string | null;
  drive_file_id: string;
  sort_order: number;
  created_at: string;
}

export interface CollectionRow {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category: ProductCategory | 'all' | null;
  hero_image_url: string;
  featured: boolean;
  is_visible?: boolean;
  display_order?: number;
}

export interface ProfileRow {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  verified: boolean;
  date_of_birth?: string | null;
  profile_completed?: boolean | null;
  terms_accepted_at?: string | null;
  terms_version?: string | null;
  privacy_accepted_at?: string | null;
  privacy_version?: string | null;
  admin_2fa_required?: boolean;
  status?: 'active' | 'restricted' | 'suspended';
  status_reason?: string | null;
  status_updated_at?: string | null;
  created_at: string;
}

export interface DownloadRow {
  id: string;
  user_id: string;
  product_id: string;
  product_name: string;
  category: ProductCategory;
  version: string;
  file_size: string;
  file_name: string;
  status: DownloadRecord['status'];
  downloaded_at: string;
}

export interface PurchaseRow {
  id: string;
  user_id: string;
  product_id: string;
  product_name: string;
  category: ProductCategory;
  price_cents: number;
  receipt_code: string;
  payment_status?: 'pending' | 'paid' | 'refunded' | 'failed';
  payment_provider?: string;
  transaction_ref?: string;
  refunded_at?: string | null;
  refund_reason?: string | null;
  purchased_at: string;
}

export interface AdminLogRow {
  id: string;
  actor_email: string;
  action: string;
  target_name: string;
  timestamp: string;
}

export interface UserSettingsRow {
  user_id: string;
  theme: ThemePreference;
  wifi_only_hint: boolean;
  auto_check_updates: boolean;
  recent_searches: string[];
  updated_at: string;
}

export function mapRowToProduct(row: ProductRow): Product {
  return {
    id: row.id,
    productCode:
      typeof row.product_code === 'string' && row.product_code.trim()
        ? row.product_code.trim().toUpperCase()
        : undefined,
    slug: row.slug,
    name: row.name,
    category: row.category,
    categoryId: row.category_id ?? undefined,
    subCategory: row.sub_category,
    developerOrAuthor: row.developer_or_author,
    publisherInfo: row.publisher_info,
    shortDescription: row.short_description,
    about: row.about,
    whatsNew: row.whats_new ?? '',
    features: Array.isArray(row.features) ? row.features : [],
    requirements: Array.isArray(row.requirements) ? row.requirements : [],
    permissions: Array.isArray(row.permissions) ? row.permissions : undefined,
    privacyPolicySummary: row.privacy_policy_summary ?? undefined,
    licenseInfo: row.license_info ?? undefined,
    licenseType: row.license_type ?? undefined,
    polygonCount: row.polygon_count ?? undefined,
    pageCount: toOptionalPositiveInt(row.page_count),
    readingPreview: Array.isArray(row.reading_preview) ? row.reading_preview : undefined,
    formats: Array.isArray(row.formats) ? row.formats : [],
    platforms: normalizeSupportedPlatforms(Array.isArray(row.platforms) ? row.platforms : []),
    languages: Array.isArray(row.languages) ? row.languages : ['English'],
    tags: Array.isArray(row.tags) ? row.tags : [],
    version: row.version,
    versionCode: deriveVersionCodeFromSemver(row.version || '1.0.0'),
    versionHistory: Array.isArray(row.version_history) ? row.version_history : [],
    downloadSize: row.download_size,
    fileName: row.file_name,
    downloadAvailable: Boolean(row.download_available),
    uploadStatus: row.upload_status ?? (row.download_available ? 'ready' : 'missing_binary'),
    uploadError: row.upload_error ?? undefined,
    driveFolderId: row.drive_folder_id ?? undefined,
    driveVersionsFolderId: row.drive_versions_folder_id ?? undefined,
    drivePublicFolderId: row.drive_public_folder_id ?? undefined,
    driveJsonFileId: row.drive_json_file_id ?? undefined,
    lastSyncedAt: row.last_synced_at ?? undefined,
    priceCents: Math.max(0, Math.round(toFiniteNumber(row.price_cents, 0))),
    artworkUrl: row.artwork_url ?? '',
    artworkVariant: row.artwork_variant ?? 'image',
    screenshots: Array.isArray(row.screenshots) ? row.screenshots : [],
    keywords: Array.isArray(row.keywords) ? row.keywords : [],
    seoTitle: row.seo_title?.trim() || undefined,
    seoDescription: row.seo_description?.trim() || undefined,
    isbn: row.isbn?.trim() || undefined,
    trailerUrl: row.trailer_url?.trim() || undefined,
    usageRights: row.usage_rights?.trim() || undefined,
    compatibility: row.compatibility?.trim() || undefined,
    engineOrTool: row.engine_or_tool?.trim() || undefined,
    malwareScanStatus: row.malware_scan_status ?? null,
    featured: Boolean(row.featured),
    popular: Boolean(row.popular),
    collectionIds: Array.isArray(row.collection_ids) ? row.collection_ids : [],
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export function mapRowToProductMedia(row: ProductMediaRow, supabaseUrl: string): ProductMediaItem {
  return {
    id: row.id,
    productId: row.product_id,
    collectionId: row.collection_id,
    mediaType: row.media_type,
    fileName: row.file_name,
    mimeType: row.mime_type,
    fileSizeBytes: Math.max(0, toFiniteNumber(row.file_size_bytes, 0)),
    driveFolderId: row.drive_folder_id ?? undefined,
    driveFileId: row.drive_file_id,
    sortOrder: Math.round(toFiniteNumber(row.sort_order, 0)),
    url: `${supabaseUrl}/functions/v1/drive-media?id=${row.id}`,
    createdAt: row.created_at,
  };
}

export function mapRowToCollection(row: CollectionRow): StoreCollection {
  return {
    id: row.id,
    title: row.title,
    subtitle: row.subtitle,
    description: row.description,
    category: row.category ?? 'all',
    heroImageUrl: row.hero_image_url,
    featured: Boolean(row.featured),
    isVisible: row.is_visible !== false,
    displayOrder: Math.round(toFiniteNumber(row.display_order, 0)),
  };
}

export function mapCollectionToRow(col: StoreCollection): CollectionRow {
  return {
    id: col.id,
    title: col.title,
    subtitle: col.subtitle,
    description: col.description,
    category: col.category ?? 'all',
    hero_image_url: col.heroImageUrl,
    featured: col.featured,
    is_visible: col.isVisible !== false,
    display_order: Math.round(toFiniteNumber(col.displayOrder, 0)),
  };
}

export function mapRowToUser(row: ProfileRow): UserAccount {
  return {
    id: row.id,
    fullName: row.full_name,
    email: row.email,
    passwordHash: '',
    role: row.role,
    verified: Boolean(row.verified),
    dateOfBirth: row.date_of_birth ?? null,
    profileCompleted:
      row.profile_completed !== undefined && row.profile_completed !== null
        ? Boolean(row.profile_completed)
        : Boolean(row.full_name?.trim()),
    termsAcceptedAt: row.terms_accepted_at ?? null,
    termsVersion: row.terms_version ?? null,
    privacyAcceptedAt: row.privacy_accepted_at ?? null,
    privacyVersion: row.privacy_version ?? null,
    admin2faRequired: row.admin_2fa_required ?? true,
    status: row.status ?? 'active',
    statusReason: row.status_reason ?? null,
    statusUpdatedAt: row.status_updated_at ?? null,
    createdAt: row.created_at,
  };
}

export function mapRowToDownload(row: DownloadRow): DownloadRecord {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    category: row.category,
    version: row.version,
    fileSize: row.file_size,
    fileName: row.file_name,
    userId: row.user_id,
    status: row.status,
    downloadedAt: row.downloaded_at,
  };
}

export function mapRowToPurchase(row: PurchaseRow): PurchaseRecord {
  return {
    id: row.id,
    productId: row.product_id,
    productName: row.product_name,
    category: row.category,
    priceCents: Math.max(0, Math.round(toFiniteNumber(row.price_cents, 0))),
    userId: row.user_id,
    purchasedAt: row.purchased_at,
    receiptCode: row.receipt_code,
    paymentStatus: row.payment_status ?? 'paid',
    paymentProvider: row.payment_provider ?? 'HEAVEN Checkout',
    transactionRef: row.transaction_ref ?? row.receipt_code,
    refundedAt: row.refunded_at ?? null,
    refundReason: row.refund_reason ?? null,
  };
}

export function mapRowToAdminLog(row: AdminLogRow): AdminActivityLog {
  return {
    id: row.id,
    actorEmail: row.actor_email,
    action: row.action,
    targetName: row.target_name,
    timestamp: row.timestamp,
  };
}

export function mapRowToSettings(row: UserSettingsRow): StoreSettings {
  return {
    theme: row.theme,
    wifiOnlyHint: Boolean(row.wifi_only_hint),
    autoCheckUpdates: Boolean(row.auto_check_updates),
  };
}
