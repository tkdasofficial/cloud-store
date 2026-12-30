export type ProductCategory = 'apps' | 'games' | 'books' | 'assets';

export type PublishStatus = 'draft' | 'review' | 'published' | 'unpublished' | 'archived';

export type UploadSyncStatus = 'idle' | 'uploading' | 'ready' | 'missing_binary' | 'failed';

export type ThemePreference = 'system' | 'dark' | 'light';

export type UserRole = 'user' | 'admin';

export interface ProductVersion {
  version: string;
  releaseDate: string;
  releaseNotes: string;
  fileSize: string;
  fileName: string;
  downloadUrl?: string;
}

export interface ProductMediaItem {
  id: string;
  productId: string | null;
  collectionId: string | null;
  mediaType: 'icon' | 'screenshot' | 'preview' | 'promotional' | 'collection_hero';
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  driveFolderId?: string;
  driveFileId: string;
  sortOrder: number;
  url: string;
  createdAt: string;
}

export interface Product {
  id: string;
  productCode?: string;
  slug: string;
  name: string;
  category: ProductCategory;
  categoryId?: string;
  subCategory: string;
  developerOrAuthor: string;
  publisherInfo: string;
  shortDescription: string;
  about: string;
  whatsNew: string;
  features: string[];
  requirements: string[];
  permissions?: string[];
  privacyPolicySummary?: string;
  licenseInfo?: string;
  licenseType?: string;
  polygonCount?: string;
  pageCount?: number;
  readingPreview?: string[];
  formats: string[];
  platforms: string[];
  languages?: string[];
  tags?: string[];
  version: string;
  versionCode?: number;
  versionHistory: ProductVersion[];
  downloadSize: string;
  fileName: string;
  downloadAvailable: boolean;
  uploadStatus: UploadSyncStatus;
  uploadError?: string;
  driveFolderId?: string;
  driveVersionsFolderId?: string;
  drivePublicFolderId?: string;
  driveJsonFileId?: string;
  lastSyncedAt?: string;
  priceCents: number; // 0 = Free
  artworkUrl: string;
  artworkVariant: 'image' | 'monolith' | 'grid' | 'waveform' | 'typography' | 'wireframe';
  screenshots: string[];
  keywords: string[];
  seoTitle?: string;
  seoDescription?: string;
  isbn?: string;
  trailerUrl?: string;
  usageRights?: string;
  compatibility?: string;
  engineOrTool?: string;
  malwareScanStatus?: 'pending' | 'clean' | 'flagged' | 'skipped' | null;
  featured: boolean;
  popular: boolean;
  collectionIds: string[];
  status: PublishStatus;
  createdAt: string;
  updatedAt: string;
}

export interface StoreCollection {
  id: string;
  title: string;
  subtitle: string;
  description: string;
  category?: ProductCategory | 'all';
  heroImageUrl: string;
  featured: boolean;
  isVisible?: boolean;
  displayOrder?: number;
}

export type AccountModerationStatus = 'active' | 'restricted' | 'suspended';

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  verified: boolean;
  dateOfBirth?: string | null;
  profileCompleted?: boolean;
  termsAcceptedAt?: string | null;
  termsVersion?: string | null;
  privacyAcceptedAt?: string | null;
  privacyVersion?: string | null;
  admin2faRequired?: boolean;
  status?: AccountModerationStatus;
  statusReason?: string | null;
  statusUpdatedAt?: string | null;
  createdAt: string;
}

export interface AdminSecurityChallenge {
  email: string;
  expiresAt: number;
  resendAvailableAt: number;
  attemptsRemaining: number;
  initialError?: string | null;
}

export interface OtpRecord {
  email: string;
  purpose: 'signup' | 'reset';
  codeHash: string;
  expiresAt: number;
  resendAvailableAt: number;
  attempts: number;
  maxAttempts: number;
  used: boolean;
}

export interface DownloadRecord {
  id: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  version: string;
  fileSize: string;
  fileName: string;
  userId: string | 'guest';
  status: 'downloading' | 'ready' | 'failed';
  downloadedAt: string;
}

export type OrderPaymentStatus = 'pending' | 'paid' | 'refunded' | 'failed';

export interface PurchaseRecord {
  id: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  priceCents: number;
  userId: string;
  purchasedAt: string;
  receiptCode: string;
  paymentStatus?: OrderPaymentStatus;
  paymentProvider?: string;
  transactionRef?: string;
  refundedAt?: string | null;
  refundReason?: string | null;
}

export interface ProductRatingSummary {
  average: number;
  count: number;
}

export interface SearchFilters {
  category: 'all' | ProductCategory;
  subCategory?: string;
  sortBy: 'relevance' | 'newest' | 'name' | 'rating';
  pricing: 'all' | 'free' | 'paid';
  format: string;
  minRating?: number;
  network?: 'all' | 'offline' | 'online';
  platform?: 'all' | 'Android' | 'Windows' | 'macOS';
}

export interface AdminActivityLog {
  id: string;
  actorEmail: string;
  action: string;
  targetName: string;
  timestamp: string;
}

export interface StoreSettings {
  theme: ThemePreference;
  wifiOnlyHint: boolean;
  autoCheckUpdates: boolean;
}

export interface DriveReconcileReport {
  totalProducts: number;
  repairedProductFoldersOrJson: string[];
  missingDriveBinaries: Array<{ productId: string; version: string; fileName: string }>;
  missingDriveMedia: Array<{ productId: string | null; mediaId: string; fileName: string }>;
  roots: {
    heavenId: string;
    appId: string;
    types: Record<ProductCategory, string>;
  };
}

export interface AdminCategoryItem {
  id: string;
  product_type: ProductCategory;
  name: string;
  slug: string;
  description: string;
  drive_folder_id: string;
  display_order: number;
  is_visible: boolean;
  status: 'active' | 'hidden';
  created_at: string;
  updated_at: string;
  productCount: number;
}

export interface ProductVersionRecord {
  id: string;
  product_id: string;
  version: string;
  release_date: string;
  release_notes: string;
  file_name: string;
  file_format: string;
  file_size_bytes: number;
  file_size_label: string;
  sha256_checksum?: string | null;
  drive_folder_id?: string | null;
  drive_file_id?: string | null;
  upload_status: UploadSyncStatus;
  upload_error?: string | null;
  is_current: boolean;
  is_published: boolean;
  status: 'published' | 'unpublished' | 'archived';
  created_at: string;
  updated_at: string;
}

export interface DriveAuditSnapshot {
  id: string;
  total_products: number;
  repaired_count: number;
  missing_binaries_count: number;
  missing_media_count: number;
  report: DriveReconcileReport;
  actor_email: string;
  created_at: string;
}

export interface AdminUserDirectoryItem {
  id: string;
  fullName: string;
  email: string;
  role: UserRole;
  verified: boolean;
  status: AccountModerationStatus;
  statusReason: string | null;
  statusUpdatedAt: string | null;
  createdAt: string;
  lastSignInAt: string | null;
  downloadCount: number;
  purchaseCount: number;
  totalSpentCents: number;
}

export interface AdminOrderRecord {
  id: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  priceCents: number;
  userId: string;
  buyerEmail: string;
  buyerName: string;
  purchasedAt: string;
  receiptCode: string;
  paymentStatus: OrderPaymentStatus;
  paymentProvider: string;
  transactionRef: string;
  refundedAt: string | null;
  refundReason: string | null;
}

export interface ProductReportItem {
  id: string;
  product_id: string | null;
  product_name: string;
  productName: string;
  reporter_id: string | null;
  reporter_email: string;
  reason: string;
  details: string;
  status: 'open' | 'reviewing' | 'resolved' | 'dismissed';
  resolution_note: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface ProductReviewItem {
  id: string;
  product_id: string;
  productName: string;
  user_id: string | null;
  user_name: string;
  user_email: string;
  rating: number;
  title: string;
  body: string;
  status: 'published' | 'hidden' | 'flagged';
  admin_note: string | null;
  created_at: string;
  updated_at: string;
}

export interface AdminSecurityOverview {
  account: {
    email: string;
    role: UserRole;
    admin2faRequired: boolean;
    verified: boolean;
  };
  sessions: Array<{
    sessionRef: string;
    isCurrent: boolean;
    verifiedAt: string;
    expiresAt: string;
    revokedAt: string | null;
    active: boolean;
  }>;
  challenges: Array<{
    id: string;
    createdAt: string;
    expiresAt: string;
    attempts: number;
    maxAttempts: number;
    used: boolean;
  }>;
}

export interface StoreSystemConfig {
  storeName: string;
  storeTagline: string;
  logoUrl: string;
  supportEmail: string;
  supportAvailability: string;
  supportInstructions: string;
  supportFormEnabled: boolean;
  minimumAgeYears: number;
  allowGuestDownloads: boolean;
  maintenanceMode: boolean;
  defaultLicenseType: string;
  featuredLimit: number;
  showFeaturedCollections: boolean;
  requireSignedInPaidDownloads: boolean;
}

export interface LegalSection {
  id: string;
  title: string;
  body: string;
}

export interface LegalDocument {
  key: 'legal_terms' | 'legal_privacy';
  title: string;
  subtitle: string;
  version: string;
  lastUpdated: string;
  status: 'draft' | 'published';
  sections: LegalSection[];
}

export type FaqCategory =
  | 'Account & Login'
  | 'Email OTP & Verification'
  | 'Downloads'
  | 'App Installation'
  | 'Updates'
  | 'Store Policies'
  | 'Privacy & Security'
  | 'Product Support'
  | 'Technical Issues'
  | 'General Questions'
  | (string & {});

export interface FaqItem {
  id: string;
  category: FaqCategory;
  question: string;
  answer: string;
  sortOrder: number;
  isPublished: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type SupportRequestCategory =
  | 'General Support'
  | 'Account and Authentication Issues'
  | 'OTP and Email Verification'
  | 'Product Download Problems'
  | 'Purchase and Payment Assistance'
  | 'Product Information and Version Issues'
  | 'Privacy Requests'
  | 'Copyright and Intellectual Property Complaints'
  | 'Security Reports'
  | 'Account Deletion Requests'
  | (string & {});

export type SupportRequestStatus = 'open' | 'in_progress' | 'resolved' | 'closed';

export interface SupportRequestItem {
  id: string;
  user_id: string | null;
  email: string;
  name?: string | null;
  category: SupportRequestCategory;
  subject: string;
  message: string;
  status: SupportRequestStatus;
  admin_note?: string | null;
  resolution_note?: string | null;
  resolved_by: string | null;
  resolved_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PendingIntendedAction {
  returnPath: string;
  actionType?: 'navigate' | 'download' | 'purchase' | 'wishlist' | 'review';
  productId?: string;
}

export interface SystemHealthStatus {
  supabase: {
    connected: boolean;
    productCount: number;
    error: string | null;
  };
  googleDrive: {
    connected: boolean;
    accountEmail: string | null;
    rootFolderId: string | null;
    appFolderId: string | null;
    error?: string;
  };
  email: {
    configured: boolean;
    senderName: string;
    otpDigits: number;
    authTemplatesSynced: boolean;
  };
  checkedAt: string;
}

