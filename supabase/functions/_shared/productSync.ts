import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  ensureFolder,
  ensureProductDriveTree,
  resolveHeavenRoots,
  upsertJsonDriveFile,
} from './gdrive.ts';
import type { ProductTypeId } from './validation.ts';

export const AUTHORIZED_ADMIN_EMAIL = 'tusharkantidasofficial@gmail.com';

export function extractSessionIdFromJwt(jwt: string): string | null {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const decoded = JSON.parse(atob(padded));
    return typeof decoded.session_id === 'string' && decoded.session_id
      ? decoded.session_id
      : null;
  } catch {
    return null;
  }
}

export async function verifyVerifiedAdminRequest(
  req: Request,
  supabaseAdmin: SupabaseClient
): Promise<
  | { ok: true; userId: string; email: string; sessionId: string }
  | { ok: false; status: number; error: string }
> {
  const authHeader = req.headers.get('authorization') ?? '';
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!jwt) {
    return { ok: false, status: 401, error: 'Authentication required' };
  }

  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(jwt);
  if (userErr || !userData.user) {
    return { ok: false, status: 401, error: 'Invalid or expired session' };
  }

  const user = userData.user;
  const sessionId = extractSessionIdFromJwt(jwt);
  if (!sessionId) {
    return { ok: false, status: 401, error: 'Session identifier missing' };
  }

  const { data: profile, error: profileErr } = await supabaseAdmin
    .from('profiles')
    .select('id, email, role, admin_2fa_required')
    .eq('id', user.id)
    .maybeSingle();

  if (
    profileErr ||
    !profile ||
    profile.role !== 'admin' ||
    profile.email.toLowerCase() !== AUTHORIZED_ADMIN_EMAIL ||
    (user.email ?? '').toLowerCase() !== AUTHORIZED_ADMIN_EMAIL ||
    profile.admin_2fa_required !== true
  ) {
    return { ok: false, status: 403, error: 'Administrator access denied' };
  }

  const { data: verifiedRow } = await supabaseAdmin
    .from('admin_verified_sessions')
    .select('expires_at, revoked_at')
    .eq('user_id', user.id)
    .eq('session_id', sessionId)
    .maybeSingle();

  const isVerified = Boolean(
    verifiedRow &&
      !verifiedRow.revoked_at &&
      new Date(verifiedRow.expires_at).getTime() > Date.now()
  );

  if (!isVerified) {
    return { ok: false, status: 403, error: 'Mandatory 2FA verification required' };
  }

  return { ok: true, userId: user.id, email: profile.email, sessionId };
}

export function slugifyText(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'general';
}

export async function ensureCategoryAndDriveFolder(
  supabaseAdmin: SupabaseClient,
  productType: ProductTypeId,
  categoryName: string
): Promise<{ categoryId: string; driveFolderId: string; normalizedName: string }> {
  const roots = await resolveHeavenRoots();
  const typeFolderId = roots.types[productType];

  await supabaseAdmin
    .from('product_types')
    .update({ drive_folder_id: typeFolderId, updated_at: new Date().toISOString() })
    .eq('id', productType);

  const cleanName = categoryName.trim() || 'General';
  const slug = slugifyText(cleanName);

  const { data: existingCat } = await supabaseAdmin
    .from('product_categories')
    .select('id, name, drive_folder_id')
    .eq('product_type', productType)
    .eq('slug', slug)
    .maybeSingle();

  const driveFolder = await ensureFolder(
    existingCat?.name || cleanName,
    typeFolderId,
    existingCat?.drive_folder_id
  );

  if (existingCat) {
    if (existingCat.drive_folder_id !== driveFolder.id) {
      await supabaseAdmin
        .from('product_categories')
        .update({
          drive_folder_id: driveFolder.id,
          updated_at: new Date().toISOString(),
        })
        .eq('id', existingCat.id);
    }
    return {
      categoryId: existingCat.id,
      driveFolderId: driveFolder.id,
      normalizedName: existingCat.name,
    };
  }

  const { data: insertedCat, error: insertErr } = await supabaseAdmin
    .from('product_categories')
    .insert({
      product_type: productType,
      name: cleanName,
      slug,
      drive_folder_id: driveFolder.id,
      display_order: 100,
    })
    .select('id, name')
    .single();

  if (insertErr || !insertedCat) {
    throw new Error(insertErr?.message || 'Failed to save product category');
  }

  return {
    categoryId: insertedCat.id,
    driveFolderId: driveFolder.id,
    normalizedName: insertedCat.name,
  };
}

export async function ensureProductFoldersSynced(
  supabaseAdmin: SupabaseClient,
  productId: string
) {
  const { data: product, error } = await supabaseAdmin
    .from('products')
    .select('*')
    .eq('id', productId)
    .single();

  if (error || !product) {
    throw new Error(`Product ${productId} not found`);
  }

  const productType = product.category as ProductTypeId;
  const catInfo = await ensureCategoryAndDriveFolder(
    supabaseAdmin,
    productType,
    product.sub_category || 'General'
  );

  const folders = await ensureProductDriveTree({
    productId: product.id,
    categoryFolderId: catInfo.driveFolderId,
    existingProductFolderId: product.drive_folder_id,
  });

  await supabaseAdmin
    .from('products')
    .update({
      category_id: catInfo.categoryId,
      drive_folder_id: folders.productFolderId,
      drive_versions_folder_id: folders.versionsFolderId,
      drive_public_folder_id: folders.publicFolderId,
    })
    .eq('id', productId);

  return { product, catInfo, folders };
}

export async function syncProductJsonToDrive(
  supabaseAdmin: SupabaseClient,
  supabaseUrl: string,
  productId: string
) {
  const { product, catInfo, folders } = await ensureProductFoldersSynced(supabaseAdmin, productId);

  const [{ data: versions }, { data: mediaRows }] = await Promise.all([
    supabaseAdmin
      .from('product_versions')
      .select('*')
      .eq('product_id', productId)
      .order('created_at', { ascending: false }),
    supabaseAdmin
      .from('product_media')
      .select('*')
      .eq('product_id', productId)
      .order('sort_order', { ascending: true }),
  ]);

  const toMediaEntry = (m: Record<string, unknown>) => ({
    id: m.id,
    mediaType: m.media_type,
    fileName: m.file_name,
    mimeType: m.mime_type,
    fileSizeBytes: m.file_size_bytes,
    driveFolderId: m.drive_folder_id,
    driveFileId: m.drive_file_id,
    sortOrder: m.sort_order,
    publicUrl: `${supabaseUrl}/functions/v1/drive-media?id=${m.id}`,
  });

  const mediaList = (mediaRows ?? []).map(toMediaEntry);
  const syncedAt = new Date().toISOString();

  const jsonPayload = {
    schemaVersion: '1.0',
    productId: product.id,
    productCode: product.product_code ?? null,
    canonicalPath: product.product_code
      ? `/${product.category}/id=${product.product_code}`
      : `/product/${product.slug}`,
    slug: product.slug,
    productType: product.category,
    categoryId: catInfo.categoryId,
    categoryName: product.sub_category,
    name: product.name,
    shortDescription: product.short_description,
    fullDescription: product.about,
    whatsNew: product.whats_new ?? '',
    publisher: {
      developerOrAuthor: product.developer_or_author,
      publisherInfo: product.publisher_info,
    },
    pricing: {
      priceCents: product.price_cents ?? 0,
      currency: 'USD',
      isFree: (product.price_cents ?? 0) === 0,
    },
    distribution: {
      status: product.status,
      downloadAvailable: Boolean(product.download_available),
      uploadStatus: product.upload_status ?? 'idle',
      formats: product.formats ?? [],
      platforms: product.platforms ?? [],
      languages: product.languages ?? ['English'],
      licenseType: product.license_type ?? product.license_info ?? 'HEAVEN Standard Digital License',
      tags: product.tags ?? [],
      keywords: product.keywords ?? [],
      features: product.features ?? [],
      requirements: product.requirements ?? [],
      permissions: product.permissions ?? [],
      privacyPolicySummary: product.privacy_policy_summary ?? null,
      polygonCount: product.polygon_count ?? null,
      pageCount: product.page_count ?? null,
      readingPreview: product.reading_preview ?? [],
      featured: Boolean(product.featured),
      popular: Boolean(product.popular),
      collectionIds: product.collection_ids ?? [],
    },
    currentVersion: {
      version: product.version,
      fileName: product.file_name,
      downloadSize: product.download_size,
    },
    versions: (versions ?? []).map((v: Record<string, unknown>) => ({
      id: v.id,
      version: v.version,
      releaseDate: v.release_date,
      releaseNotes: v.release_notes,
      fileName: v.file_name,
      fileFormat: v.file_format,
      fileSizeBytes: v.file_size_bytes,
      fileSizeLabel: v.file_size_label,
      mimeType: v.mime_type,
      sha256Checksum: v.sha256_checksum,
      md5Checksum: v.md5_checksum,
      uploadStatus: v.upload_status,
      isCurrent: Boolean(v.is_current),
      driveFolderId: v.drive_folder_id,
      driveFileId: v.drive_file_id,
      createdAt: v.created_at,
    })),
    media: {
      icon: mediaList.find((m) => m.mediaType === 'icon') ?? null,
      screenshots: mediaList.filter((m) => m.mediaType === 'screenshot'),
      previews: mediaList.filter((m) => m.mediaType === 'preview'),
      promotional: mediaList.filter((m) => m.mediaType === 'promotional'),
    },
    driveFolders: {
      categoryFolderId: catInfo.driveFolderId,
      productFolderId: folders.productFolderId,
      versionsFolderId: folders.versionsFolderId,
      publicFolderId: folders.publicFolderId,
      iconFolderId: folders.iconFolderId,
      screenshotsFolderId: folders.screenshotsFolderId,
      previewsFolderId: folders.previewsFolderId,
      promotionalFolderId: folders.promotionalFolderId,
    },
    createdAt: product.created_at,
    updatedAt: product.updated_at,
    syncedAt,
  };

  const jsonFile = await upsertJsonDriveFile({
    parentId: folders.productFolderId,
    fileName: 'product.json',
    data: jsonPayload,
    existingFileId: product.drive_json_file_id,
  });

  await supabaseAdmin
    .from('products')
    .update({
      drive_json_file_id: jsonFile.id,
      last_synced_at: syncedAt,
    })
    .eq('id', productId);

  return {
    jsonFileId: jsonFile.id,
    syncedAt,
    folders,
  };
}
