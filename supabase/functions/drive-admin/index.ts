import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  deleteDriveFile,
  ensureFolder,
  findDuplicateInFolder,
  getFileMetadata,
  initResumableDriveUpload,
  listFolderChildren,
  resolveHeavenRoots,
  uploadResumableDriveChunk,
  uploadSmallDriveFile,
  verifyDriveConnectivity,
} from '../_shared/gdrive.ts';
import {
  ensureCategoryAndDriveFolder,
  ensureProductFoldersSynced,
  slugifyText,
  syncProductJsonToDrive,
  verifyVerifiedAdminRequest,
} from '../_shared/productSync.ts';
import { handleAdminExtendedAction } from '../_shared/adminOps.ts';
import {
  computeSha256Hex,
  formatBytesLabel,
  sanitizeStorageFileName,
  validateMediaUpload,
  validatePackageChunkSignature,
  validatePackageExtensionAndHeader,
  type MediaKind,
  type ProductTypeId,
} from '../_shared/validation.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

function getCorsHeaders(req: Request): Record<string, string> {
  return buildCorsHeaders(req, { methods: 'POST, OPTIONS' });
}

function jsonResponse(req: Request, status: number, payload: Record<string, unknown>): Response {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
      'X-Robots-Tag': 'noindex, nofollow',
    },
  });
}

async function pingIndexNow(urls: string[]): Promise<void> {
  const indexNowKey = (Deno.env.get('INDEXNOW_KEY') ?? '').trim();
  const siteUrl = (Deno.env.get('SITE_URL') ?? 'https://heavencloudstore.vercel.app')
    .trim()
    .replace(/\/+$/, '');
  if (!indexNowKey || !siteUrl || urls.length === 0) return;

  try {
    const parsedHost = new URL(siteUrl).hostname;
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host: parsedHost,
        key: indexNowKey,
        keyLocation: `${siteUrl}/${indexNowKey}.txt`,
        urlList: Array.from(new Set(urls)).slice(0, 100),
      }),
    });
  } catch {
    // Non-blocking best-effort notification
  }
}

function decodeBase64Bytes(base64: string): Uint8Array {
  const clean = base64.includes(',') ? base64.split(',').pop() ?? '' : base64;
  const bin = atob(clean);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    out[i] = bin.charCodeAt(i);
  }
  return out;
}

const VALID_PRODUCT_TYPES = new Set(['apps', 'games', 'books', 'assets']);
const VALID_STATUSES = new Set(['draft', 'review', 'published', 'unpublished', 'archived']);

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  if (req.method !== 'POST') {
    return jsonResponse(req, 405, { ok: false, error: 'Method not allowed' });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonResponse(req, 500, { ok: false, error: 'Server configuration unavailable' });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const adminAuth = await verifyVerifiedAdminRequest(req, supabaseAdmin);
  if (!adminAuth.ok) {
    return jsonResponse(req, adminAuth.status, { ok: false, error: adminAuth.error });
  }

  const contentType = req.headers.get('content-type') ?? '';

  try {
    // Multipart uploads (chunked package uploads & binary media uploads)
    if (contentType.includes('multipart/form-data')) {
      const formData = await req.formData();
      const action = String(formData.get('action') ?? '');

      if (action === 'upload_media') {
        const mediaType = String(formData.get('mediaType') ?? '') as MediaKind;
        const productId = formData.get('productId') ? String(formData.get('productId')) : null;
        const collectionId = formData.get('collectionId')
          ? String(formData.get('collectionId'))
          : null;
        const sortOrder = Number(formData.get('sortOrder') ?? 0) || 0;
        const replaceMediaId = formData.get('replaceMediaId')
          ? String(formData.get('replaceMediaId'))
          : null;
        const file = formData.get('file');

        if (!(file instanceof File)) {
          return jsonResponse(req, 400, { ok: false, error: 'Media file is required.' });
        }

        const allowedKinds = new Set([
          'icon',
          'screenshot',
          'preview',
          'promotional',
          'collection_hero',
        ]);
        if (!allowedKinds.has(mediaType)) {
          return jsonResponse(req, 400, { ok: false, error: 'Unsupported media type.' });
        }

        if (file.size > 10 * 1024 * 1024) {
          return jsonResponse(req, 400, {
            ok: false,
            error: 'Artwork file exceeds the 10 MB upload limit.',
          });
        }

        const rawBytes = new Uint8Array(await file.arrayBuffer());
        const validation = validateMediaUpload(mediaType, file.name, rawBytes);
        if (!validation.valid) {
          return jsonResponse(req, 400, { ok: false, error: validation.error });
        }

        const safeName = sanitizeStorageFileName(file.name, `${mediaType}.webp`);
        let targetFolderId = '';
        let existingDriveFileId: string | null = null;

        if (mediaType === 'collection_hero') {
          if (!collectionId) {
            return jsonResponse(req, 400, { ok: false, error: 'Collection ID is required.' });
          }
          const roots = await resolveHeavenRoots();
          const collectionsRoot = await ensureFolder('Collections', roots.appId);
          const colFolder = await ensureFolder(collectionId, collectionsRoot.id);
          targetFolderId = colFolder.id;
        } else {
          if (!productId) {
            return jsonResponse(req, 400, { ok: false, error: 'Product ID is required.' });
          }
          const { folders } = await ensureProductFoldersSynced(supabaseAdmin, productId);
          targetFolderId =
            mediaType === 'icon'
              ? folders.iconFolderId
              : mediaType === 'screenshot'
              ? folders.screenshotsFolderId
              : mediaType === 'preview'
              ? folders.previewsFolderId
              : folders.promotionalFolderId;
        }

        if (replaceMediaId) {
          const { data: oldMedia } = await supabaseAdmin
            .from('product_media')
            .select('id, drive_file_id')
            .eq('id', replaceMediaId)
            .maybeSingle();
          if (oldMedia?.drive_file_id) {
            existingDriveFileId = oldMedia.drive_file_id;
          }
        }

        const uploaded = await uploadSmallDriveFile({
          parentId: targetFolderId,
          fileName: safeName,
          mimeType: validation.mimeType,
          bytes: validation.processedBytes,
          existingFileId: existingDriveFileId,
        });

        let mediaId = replaceMediaId ?? crypto.randomUUID();

        if (mediaType === 'icon' && productId) {
          const { data: existingIcons } = await supabaseAdmin
            .from('product_media')
            .select('id, drive_file_id')
            .eq('product_id', productId)
            .eq('media_type', 'icon');

          if (existingIcons && existingIcons.length > 0 && !replaceMediaId) {
            mediaId = existingIcons[0].id;
            if (
              existingIcons[0].drive_file_id &&
              existingIcons[0].drive_file_id !== uploaded.id
            ) {
              await deleteDriveFile(existingIcons[0].drive_file_id).catch(() => {});
            }
          }
        }

        const { error: mediaErr } = await supabaseAdmin.from('product_media').upsert(
          {
            id: mediaId,
            product_id: productId,
            collection_id: collectionId,
            media_type: mediaType,
            file_name: safeName,
            mime_type: validation.mimeType,
            file_size_bytes: validation.processedBytes.length,
            drive_folder_id: targetFolderId,
            drive_file_id: uploaded.id,
            sort_order: sortOrder,
          },
          { onConflict: 'id' }
        );

        if (mediaErr) {
          return jsonResponse(req, 500, { ok: false, error: mediaErr.message });
        }

        const mediaUrl = `${supabaseUrl}/functions/v1/drive-media?id=${mediaId}`;

        if (mediaType === 'collection_hero' && collectionId) {
          await supabaseAdmin
            .from('collections')
            .update({ hero_image_url: mediaUrl })
            .eq('id', collectionId);
        } else if (productId) {
          if (mediaType === 'icon') {
            await supabaseAdmin
              .from('products')
              .update({
                artwork_url: mediaUrl,
                artwork_variant: 'image',
                updated_at: new Date().toISOString(),
              })
              .eq('id', productId);
          } else if (mediaType === 'screenshot' || mediaType === 'preview') {
            const { data: allShots } = await supabaseAdmin
              .from('product_media')
              .select('id')
              .eq('product_id', productId)
              .in('media_type', ['screenshot', 'preview'])
              .order('sort_order', { ascending: true })
              .order('created_at', { ascending: true });

            const shotUrls = (allShots ?? []).map(
              (s) => `${supabaseUrl}/functions/v1/drive-media?id=${s.id}`
            );
            await supabaseAdmin
              .from('products')
              .update({
                screenshots: shotUrls,
                updated_at: new Date().toISOString(),
              })
              .eq('id', productId);
          }
          await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, productId);
        }

        return jsonResponse(req, 200, {
          ok: true,
          mediaId,
          mediaUrl,
          mediaType,
          fileName: safeName,
          mimeType: validation.mimeType,
          driveFileId: uploaded.id,
          driveFolderId: targetFolderId,
        });
      }

      if (action === 'upload_package_chunk') {
        const sessionId = String(formData.get('sessionId') ?? '');
        const startByte = Number(formData.get('startByte') ?? 0);
        const releaseNotes = formData.get('releaseNotes')
          ? String(formData.get('releaseNotes'))
          : undefined;
        const chunkFile = formData.get('chunk');

        if (!sessionId || !(chunkFile instanceof File)) {
          return jsonResponse(req, 400, {
            ok: false,
            error: 'Upload session ID and binary chunk are required.',
          });
        }

        const { data: session, error: sessErr } = await supabaseAdmin
          .from('drive_upload_sessions')
          .select('*')
          .eq('id', sessionId)
          .eq('created_by', adminAuth.userId)
          .maybeSingle();

        if (sessErr || !session || session.status !== 'active') {
          return jsonResponse(req, 404, {
            ok: false,
            error: 'Upload session is invalid, expired, or no longer active.',
          });
        }

        const chunkBytes = new Uint8Array(await chunkFile.arrayBuffer());
        if (chunkBytes.length === 0) {
          return jsonResponse(req, 400, { ok: false, error: 'Empty chunk payload.' });
        }

        const totalBytes = Number(session.total_bytes);
        if (
          !Number.isFinite(startByte) ||
          startByte < 0 ||
          startByte + chunkBytes.length > totalBytes
        ) {
          return jsonResponse(req, 400, {
            ok: false,
            error: 'Invalid chunk byte range for this upload session.',
          });
        }

        // Verify container magic bytes on chunk 0. Full extension & ZIP Central Directory
        // (including AndroidManifest.xml for APKs > 512 KB) were already verified in init_package_upload.
        if (startByte === 0) {
          const check = validatePackageChunkSignature(session.file_name, chunkBytes);
          if (!check.valid) {
            await supabaseAdmin
              .from('drive_upload_sessions')
              .update({ status: 'failed', updated_at: new Date().toISOString() })
              .eq('id', sessionId);
            await supabaseAdmin
              .from('products')
              .update({
                upload_status: 'failed',
                upload_error: check.error,
              })
              .eq('id', session.product_id);
            return jsonResponse(req, 400, { ok: false, error: check.error });
          }
        }

        const chunkResult = await uploadResumableDriveChunk({
          sessionUri: session.drive_session_uri,
          startByte,
          totalBytes: Number(session.total_bytes),
          chunkBytes,
          mimeType: session.mime_type,
        });

        if (!chunkResult.completed) {
          await supabaseAdmin
            .from('drive_upload_sessions')
            .update({
              uploaded_bytes: chunkResult.nextOffset,
              updated_at: new Date().toISOString(),
            })
            .eq('id', sessionId);

          return jsonResponse(req, 200, {
            ok: true,
            completed: false,
            uploadedBytes: chunkResult.nextOffset,
            totalBytes: Number(session.total_bytes),
          });
        }

        // Completed upload in Google Drive! Finalize DB version + product record + product.json
        const driveFile = chunkResult.file;
        const nowIso = new Date().toISOString();
        const releaseDate = nowIso.slice(0, 10);
        const sizeBytes = Number(driveFile.size || session.total_bytes);
        const sizeLabel = formatBytesLabel(sizeBytes);

        await supabaseAdmin
          .from('drive_upload_sessions')
          .update({
            status: 'completed',
            uploaded_bytes: sizeBytes,
            updated_at: nowIso,
          })
          .eq('id', sessionId);

        await supabaseAdmin
          .from('product_versions')
          .update({ is_current: false, updated_at: nowIso })
          .eq('product_id', session.product_id);

        const { data: prod } = await supabaseAdmin
          .from('products')
          .select('*')
          .eq('id', session.product_id)
          .single();

        const effectiveNotes =
          releaseNotes?.trim() || prod?.whats_new?.trim() || `Version ${session.version} release.`;

        const { error: verUpsertErr } = await supabaseAdmin.from('product_versions').upsert(
          {
            product_id: session.product_id,
            version: session.version,
            release_date: releaseDate,
            release_notes: effectiveNotes,
            file_name: session.file_name,
            file_format: session.file_format,
            file_size_bytes: sizeBytes,
            file_size_label: sizeLabel,
            mime_type: session.mime_type,
            sha256_checksum: session.sha256_checksum,
            md5_checksum: driveFile.md5Checksum ?? null,
            drive_folder_id: session.drive_folder_id,
            drive_file_id: driveFile.id,
            upload_status: 'ready',
            is_current: true,
            updated_at: nowIso,
          },
          { onConflict: 'product_id,version' }
        );
        if (verUpsertErr) {
          return jsonResponse(req, 500, {
            ok: false,
            error: `Package uploaded to Drive, but version save failed: ${verUpsertErr.message}`,
          });
        }

        const existingHistory = Array.isArray(prod?.version_history) ? prod.version_history : [];
        const filteredHistory = existingHistory.filter(
          (v: { version?: string }) => v.version !== session.version
        );
        const nextHistory = [
          {
            version: session.version,
            releaseDate,
            releaseNotes: effectiveNotes,
            fileSize: sizeLabel,
            fileName: session.file_name,
          },
          ...filteredHistory,
        ];

        const existingFormats = Array.isArray(prod?.formats) ? prod.formats : [];
        const mergedFormats = existingFormats.includes(session.file_format)
          ? existingFormats
          : [session.file_format, ...existingFormats];

        const { error: prodUpdateErr } = await supabaseAdmin
          .from('products')
          .update({
            version: session.version,
            whats_new: effectiveNotes,
            download_size: sizeLabel,
            file_name: session.file_name,
            file_data_url: null,
            formats: mergedFormats,
            version_history: nextHistory,
            download_available: true,
            upload_status: 'ready',
            upload_error: null,
            updated_at: nowIso,
          })
          .eq('id', session.product_id);
        if (prodUpdateErr) {
          return jsonResponse(req, 500, {
            ok: false,
            error: `Package uploaded to Drive, but product update failed: ${prodUpdateErr.message}`,
          });
        }

        await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, session.product_id).catch(() => {});

        await supabaseAdmin.from('admin_logs').insert({
          id: `log-${Date.now()}-pkg`,
          actor_email: adminAuth.email,
          action: `Uploaded v${session.version} package`,
          target_name: `${prod?.name || session.product_id} (${session.file_name})`,
          timestamp: nowIso,
        });

        return jsonResponse(req, 200, {
          ok: true,
          completed: true,
          productId: session.product_id,
          version: session.version,
          fileName: session.file_name,
          fileFormat: session.file_format,
          fileSizeLabel: sizeLabel,
          fileSizeBytes: sizeBytes,
          driveFolderId: session.drive_folder_id,
          driveFileId: driveFile.id,
        });
      }

      return jsonResponse(req, 400, { ok: false, error: 'Unsupported multipart action.' });
    }

    // Standard JSON RPC actions
    const body = (await req.json()) as Record<string, unknown>;
    const action = String(body.action ?? '');

    if (action === 'verify_connection') {
      const info = await verifyDriveConnectivity();
      const nowIso = new Date().toISOString();

      await Promise.all(
        (['apps', 'games', 'books', 'assets'] as const).map((t) =>
          supabaseAdmin
            .from('product_types')
            .update({ drive_folder_id: info.roots.types[t], updated_at: nowIso })
            .eq('id', t)
        )
      );

      await supabaseAdmin.from('drive_sync_audits').insert({
        checked_by: adminAuth.userId,
        status: 'connected',
        summary: {
          accountEmail: info.emailAddress,
          roots: info.roots,
        },
      });

      return jsonResponse(req, 200, {
        ok: true,
        connected: true,
        accountEmail: info.emailAddress,
        displayName: info.displayName,
        roots: info.roots,
      });
    }

    if (action === 'ensure_category') {
      const productType = String(body.productType ?? '') as ProductTypeId;
      const categoryName = String(body.name ?? '').trim();
      if (!VALID_PRODUCT_TYPES.has(productType) || !categoryName) {
        return jsonResponse(req, 400, {
          ok: false,
          error: 'Valid product type and category name are required.',
        });
      }

      const result = await ensureCategoryAndDriveFolder(supabaseAdmin, productType, categoryName);

      // Sync store_config category_filters cleanly
      const { data: cfgRow } = await supabaseAdmin
        .from('store_config')
        .select('value')
        .eq('key', 'category_filters')
        .maybeSingle();

      const currentCfg = (cfgRow?.value ?? {}) as Record<string, string[]>;
      const list = Array.isArray(currentCfg[productType]) ? currentCfg[productType] : [];
      if (!list.some((item) => item.toLowerCase() === result.normalizedName.toLowerCase())) {
        currentCfg[productType] = [...list, result.normalizedName];
        await supabaseAdmin.from('store_config').upsert(
          {
            key: 'category_filters',
            value: currentCfg,
            updated_at: new Date().toISOString(),
          },
          { onConflict: 'key' }
        );
      }

      await supabaseAdmin.from('admin_logs').insert({
        id: `log-${Date.now()}-cat`,
        actor_email: adminAuth.email,
        action: `Created/verified ${productType} category`,
        target_name: result.normalizedName,
        timestamp: new Date().toISOString(),
      });

      return jsonResponse(req, 200, {
        ok: true,
        ...result,
      });
    }

    if (action === 'save_product') {
      const payload = (body.product ?? {}) as Record<string, unknown>;
      const name = String(payload.name ?? '').trim();
      const category = String(payload.category ?? '') as ProductTypeId;
      const subCategory = String(payload.subCategory ?? 'General').trim() || 'General';
      const status = String(payload.status ?? 'draft');

      if (!name) {
        return jsonResponse(req, 400, { ok: false, error: 'Product name is required.' });
      }
      if (!VALID_PRODUCT_TYPES.has(category)) {
        return jsonResponse(req, 400, { ok: false, error: 'Invalid product type.' });
      }
      if (!VALID_STATUSES.has(status)) {
        return jsonResponse(req, 400, { ok: false, error: 'Invalid publication status.' });
      }

      const nowIso = new Date().toISOString();
      const rawId = typeof payload.id === 'string' && payload.id.trim() ? payload.id.trim() : '';
      const productId = rawId || `${category}-${slugifyText(name)}-${crypto.randomUUID().slice(0, 6)}`;
      const baseSlug =
        typeof payload.slug === 'string' && payload.slug.trim()
          ? slugifyText(payload.slug)
          : slugifyText(name);

      const { data: existingProduct } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('id', productId)
        .maybeSingle();

      // Ensure unique slug if creating new or changing name
      let slug = baseSlug;
      const { data: slugConflict } = await supabaseAdmin
        .from('products')
        .select('id')
        .eq('slug', slug)
        .neq('id', productId)
        .maybeSingle();
      if (slugConflict) {
        slug = `${baseSlug}-${productId.slice(-4)}`;
      }

      const catInfo = await ensureCategoryAndDriveFolder(supabaseAdmin, category, subCategory);

      const generateEdgePid = (): string => {
        const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
        const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
        const digits = '0123456789';
        const bytes = new Uint8Array(16);
        crypto.getRandomValues(bytes);
        const out: string[] = [];
        for (let i = 0; i < 12; i += 1) {
          out.push(chars[bytes[i] % chars.length]);
        }
        if (!out.some((c) => c >= 'A' && c <= 'Z')) {
          out[bytes[12] % 12] = letters[bytes[13] % letters.length];
        }
        if (!out.some((c) => c >= '0' && c <= '9')) {
          out[bytes[14] % 12] = digits[bytes[15] % digits.length];
        }
        return out.join('');
      };

      const existingCode =
        typeof existingProduct?.product_code === 'string' &&
        /^[A-Z0-9]{12}$/.test(existingProduct.product_code) &&
        /[A-Z]/.test(existingProduct.product_code) &&
        /[0-9]/.test(existingProduct.product_code)
          ? existingProduct.product_code
          : '';

      let productCode = existingCode;
      if (!productCode) {
        for (let attempt = 0; attempt < 10; attempt += 1) {
          const candidate = generateEdgePid();
          const { data: codeConflict } = await supabaseAdmin
            .from('products')
            .select('id')
            .eq('product_code', candidate)
            .maybeSingle();
          if (!codeConflict) {
            productCode = candidate;
            break;
          }
        }
      }

      const row = {
        id: productId,
        ...(productCode ? { product_code: productCode } : {}),
        slug,
        name,
        category,
        category_id: catInfo.categoryId,
        sub_category: catInfo.normalizedName,
        developer_or_author: String(
          payload.developerOrAuthor ?? existingProduct?.developer_or_author ?? 'HEAVEN Studio'
        ).trim(),
        publisher_info: String(
          payload.publisherInfo ?? existingProduct?.publisher_info ?? 'HEAVEN Cloud Labs'
        ).trim(),
        short_description: String(
          payload.shortDescription ?? existingProduct?.short_description ?? ''
        ).trim(),
        about: String(
          payload.about ?? payload.shortDescription ?? existingProduct?.about ?? ''
        ).trim(),
        whats_new: String(payload.whatsNew ?? existingProduct?.whats_new ?? 'Initial release.').trim(),
        features: Array.isArray(payload.features)
          ? payload.features
          : existingProduct?.features ?? [],
        requirements: Array.isArray(payload.requirements)
          ? payload.requirements
          : existingProduct?.requirements ?? [],
        permissions: Array.isArray(payload.permissions)
          ? payload.permissions
          : existingProduct?.permissions ?? [],
        privacy_policy_summary:
          payload.privacyPolicySummary !== undefined
            ? payload.privacyPolicySummary
            : existingProduct?.privacy_policy_summary ?? null,
        license_info:
          payload.licenseInfo !== undefined
            ? payload.licenseInfo
            : existingProduct?.license_info ?? null,
        license_type:
          payload.licenseType !== undefined
            ? String(payload.licenseType)
            : existingProduct?.license_type ?? 'HEAVEN Standard Digital License',
        polygon_count:
          payload.polygonCount !== undefined
            ? payload.polygonCount
            : existingProduct?.polygon_count ?? null,
        page_count:
          payload.pageCount !== undefined ? payload.pageCount : existingProduct?.page_count ?? null,
        reading_preview: Array.isArray(payload.readingPreview)
          ? payload.readingPreview
          : existingProduct?.reading_preview ?? [],
        formats: Array.isArray(payload.formats) ? payload.formats : existingProduct?.formats ?? [],
        platforms: Array.isArray(payload.platforms)
          ? payload.platforms
          : existingProduct?.platforms ?? [],
        languages: Array.isArray(payload.languages)
          ? payload.languages
          : existingProduct?.languages ?? ['English'],
        tags: Array.isArray(payload.tags) ? payload.tags : existingProduct?.tags ?? [],
        version: String(payload.version ?? existingProduct?.version ?? '1.0.0').trim() || '1.0.0',
        version_history: Array.isArray(payload.versionHistory)
          ? payload.versionHistory
          : existingProduct?.version_history ?? [],
        download_size: String(
          payload.downloadSize ?? existingProduct?.download_size ?? 'Pending upload'
        ).trim(),
        file_name: String(payload.fileName ?? existingProduct?.file_name ?? '').trim(),
        file_data_url: null,
        price_cents: Math.max(0, Number(payload.priceCents ?? existingProduct?.price_cents ?? 0)),
        artwork_url: String(payload.artworkUrl ?? existingProduct?.artwork_url ?? ''),
        artwork_variant: String(
          payload.artworkVariant ?? existingProduct?.artwork_variant ?? 'monolith'
        ),
        screenshots: Array.isArray(payload.screenshots)
          ? payload.screenshots
          : existingProduct?.screenshots ?? [],
        keywords: Array.isArray(payload.keywords)
          ? payload.keywords
          : existingProduct?.keywords ?? [],
        featured: Boolean(payload.featured ?? existingProduct?.featured ?? false),
        popular: Boolean(payload.popular ?? existingProduct?.popular ?? false),
        collection_ids: Array.isArray(payload.collectionIds)
          ? payload.collectionIds
          : existingProduct?.collection_ids ?? [],
        status,
        created_at: existingProduct?.created_at ?? nowIso,
        updated_at: nowIso,
      };

      const seoExtensions: Record<string, unknown> = {
        seo_title:
          payload.seoTitle !== undefined
            ? String(payload.seoTitle ?? '').trim() || null
            : existingProduct?.seo_title ?? null,
        seo_description:
          payload.seoDescription !== undefined
            ? String(payload.seoDescription ?? '').trim() || null
            : existingProduct?.seo_description ?? null,
        isbn:
          payload.isbn !== undefined
            ? String(payload.isbn ?? '').trim() || null
            : existingProduct?.isbn ?? null,
        trailer_url:
          payload.trailerUrl !== undefined
            ? String(payload.trailerUrl ?? '').trim() || null
            : existingProduct?.trailer_url ?? null,
        usage_rights:
          payload.usageRights !== undefined
            ? String(payload.usageRights ?? '').trim() || null
            : existingProduct?.usage_rights ?? null,
        compatibility:
          payload.compatibility !== undefined
            ? String(payload.compatibility ?? '').trim() || null
            : existingProduct?.compatibility ?? null,
        engine_or_tool:
          payload.engineOrTool !== undefined
            ? String(payload.engineOrTool ?? '').trim() || null
            : existingProduct?.engine_or_tool ?? null,
      };

      let { error: upsertErr } = await supabaseAdmin
        .from('products')
        .upsert({ ...row, ...seoExtensions }, { onConflict: 'id' });

      // Fallback cleanly if SEO columns migration has not yet been applied
      if (upsertErr && /column .* does not exist/i.test(upsertErr.message || '')) {
        const retry = await supabaseAdmin.from('products').upsert(row, { onConflict: 'id' });
        upsertErr = retry.error;
      }

      if (upsertErr) {
        return jsonResponse(req, 500, { ok: false, error: upsertErr.message });
      }

      if (status === 'published' || existingProduct?.status === 'published') {
        const siteUrl = (Deno.env.get('SITE_URL') ?? 'https://heavencloudstore.vercel.app')
          .trim()
          .replace(/\/+$/, '');
        const subSlug = slugifyText(catInfo.normalizedName);
        await pingIndexNow([
          `${siteUrl}/${category}/${slug}`,
          `${siteUrl}/${category}`,
          ...(subSlug ? [`${siteUrl}/${category}/category/${subSlug}`] : []),
        ]);
      }

      const syncResult = await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, productId);

      const { data: updatedProduct } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('id', productId)
        .single();

      await supabaseAdmin.from('admin_logs').insert({
        id: `log-${Date.now()}-prod`,
        actor_email: adminAuth.email,
        action: existingProduct ? `Updated product (${status})` : `Created product (${status})`,
        target_name: name,
        timestamp: nowIso,
      });

      return jsonResponse(req, 200, {
        ok: true,
        product: updatedProduct,
        drive: syncResult,
      });
    }

    if (action === 'set_status') {
      const productId = String(body.productId ?? '');
      const status = String(body.status ?? '');
      if (!productId || !VALID_STATUSES.has(status)) {
        return jsonResponse(req, 400, { ok: false, error: 'Valid productId and status required.' });
      }

      const { data: prod } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('id', productId)
        .maybeSingle();
      if (!prod) {
        return jsonResponse(req, 404, { ok: false, error: 'Product not found.' });
      }

      const nowIso = new Date().toISOString();
      await supabaseAdmin
        .from('products')
        .update({ status, updated_at: nowIso })
        .eq('id', productId);

      await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, productId);

      if (status === 'published' || prod.status === 'published') {
        const siteUrl = (Deno.env.get('SITE_URL') ?? 'https://heavencloudstore.vercel.app')
          .trim()
          .replace(/\/+$/, '');
        await pingIndexNow([
          `${siteUrl}/${prod.category}/${prod.slug}`,
          `${siteUrl}/${prod.category}`,
        ]);
      }

      await supabaseAdmin.from('admin_logs').insert({
        id: `log-${Date.now()}-status`,
        actor_email: adminAuth.email,
        action: `Changed status to ${status}`,
        target_name: prod.name,
        timestamp: nowIso,
      });

      return jsonResponse(req, 200, { ok: true, productId, status });
    }

    if (action === 'delete_product') {
      const productId = String(body.productId ?? '');
      const deleteDriveFolder = body.deleteDriveFolder !== false;
      if (!productId) {
        return jsonResponse(req, 400, { ok: false, error: 'Product ID required.' });
      }

      const { data: prod } = await supabaseAdmin
        .from('products')
        .select('id, name, drive_folder_id')
        .eq('id', productId)
        .maybeSingle();

      if (!prod) {
        return jsonResponse(req, 404, { ok: false, error: 'Product not found.' });
      }

      if (deleteDriveFolder && prod.drive_folder_id) {
        await deleteDriveFile(prod.drive_folder_id).catch(() => {});
      }

      const { error: delErr } = await supabaseAdmin
        .from('products')
        .delete()
        .eq('id', productId);
      if (delErr) {
        return jsonResponse(req, 500, { ok: false, error: delErr.message });
      }

      await supabaseAdmin.from('admin_logs').insert({
        id: `log-${Date.now()}-del`,
        actor_email: adminAuth.email,
        action: 'Deleted product & Drive files',
        target_name: prod.name,
        timestamp: new Date().toISOString(),
      });

      return jsonResponse(req, 200, { ok: true, productId });
    }

    if (action === 'delete_media') {
      const mediaId = String(body.mediaId ?? '');
      if (!mediaId) {
        return jsonResponse(req, 400, { ok: false, error: 'Media ID is required.' });
      }

      const { data: mediaRow } = await supabaseAdmin
        .from('product_media')
        .select('*')
        .eq('id', mediaId)
        .maybeSingle();

      if (!mediaRow) {
        return jsonResponse(req, 404, { ok: false, error: 'Media item not found.' });
      }

      if (mediaRow.drive_file_id) {
        await deleteDriveFile(mediaRow.drive_file_id).catch(() => {});
      }

      await supabaseAdmin.from('product_media').delete().eq('id', mediaId);

      if (mediaRow.product_id) {
        if (mediaRow.media_type === 'icon') {
          await supabaseAdmin
            .from('products')
            .update({ artwork_url: '', artwork_variant: 'monolith' })
            .eq('id', mediaRow.product_id);
        } else if (mediaRow.media_type === 'screenshot' || mediaRow.media_type === 'preview') {
          const { data: remainingShots } = await supabaseAdmin
            .from('product_media')
            .select('id')
            .eq('product_id', mediaRow.product_id)
            .in('media_type', ['screenshot', 'preview'])
            .order('sort_order', { ascending: true });
          const shotUrls = (remainingShots ?? []).map(
            (s) => `${supabaseUrl}/functions/v1/drive-media?id=${s.id}`
          );
          await supabaseAdmin
            .from('products')
            .update({ screenshots: shotUrls })
            .eq('id', mediaRow.product_id);
        }
        await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, mediaRow.product_id);
      }

      return jsonResponse(req, 200, { ok: true, mediaId });
    }

    if (action === 'init_package_upload') {
      const productId = String(body.productId ?? '');
      const version = String(body.version ?? '').trim();
      const rawFileName = String(body.fileName ?? '').trim();
      const totalBytes = Number(body.fileSizeBytes ?? 0);
      const sha256Checksum = body.sha256Checksum ? String(body.sha256Checksum) : null;
      const md5Checksum = body.md5Checksum ? String(body.md5Checksum) : null;
      const headerBase64 = typeof body.headerBase64 === 'string' ? body.headerBase64 : '';
      const tailBase64 = typeof body.tailBase64 === 'string' ? body.tailBase64 : '';

      if (!productId || !version || !rawFileName || !Number.isFinite(totalBytes) || totalBytes <= 0) {
        return jsonResponse(req, 400, {
          ok: false,
          error: 'Product ID, version, file name, and positive file size are required.',
        });
      }

      const { data: product, error: prodErr } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('id', productId)
        .maybeSingle();

      if (prodErr || !product) {
        return jsonResponse(req, 404, { ok: false, error: 'Product not found.' });
      }

      const headerBytes = headerBase64 ? decodeBase64Bytes(headerBase64) : undefined;
      const tailBytes = tailBase64 ? decodeBase64Bytes(tailBase64) : undefined;
      const pkgCheck = validatePackageExtensionAndHeader(
        product.category as ProductTypeId,
        rawFileName,
        headerBytes,
        tailBytes
      );
      if (!pkgCheck.valid) {
        return jsonResponse(req, 400, { ok: false, error: pkgCheck.error });
      }

      const safeFileName = sanitizeStorageFileName(rawFileName, `${product.slug}-${version}`);
      const { folders } = await ensureProductFoldersSynced(supabaseAdmin, productId);
      const versionFolder = await ensureFolder(version, folders.versionsFolderId);

      // Duplicate detection inside version folder
      const duplicate = await findDuplicateInFolder(
        versionFolder.id,
        safeFileName,
        md5Checksum ?? undefined
      );

      // Mark product uploading
      await supabaseAdmin
        .from('products')
        .update({ upload_status: 'uploading', upload_error: null })
        .eq('id', productId);

      const sessionUri = await initResumableDriveUpload({
        parentId: versionFolder.id,
        fileName: safeFileName,
        mimeType: pkgCheck.mimeType,
        totalBytes,
        existingFileId: duplicate?.id ?? null,
      });

      const sessionId = crypto.randomUUID();
      const { error: sessErr } = await supabaseAdmin.from('drive_upload_sessions').insert({
        id: sessionId,
        product_id: productId,
        version,
        file_name: safeFileName,
        file_format: pkgCheck.format,
        mime_type: pkgCheck.mimeType,
        total_bytes: totalBytes,
        uploaded_bytes: 0,
        sha256_checksum: sha256Checksum,
        drive_folder_id: versionFolder.id,
        drive_session_uri: sessionUri,
        status: 'active',
        created_by: adminAuth.userId,
      });

      if (sessErr) {
        return jsonResponse(req, 500, { ok: false, error: sessErr.message });
      }

      return jsonResponse(req, 200, {
        ok: true,
        sessionId,
        chunkSize: 2 * 1024 * 1024,
        replacedDuplicate: Boolean(duplicate),
        fileFormat: pkgCheck.format,
        mimeType: pkgCheck.mimeType,
        versionFolderId: versionFolder.id,
      });
    }

    if (action === 'fail_package_upload') {
      const sessionId = String(body.sessionId ?? '');
      const errorMessage = String(body.error ?? 'Upload failed');
      if (sessionId) {
        const { data: session } = await supabaseAdmin
          .from('drive_upload_sessions')
          .update({ status: 'failed', updated_at: new Date().toISOString() })
          .eq('id', sessionId)
          .select('product_id')
          .maybeSingle();

        if (session?.product_id) {
          await supabaseAdmin
            .from('products')
            .update({ upload_status: 'failed', upload_error: errorMessage })
            .eq('id', session.product_id);
        }
      }
      return jsonResponse(req, 200, { ok: true });
    }

    if (action === 'upload_media_base64') {
      // Convenient for server-to-server / migration calls that pass small encoded assets
      const mediaType = String(body.mediaType ?? '') as MediaKind;
      const productId = body.productId ? String(body.productId) : null;
      const collectionId = body.collectionId ? String(body.collectionId) : null;
      const sortOrder = Number(body.sortOrder ?? 0) || 0;
      const fileName = String(body.fileName ?? `${mediaType}.webp`);
      const dataBase64 = String(body.dataBase64 ?? '');

      if (!dataBase64) {
        return jsonResponse(req, 400, { ok: false, error: 'Base64 media payload is required.' });
      }

      const rawBytes = decodeBase64Bytes(dataBase64);
      const validation = validateMediaUpload(mediaType, fileName, rawBytes);
      if (!validation.valid) {
        return jsonResponse(req, 400, { ok: false, error: validation.error });
      }

      const safeName = sanitizeStorageFileName(fileName, `${mediaType}.webp`);
      let targetFolderId = '';

      if (mediaType === 'collection_hero') {
        if (!collectionId) {
          return jsonResponse(req, 400, { ok: false, error: 'Collection ID is required.' });
        }
        const roots = await resolveHeavenRoots();
        const collectionsRoot = await ensureFolder('Collections', roots.appId);
        const colFolder = await ensureFolder(collectionId, collectionsRoot.id);
        targetFolderId = colFolder.id;
      } else {
        if (!productId) {
          return jsonResponse(req, 400, { ok: false, error: 'Product ID is required.' });
        }
        const { folders } = await ensureProductFoldersSynced(supabaseAdmin, productId);
        targetFolderId =
          mediaType === 'icon'
            ? folders.iconFolderId
            : mediaType === 'screenshot'
            ? folders.screenshotsFolderId
            : mediaType === 'preview'
            ? folders.previewsFolderId
            : folders.promotionalFolderId;
      }

      const uploaded = await uploadSmallDriveFile({
        parentId: targetFolderId,
        fileName: safeName,
        mimeType: validation.mimeType,
        bytes: validation.processedBytes,
      });

      // Reuse existing row if icon or matching collection_hero/sort_order
      let existingMediaId: string | null = null;
      if (mediaType === 'collection_hero' && collectionId) {
        const { data: existingHero } = await supabaseAdmin
          .from('product_media')
          .select('id')
          .eq('collection_id', collectionId)
          .eq('media_type', 'collection_hero')
          .maybeSingle();
        existingMediaId = existingHero?.id ?? null;
      } else if (productId && mediaType === 'icon') {
        const { data: existingIcon } = await supabaseAdmin
          .from('product_media')
          .select('id')
          .eq('product_id', productId)
          .eq('media_type', 'icon')
          .maybeSingle();
        existingMediaId = existingIcon?.id ?? null;
      } else if (productId) {
        const { data: existingShot } = await supabaseAdmin
          .from('product_media')
          .select('id')
          .eq('product_id', productId)
          .eq('media_type', mediaType)
          .eq('file_name', safeName)
          .maybeSingle();
        existingMediaId = existingShot?.id ?? null;
      }

      const mediaId = existingMediaId ?? crypto.randomUUID();
      await supabaseAdmin.from('product_media').upsert(
        {
          id: mediaId,
          product_id: productId,
          collection_id: collectionId,
          media_type: mediaType,
          file_name: safeName,
          mime_type: validation.mimeType,
          file_size_bytes: validation.processedBytes.length,
          drive_folder_id: targetFolderId,
          drive_file_id: uploaded.id,
          sort_order: sortOrder,
        },
        { onConflict: 'id' }
      );

      const mediaUrl = `${supabaseUrl}/functions/v1/drive-media?id=${mediaId}`;
      if (mediaType === 'collection_hero' && collectionId) {
        await supabaseAdmin
          .from('collections')
          .update({ hero_image_url: mediaUrl })
          .eq('id', collectionId);
      } else if (productId) {
        if (mediaType === 'icon') {
          await supabaseAdmin
            .from('products')
            .update({
              artwork_url: mediaUrl,
              artwork_variant: 'image',
              updated_at: new Date().toISOString(),
            })
            .eq('id', productId);
        } else if (mediaType === 'screenshot') {
          const { data: allShots } = await supabaseAdmin
            .from('product_media')
            .select('id')
            .eq('product_id', productId)
            .eq('media_type', 'screenshot')
            .order('sort_order', { ascending: true });
          const shotUrls = (allShots ?? []).map(
            (s) => `${supabaseUrl}/functions/v1/drive-media?id=${s.id}`
          );
          await supabaseAdmin
            .from('products')
            .update({ screenshots: shotUrls })
            .eq('id', productId);
        }
        await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, productId);
      }

      return jsonResponse(req, 200, {
        ok: true,
        mediaId,
        mediaUrl,
        driveFileId: uploaded.id,
        driveFolderId: targetFolderId,
      });
    }

    if (action === 'upload_small_package') {
      // Used for <= 5MB binaries when single-shot upload is cleaner
      const productId = String(body.productId ?? '');
      const version = String(body.version ?? '').trim();
      const releaseNotes = String(body.releaseNotes ?? '').trim();
      const rawFileName = String(body.fileName ?? '').trim();
      const dataBase64 = String(body.dataBase64 ?? '');

      if (!productId || !version || !rawFileName || !dataBase64) {
        return jsonResponse(req, 400, {
          ok: false,
          error: 'productId, version, fileName, and dataBase64 are required.',
        });
      }

      const { data: product } = await supabaseAdmin
        .from('products')
        .select('*')
        .eq('id', productId)
        .maybeSingle();

      if (!product) {
        return jsonResponse(req, 404, { ok: false, error: 'Product not found.' });
      }

      const bytes = decodeBase64Bytes(dataBase64);
      const check = validatePackageExtensionAndHeader(
        product.category as ProductTypeId,
        rawFileName,
        bytes
      );
      if (!check.valid) {
        return jsonResponse(req, 400, { ok: false, error: check.error });
      }

      const safeFileName = sanitizeStorageFileName(rawFileName, `${product.slug}-${version}`);
      const sha256 = await computeSha256Hex(bytes);
      const { folders } = await ensureProductFoldersSynced(supabaseAdmin, productId);
      const versionFolder = await ensureFolder(version, folders.versionsFolderId);

      const uploaded = await uploadSmallDriveFile({
        parentId: versionFolder.id,
        fileName: safeFileName,
        mimeType: check.mimeType,
        bytes,
      });

      const nowIso = new Date().toISOString();
      const releaseDate = nowIso.slice(0, 10);
      const sizeLabel = formatBytesLabel(bytes.length);
      const notes = releaseNotes || product.whats_new || `Version ${version} release.`;

      await supabaseAdmin
        .from('product_versions')
        .update({ is_current: false, updated_at: nowIso })
        .eq('product_id', productId);

      await supabaseAdmin.from('product_versions').upsert(
        {
          product_id: productId,
          version,
          release_date: releaseDate,
          release_notes: notes,
          file_name: safeFileName,
          file_format: check.format,
          file_size_bytes: bytes.length,
          file_size_label: sizeLabel,
          mime_type: check.mimeType,
          sha256_checksum: sha256,
          md5_checksum: uploaded.md5Checksum ?? null,
          drive_folder_id: versionFolder.id,
          drive_file_id: uploaded.id,
          upload_status: 'ready',
          is_current: true,
          updated_at: nowIso,
        },
        { onConflict: 'product_id,version' }
      );

      const existingHistory = Array.isArray(product.version_history) ? product.version_history : [];
      const nextHistory = [
        {
          version,
          releaseDate,
          releaseNotes: notes,
          fileSize: sizeLabel,
          fileName: safeFileName,
        },
        ...existingHistory.filter((v: { version?: string }) => v.version !== version),
      ];
      const existingFormats = Array.isArray(product.formats) ? product.formats : [];
      const mergedFormats = existingFormats.includes(check.format)
        ? existingFormats
        : [check.format, ...existingFormats];

      await supabaseAdmin
        .from('products')
        .update({
          version,
          whats_new: notes,
          download_size: sizeLabel,
          file_name: safeFileName,
          file_data_url: null,
          formats: mergedFormats,
          version_history: nextHistory,
          download_available: true,
          upload_status: 'ready',
          upload_error: null,
          updated_at: nowIso,
        })
        .eq('id', productId);

      await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, productId);

      return jsonResponse(req, 200, {
        ok: true,
        productId,
        version,
        fileName: safeFileName,
        fileSizeLabel: sizeLabel,
        driveFileId: uploaded.id,
        driveFolderId: versionFolder.id,
      });
    }

    if (action === 'sync_product_json') {
      const productId = String(body.productId ?? '');
      if (!productId) {
        return jsonResponse(req, 400, { ok: false, error: 'Product ID required.' });
      }
      const syncResult = await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, productId);
      return jsonResponse(req, 200, { ok: true, ...syncResult });
    }

    if (action === 'reconcile') {
      const roots = await resolveHeavenRoots();
      const { data: allProducts } = await supabaseAdmin.from('products').select('*');
      const { data: allVersions } = await supabaseAdmin.from('product_versions').select('*');
      const { data: allMedia } = await supabaseAdmin.from('product_media').select('*');

      const repairedProducts: string[] = [];
      const missingDriveBinaries: Array<{ productId: string; version: string; fileName: string }> =
        [];
      const missingDriveMedia: Array<{ productId: string | null; mediaId: string; fileName: string }> =
        [];

      for (const product of allProducts ?? []) {
        const folderMissing = product.drive_folder_id
          ? !(await getFileMetadata(product.drive_folder_id))
          : true;
        const jsonMissing = product.drive_json_file_id
          ? !(await getFileMetadata(product.drive_json_file_id))
          : true;

        if (folderMissing || jsonMissing) {
          await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, product.id);
          repairedProducts.push(product.id);
        }
      }

      for (const ver of allVersions ?? []) {
        if (ver.drive_file_id) {
          const meta = await getFileMetadata(ver.drive_file_id);
          if (!meta) {
            missingDriveBinaries.push({
              productId: ver.product_id,
              version: ver.version,
              fileName: ver.file_name,
            });
            await supabaseAdmin
              .from('product_versions')
              .update({ upload_status: 'missing_binary', updated_at: new Date().toISOString() })
              .eq('id', ver.id);
            if (ver.is_current) {
              await supabaseAdmin
                .from('products')
                .update({
                  download_available: false,
                  upload_status: 'missing_binary',
                })
                .eq('id', ver.product_id);
            }
          }
        }
      }

      for (const med of allMedia ?? []) {
        const meta = await getFileMetadata(med.drive_file_id);
        if (!meta) {
          missingDriveMedia.push({
            productId: med.product_id,
            mediaId: med.id,
            fileName: med.file_name,
          });
        }
      }

      const report = {
        totalProducts: (allProducts ?? []).length,
        repairedProductFoldersOrJson: repairedProducts,
        missingDriveBinaries,
        missingDriveMedia,
        roots,
      };

      await supabaseAdmin.from('drive_sync_audits').insert({
        checked_by: adminAuth.userId,
        status:
          missingDriveBinaries.length === 0 && missingDriveMedia.length === 0
            ? 'healthy'
            : 'discrepancies_detected',
        summary: report,
      });

      await supabaseAdmin.from('admin_logs').insert({
        id: `log-${Date.now()}-rec`,
        actor_email: adminAuth.email,
        action: 'Ran Drive reconciliation audit',
        target_name: `${repairedProducts.length} repaired, ${missingDriveBinaries.length} missing binaries`,
        timestamp: new Date().toISOString(),
      });

      return jsonResponse(req, 200, { ok: true, report });
    }

    if (action === 'inspect_drive_tree') {
      const roots = await resolveHeavenRoots();
      const summary: Record<string, unknown[]> = {};
      for (const [key, folderId] of Object.entries(roots.types)) {
        const children = await listFolderChildren(folderId);
        summary[key] = children.map((c) => ({ id: c.id, name: c.name, mimeType: c.mimeType }));
      }
      return jsonResponse(req, 200, { ok: true, roots, typeChildren: summary });
    }

    const extendedResult = await handleAdminExtendedAction(action, body, {
      supabaseAdmin,
      supabaseUrl,
      adminUserId: adminAuth.userId,
      adminEmail: adminAuth.email,
    });
    if (extendedResult.handled) {
      return jsonResponse(
        req,
        extendedResult.status ?? 200,
        extendedResult.payload ?? { ok: true }
      );
    }

    return jsonResponse(req, 400, { ok: false, error: `Unsupported action: ${action}` });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unexpected server error.';
    return jsonResponse(req, 500, { ok: false, error: message });
  }
});
