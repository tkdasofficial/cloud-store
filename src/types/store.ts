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
}

export interface UserAccount {
  id: string;
  fullName: string;
  email: string;
  passwordHash: string;
  role: UserRole;
  verified: boolean;
  admin2faRequired?: boolean;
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

export interface PurchaseRecord {
  id: string;
  productId: string;
  productName: string;
  category: ProductCategory;
  priceCents: number;
  userId: string;
  purchasedAt: string;
  receiptCode: string;
}

export interface SearchFilters {
  category: 'all' | ProductCategory;
  subCategory?: string;
  sortBy: 'relevance' | 'newest' | 'name';
  pricing: 'all' | 'free' | 'paid';
  format: string;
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
