import type { SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import {
  deleteDriveFile,
  getFileMetadata,
  resolveHeavenRoots,
  verifyDriveConnectivity,
} from './gdrive.ts';
import {
  ensureCategoryAndDriveFolder,
  slugifyText,
  syncProductJsonToDrive,
} from './productSync.ts';
import type { ProductTypeId } from './validation.ts';

const VALID_PRODUCT_TYPES = new Set(['apps', 'games', 'books', 'assets']);
const AUTHORIZED_ADMIN_EMAIL = 'tusharkantidasofficial@gmail.com';

export interface AdminOpsResult {
  handled: boolean;
  status?: number;
  payload?: Record<string, unknown>;
}

async function syncCategoryFiltersConfig(supabaseAdmin: SupabaseClient): Promise<void> {
  const { data: categories } = await supabaseAdmin
    .from('product_categories')
    .select('product_type, name, is_visible, status, display_order')
    .order('display_order', { ascending: true })
    .order('name', { ascending: true });

  const filters: Record<string, string[]> = {
    apps: ['For You', 'Top Charts'],
    games: ['For You', 'Top Charts'],
    books: ['For You', 'Popular'],
    assets: ['For You', 'Featured'],
  };

  for (const cat of categories ?? []) {
    if (cat.is_visible === false || cat.status === 'hidden') continue;
    const typeKey = String(cat.product_type);
    if (!filters[typeKey]) continue;
    if (!filters[typeKey].some((item) => item.toLowerCase() === String(cat.name).toLowerCase())) {
      filters[typeKey].push(String(cat.name));
    }
  }

  await supabaseAdmin.from('store_config').upsert(
    {
      key: 'category_filters',
      value: filters,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'key' }
  );
}

export async function handleAdminExtendedAction(
  action: string,
  body: Record<string, unknown>,
  ctx: {
    supabaseAdmin: SupabaseClient;
    supabaseUrl: string;
    adminUserId: string;
    adminEmail: string;
  }
): Promise<AdminOpsResult> {
  const { supabaseAdmin, supabaseUrl, adminEmail } = ctx;
  const nowIso = new Date().toISOString();

  // ==================== 3. CATEGORIES MANAGEMENT ====================
  if (action === 'list_categories') {
    const [{ data: categories, error: catErr }, { data: products }] = await Promise.all([
      supabaseAdmin
        .from('product_categories')
        .select('*')
        .order('product_type', { ascending: true })
        .order('display_order', { ascending: true })
        .order('name', { ascending: true }),
      supabaseAdmin.from('products').select('id, category, category_id, sub_category'),
    ]);

    if (catErr) return { handled: true, status: 500, payload: { ok: false, error: catErr.message } };

    const countsById = new Map<string, number>();
    for (const p of products ?? []) {
      const catId = p.category_id ? String(p.category_id) : '';
      if (catId) {
        countsById.set(catId, (countsById.get(catId) ?? 0) + 1);
      }
    }

    const enriched = (categories ?? []).map((c) => {
      const fallbackCount = (products ?? []).filter(
        (p) =>
          !p.category_id &&
          p.category === c.product_type &&
          String(p.sub_category).toLowerCase() === String(c.name).toLowerCase()
      ).length;
      return {
        ...c,
        productCount: (countsById.get(String(c.id)) ?? 0) + fallbackCount,
      };
    });

    return { handled: true, status: 200, payload: { ok: true, categories: enriched } };
  }

  if (action === 'update_category') {
    const categoryId = String(body.categoryId ?? '').trim();
    const name = String(body.name ?? '').trim();
    const productType = String(body.productType ?? '') as ProductTypeId;
    const description = String(body.description ?? '').trim();
    const displayOrder = Number(body.displayOrder ?? 0) || 0;
    const isVisible = body.isVisible !== false;

    if (!categoryId || !name || !VALID_PRODUCT_TYPES.has(productType)) {
      return {
        handled: true,
        status: 400,
        payload: { ok: false, error: 'Category ID, valid name, and product type are required.' },
      };
    }

    const { data: existing } = await supabaseAdmin
      .from('product_categories')
      .select('*')
      .eq('id', categoryId)
      .maybeSingle();

    if (!existing) {
      return { handled: true, status: 404, payload: { ok: false, error: 'Category not found.' } };
    }

    const driveInfo = await ensureCategoryAndDriveFolder(supabaseAdmin, productType, name);
    const slug = slugifyText(name);

    const { error: updErr } = await supabaseAdmin
      .from('product_categories')
      .update({
        name,
        slug,
        product_type: productType,
        description,
        display_order: displayOrder,
        is_visible: isVisible,
        status: isVisible ? 'active' : 'hidden',
        drive_folder_id: driveInfo.driveFolderId,
        updated_at: nowIso,
      })
      .eq('id', categoryId);

    if (updErr) {
      return { handled: true, status: 500, payload: { ok: false, error: updErr.message } };
    }

    // Keep linked products aligned if category was renamed
    if (existing.name !== name) {
      await supabaseAdmin
        .from('products')
        .update({ sub_category: name, updated_at: nowIso })
        .eq('category_id', categoryId);
    }

    await syncCategoryFiltersConfig(supabaseAdmin);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-cat-upd`,
      actor_email: adminEmail,
      action: `Updated ${productType} category`,
      target_name: name,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, categoryId } };
  }

  if (action === 'delete_category') {
    const categoryId = String(body.categoryId ?? '').trim();
    if (!categoryId) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Category ID is required.' } };
    }

    const { data: existing } = await supabaseAdmin
      .from('product_categories')
      .select('*')
      .eq('id', categoryId)
      .maybeSingle();

    if (!existing) {
      return { handled: true, status: 404, payload: { ok: false, error: 'Category not found.' } };
    }

    const { count } = await supabaseAdmin
      .from('products')
      .select('id', { count: 'exact', head: true })
      .or(
        `category_id.eq.${categoryId},and(category.eq.${existing.product_type},sub_category.eq.${existing.name})`
      );

    if ((count ?? 0) > 0) {
      return {
        handled: true,
        status: 409,
        payload: {
          ok: false,
          error: `Cannot delete "${existing.name}" while ${count} product${
            count === 1 ? ' is' : 's are'
          } assigned to it.`,
        },
      };
    }

    const { error: delErr } = await supabaseAdmin
      .from('product_categories')
      .delete()
      .eq('id', categoryId);

    if (delErr) {
      return { handled: true, status: 500, payload: { ok: false, error: delErr.message } };
    }

    await syncCategoryFiltersConfig(supabaseAdmin);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-cat-del`,
      actor_email: adminEmail,
      action: `Deleted ${existing.product_type} category`,
      target_name: existing.name,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, categoryId } };
  }

  // ==================== 4. COLLECTIONS MANAGEMENT ====================
  if (action === 'save_collection') {
    const col = (body.collection ?? {}) as Record<string, unknown>;
    const title = String(col.title ?? '').trim();
    const subtitle = String(col.subtitle ?? '').trim();
    const description = String(col.description ?? '').trim();
    const category = String(col.category ?? 'all');
    const featured = Boolean(col.featured);
    const isVisible = col.isVisible !== false;
    const displayOrder = Number(col.displayOrder ?? 0) || 0;
    const heroImageUrl = String(col.heroImageUrl ?? '');
    const productIds = Array.isArray(body.productIds)
      ? body.productIds.map((id) => String(id))
      : null;

    if (!title) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Collection title is required.' } };
    }

    const rawId = typeof col.id === 'string' && col.id.trim() ? col.id.trim() : '';
    const collectionId = rawId || `col-${slugifyText(title)}-${crypto.randomUUID().slice(0, 5)}`;

    const { error: upErr } = await supabaseAdmin.from('collections').upsert(
      {
        id: collectionId,
        title,
        subtitle,
        description,
        category: VALID_PRODUCT_TYPES.has(category) ? category : 'all',
        hero_image_url: heroImageUrl,
        featured,
        is_visible: isVisible,
        display_order: displayOrder,
      },
      { onConflict: 'id' }
    );

    if (upErr) {
      return { handled: true, status: 500, payload: { ok: false, error: upErr.message } };
    }

    if (productIds) {
      const desiredSet = new Set(productIds);
      const { data: allProds } = await supabaseAdmin
        .from('products')
        .select('id, collection_ids');

      for (const p of allProds ?? []) {
        const currentIds = Array.isArray(p.collection_ids) ? (p.collection_ids as string[]) : [];
        const hasNow = currentIds.includes(collectionId);
        const shouldHave = desiredSet.has(String(p.id));
        if (hasNow !== shouldHave) {
          const nextIds = shouldHave
            ? [...currentIds, collectionId]
            : currentIds.filter((cid) => cid !== collectionId);
          await supabaseAdmin
            .from('products')
            .update({ collection_ids: nextIds, updated_at: nowIso })
            .eq('id', p.id);
        }
      }
    }

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-col`,
      actor_email: adminEmail,
      action: rawId ? 'Updated collection' : 'Created collection',
      target_name: title,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, collectionId } };
  }

  if (action === 'reorder_collections') {
    const orderedIds = Array.isArray(body.orderedIds) ? body.orderedIds.map(String) : [];
    for (let idx = 0; idx < orderedIds.length; idx++) {
      await supabaseAdmin
        .from('collections')
        .update({ display_order: idx + 1 })
        .eq('id', orderedIds[idx]);
    }
    return { handled: true, status: 200, payload: { ok: true } };
  }

  if (action === 'delete_collection') {
    const collectionId = String(body.collectionId ?? '').trim();
    if (!collectionId) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Collection ID is required.' } };
    }

    const { data: existing } = await supabaseAdmin
      .from('collections')
      .select('id, title')
      .eq('id', collectionId)
      .maybeSingle();

    if (!existing) {
      return { handled: true, status: 404, payload: { ok: false, error: 'Collection not found.' } };
    }

    const { data: mediaRows } = await supabaseAdmin
      .from('product_media')
      .select('id, drive_file_id')
      .eq('collection_id', collectionId);

    for (const m of mediaRows ?? []) {
      if (m.drive_file_id) {
        await deleteDriveFile(m.drive_file_id).catch(() => {});
      }
    }

    const { data: allProds } = await supabaseAdmin
      .from('products')
      .select('id, collection_ids');

    for (const p of allProds ?? []) {
      const currentIds = Array.isArray(p.collection_ids) ? (p.collection_ids as string[]) : [];
      if (currentIds.includes(collectionId)) {
        await supabaseAdmin
          .from('products')
          .update({
            collection_ids: currentIds.filter((cid) => cid !== collectionId),
            updated_at: nowIso,
          })
          .eq('id', p.id);
      }
    }

    await supabaseAdmin.from('collections').delete().eq('id', collectionId);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-col-del`,
      actor_email: adminEmail,
      action: 'Deleted collection',
      target_name: existing.title,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, collectionId } };
  }

  // ==================== 5 & 6. FILES, MEDIA & VERSIONS ====================
  if (action === 'list_files_overview') {
    const [{ data: media }, { data: versions }, { data: audits }] = await Promise.all([
      supabaseAdmin
        .from('product_media')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('product_versions')
        .select('*')
        .order('created_at', { ascending: false }),
      supabaseAdmin
        .from('drive_sync_audits')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    const mappedMedia = (media ?? []).map((row) => ({
      id: row.id,
      productId: row.product_id,
      collectionId: row.collection_id,
      mediaType: row.media_type,
      fileName: row.file_name,
      mimeType: row.mime_type,
      fileSizeBytes: Number(row.file_size_bytes ?? 0),
      driveFolderId: row.drive_folder_id,
      driveFileId: row.drive_file_id,
      sortOrder: Number(row.sort_order ?? 0),
      url: `${supabaseUrl}/functions/v1/drive-media?id=${row.id}`,
      createdAt: row.created_at,
    }));

    return {
      handled: true,
      status: 200,
      payload: {
        ok: true,
        media: mappedMedia,
        versions: versions ?? [],
        audits: audits ?? [],
      },
    };
  }

  if (action === 'verify_single_file') {
    const driveFileId = String(body.driveFileId ?? '').trim();
    if (!driveFileId) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Drive file ID is required.' } };
    }
    const meta = await getFileMetadata(driveFileId);
    return {
      handled: true,
      status: 200,
      payload: {
        ok: true,
        exists: Boolean(meta),
        meta: meta
          ? {
              id: meta.id,
              name: meta.name,
              mimeType: meta.mimeType,
              size: meta.size,
              md5Checksum: meta.md5Checksum,
              modifiedTime: meta.modifiedTime,
            }
          : null,
      },
    };
  }

  if (action === 'update_version') {
    const versionId = String(body.versionId ?? '').trim();
    if (!versionId) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Version ID is required.' } };
    }

    const { data: ver } = await supabaseAdmin
      .from('product_versions')
      .select('*')
      .eq('id', versionId)
      .maybeSingle();

    if (!ver) {
      return { handled: true, status: 404, payload: { ok: false, error: 'Release version not found.' } };
    }

    const nextNotes =
      typeof body.releaseNotes === 'string' ? body.releaseNotes.trim() : ver.release_notes;
    const nextDate =
      typeof body.releaseDate === 'string' && body.releaseDate.trim()
        ? body.releaseDate.trim()
        : ver.release_date;
    const nextStatus =
      typeof body.status === 'string' && ['published', 'unpublished', 'archived'].includes(body.status)
        ? body.status
        : ver.status;
    const makeCurrent = body.isCurrent === true;

    if (makeCurrent) {
      await supabaseAdmin
        .from('product_versions')
        .update({ is_current: false, updated_at: nowIso })
        .eq('product_id', ver.product_id);
    }

    await supabaseAdmin
      .from('product_versions')
      .update({
        release_notes: nextNotes,
        release_date: nextDate,
        status: nextStatus,
        is_published: nextStatus === 'published',
        is_current: makeCurrent ? true : ver.is_current,
        updated_at: nowIso,
      })
      .eq('id', versionId);

    const { data: allProductVersions } = await supabaseAdmin
      .from('product_versions')
      .select('*')
      .eq('product_id', ver.product_id)
      .order('created_at', { ascending: false });

    const historyJson = (allProductVersions ?? []).map((v) => ({
      version: v.version,
      releaseDate: v.release_date,
      releaseNotes: v.release_notes,
      fileSize: v.file_size_label,
      fileName: v.file_name,
    }));

    const prodUpdate: Record<string, unknown> = {
      version_history: historyJson,
      updated_at: nowIso,
    };

    if (makeCurrent || ver.is_current) {
      prodUpdate.version = ver.version;
      prodUpdate.whats_new = nextNotes;
      prodUpdate.file_name = ver.file_name;
      prodUpdate.download_size = ver.file_size_label;
      prodUpdate.download_available =
        ver.upload_status === 'ready' && nextStatus === 'published';
    }

    await supabaseAdmin.from('products').update(prodUpdate).eq('id', ver.product_id);
    await syncProductJsonToDrive(supabaseAdmin, supabaseUrl, ver.product_id);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-ver`,
      actor_email: adminEmail,
      action: makeCurrent
        ? `Set current release v${ver.version}`
        : `Updated release v${ver.version} (${nextStatus})`,
      target_name: ver.file_name,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, versionId } };
  }

  // ==================== 7. USERS MANAGEMENT ====================
  if (action === 'list_users_directory') {
    const [{ data: profiles }, authUsersRes, { data: downloads }, { data: purchases }] =
      await Promise.all([
        supabaseAdmin.from('profiles').select('*').order('created_at', { ascending: false }),
        supabaseAdmin.auth.admin.listUsers({ page: 1, perPage: 500 }),
        supabaseAdmin.from('downloads').select('user_id'),
        supabaseAdmin.from('purchases').select('user_id, price_cents, payment_status'),
      ]);

    const authMap = new Map<
      string,
      { lastSignInAt: string | null; emailConfirmedAt: string | null }
    >();
    for (const au of authUsersRes.data?.users ?? []) {
      authMap.set(au.id, {
        lastSignInAt: au.last_sign_in_at ?? null,
        emailConfirmedAt: au.email_confirmed_at ?? null,
      });
    }

    const dlCount = new Map<string, number>();
    for (const d of downloads ?? []) {
      dlCount.set(d.user_id, (dlCount.get(d.user_id) ?? 0) + 1);
    }

    const orderCount = new Map<string, number>();
    const spentMap = new Map<string, number>();
    for (const p of purchases ?? []) {
      orderCount.set(p.user_id, (orderCount.get(p.user_id) ?? 0) + 1);
      if (p.payment_status !== 'refunded' && p.payment_status !== 'failed') {
        spentMap.set(p.user_id, (spentMap.get(p.user_id) ?? 0) + Number(p.price_cents ?? 0));
      }
    }

    const users = (profiles ?? []).map((prof) => {
      const authMeta = authMap.get(prof.id);
      return {
        id: prof.id,
        fullName: prof.full_name,
        email: prof.email,
        role: prof.role,
        verified: Boolean(prof.verified || authMeta?.emailConfirmedAt),
        status: prof.status ?? 'active',
        statusReason: prof.status_reason ?? null,
        statusUpdatedAt: prof.status_updated_at ?? null,
        createdAt: prof.created_at,
        lastSignInAt: authMeta?.lastSignInAt ?? null,
        downloadCount: dlCount.get(prof.id) ?? 0,
        purchaseCount: orderCount.get(prof.id) ?? 0,
        totalSpentCents: spentMap.get(prof.id) ?? 0,
      };
    });

    return { handled: true, status: 200, payload: { ok: true, users } };
  }

  if (action === 'get_user_activity') {
    const userId = String(body.userId ?? '').trim();
    if (!userId) {
      return { handled: true, status: 400, payload: { ok: false, error: 'User ID is required.' } };
    }

    const [{ data: downloads }, { data: purchases }, { data: reviews }, { data: reports }] =
      await Promise.all([
        supabaseAdmin
          .from('downloads')
          .select('*')
          .eq('user_id', userId)
          .order('downloaded_at', { ascending: false })
          .limit(20),
        supabaseAdmin
          .from('purchases')
          .select('*')
          .eq('user_id', userId)
          .order('purchased_at', { ascending: false })
          .limit(20),
        supabaseAdmin
          .from('product_reviews')
          .select('*')
          .eq('user_id', userId)
          .order('created_at', { ascending: false })
          .limit(10),
        supabaseAdmin
          .from('product_reports')
          .select('*')
          .eq('reporter_id', userId)
          .order('created_at', { ascending: false })
          .limit(10),
      ]);

    return {
      handled: true,
      status: 200,
      payload: {
        ok: true,
        activity: {
          downloads: downloads ?? [],
          purchases: purchases ?? [],
          reviews: reviews ?? [],
          reports: reports ?? [],
        },
      },
    };
  }

  if (action === 'update_user_status') {
    const userId = String(body.userId ?? '').trim();
    const status = String(body.status ?? '');
    const reason = String(body.reason ?? '').trim();

    if (!userId || !['active', 'restricted', 'suspended'].includes(status)) {
      return {
        handled: true,
        status: 400,
        payload: { ok: false, error: 'Valid user ID and status required.' },
      };
    }

    const { data: targetProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, email, role')
      .eq('id', userId)
      .maybeSingle();

    if (!targetProfile) {
      return { handled: true, status: 404, payload: { ok: false, error: 'User account not found.' } };
    }

    if (
      targetProfile.role === 'admin' ||
      targetProfile.email.toLowerCase() === AUTHORIZED_ADMIN_EMAIL
    ) {
      return {
        handled: true,
        status: 403,
        payload: { ok: false, error: 'Administrator accounts cannot be restricted or suspended here.' },
      };
    }

    await supabaseAdmin
      .from('profiles')
      .update({
        status,
        status_reason: reason || null,
        status_updated_at: nowIso,
      })
      .eq('id', userId);

    await supabaseAdmin.auth.admin.updateUserById(userId, {
      ban_duration: status === 'suspended' ? '876000h' : 'none',
    });

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-usr`,
      actor_email: adminEmail,
      action: `Set user status to ${status}`,
      target_name: targetProfile.email,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, userId, status } };
  }

  // ==================== 8. ORDERS & PAYMENTS ====================
  if (action === 'list_orders') {
    const [{ data: orders }, { data: profiles }] = await Promise.all([
      supabaseAdmin.from('purchases').select('*').order('purchased_at', { ascending: false }),
      supabaseAdmin.from('profiles').select('id, email, full_name'),
    ]);

    const userMap = new Map<string, { email: string; fullName: string }>();
    for (const p of profiles ?? []) {
      userMap.set(p.id, { email: p.email, fullName: p.full_name });
    }

    const enriched = (orders ?? []).map((o) => {
      const buyer = userMap.get(o.user_id);
      return {
        id: o.id,
        productId: o.product_id,
        productName: o.product_name,
        category: o.category,
        priceCents: Number(o.price_cents ?? 0),
        userId: o.user_id,
        buyerEmail: buyer?.email ?? 'Unknown account',
        buyerName: buyer?.fullName ?? 'Member',
        purchasedAt: o.purchased_at,
        receiptCode: o.receipt_code,
        paymentStatus: o.payment_status ?? 'paid',
        paymentProvider: o.payment_provider ?? 'HEAVEN Checkout',
        transactionRef: o.transaction_ref ?? o.receipt_code,
        refundedAt: o.refunded_at ?? null,
        refundReason: o.refund_reason ?? null,
      };
    });

    return { handled: true, status: 200, payload: { ok: true, orders: enriched } };
  }

  if (action === 'refund_order') {
    const orderId = String(body.orderId ?? '').trim();
    const reason = String(body.reason ?? '').trim() || 'Admin issued refund';

    if (!orderId) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Order ID is required.' } };
    }

    const { data: order } = await supabaseAdmin
      .from('purchases')
      .select('*')
      .eq('id', orderId)
      .maybeSingle();

    if (!order) {
      return { handled: true, status: 404, payload: { ok: false, error: 'Order not found.' } };
    }

    if (order.payment_status === 'refunded') {
      return { handled: true, status: 409, payload: { ok: false, error: 'Order is already refunded.' } };
    }

    if (order.payment_status && order.payment_status !== 'paid') {
      return {
        handled: true,
        status: 400,
        payload: { ok: false, error: 'Only paid orders can be refunded.' },
      };
    }

    await supabaseAdmin
      .from('purchases')
      .update({
        payment_status: 'refunded',
        refunded_at: nowIso,
        refund_reason: reason,
      })
      .eq('id', orderId);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-ref`,
      actor_email: adminEmail,
      action: 'Issued order refund',
      target_name: `${order.receipt_code} · ${order.product_name}`,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, orderId } };
  }

  // ==================== 10. REPORTS & REVIEWS MODERATION ====================
  if (action === 'list_moderation_data') {
    const [{ data: reports }, { data: reviews }, { data: prods }] = await Promise.all([
      supabaseAdmin.from('product_reports').select('*').order('created_at', { ascending: false }),
      supabaseAdmin.from('product_reviews').select('*').order('created_at', { ascending: false }),
      supabaseAdmin.from('products').select('id, name'),
    ]);

    const prodMap = new Map<string, string>();
    for (const p of prods ?? []) {
      prodMap.set(p.id, p.name);
    }

    const enrichedReports = (reports ?? []).map((r) => ({
      ...r,
      productName: r.product_name || (r.product_id ? prodMap.get(r.product_id) : '') || 'General listing',
    }));

    const enrichedReviews = (reviews ?? []).map((rv) => ({
      ...rv,
      productName: prodMap.get(rv.product_id) || rv.product_id,
    }));

    return {
      handled: true,
      status: 200,
      payload: { ok: true, reports: enrichedReports, reviews: enrichedReviews },
    };
  }

  if (action === 'moderate_report') {
    const reportId = String(body.reportId ?? '').trim();
    const status = String(body.status ?? '');
    const resolutionNote = String(body.resolutionNote ?? '').trim();

    if (!reportId || !['open', 'reviewing', 'resolved', 'dismissed'].includes(status)) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Invalid report update.' } };
    }

    const { data: rep } = await supabaseAdmin
      .from('product_reports')
      .select('id, product_name, reason')
      .eq('id', reportId)
      .maybeSingle();

    if (!rep) {
      return { handled: true, status: 404, payload: { ok: false, error: 'Report not found.' } };
    }

    await supabaseAdmin
      .from('product_reports')
      .update({
        status,
        resolution_note: resolutionNote || null,
        resolved_by: status === 'resolved' || status === 'dismissed' ? adminEmail : null,
        resolved_at: status === 'resolved' || status === 'dismissed' ? nowIso : null,
        updated_at: nowIso,
      })
      .eq('id', reportId);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-rep`,
      actor_email: adminEmail,
      action: `Marked report ${status}`,
      target_name: rep.product_name || rep.reason,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, reportId, status } };
  }

  if (action === 'moderate_review') {
    const reviewId = String(body.reviewId ?? '').trim();
    const status = String(body.status ?? '');
    const adminNote = String(body.adminNote ?? '').trim();

    if (!reviewId || !['published', 'hidden', 'flagged'].includes(status)) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Invalid review update.' } };
    }

    await supabaseAdmin
      .from('product_reviews')
      .update({
        status,
        admin_note: adminNote || null,
        updated_at: nowIso,
      })
      .eq('id', reviewId);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-rev`,
      actor_email: adminEmail,
      action: `Moderated review (${status})`,
      target_name: reviewId.slice(0, 8),
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, reviewId, status } };
  }

  if (action === 'delete_review') {
    const reviewId = String(body.reviewId ?? '').trim();
    if (!reviewId) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Review ID required.' } };
    }
    await supabaseAdmin.from('product_reviews').delete().eq('id', reviewId);
    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-revdel`,
      actor_email: adminEmail,
      action: 'Deleted review',
      target_name: reviewId.slice(0, 8),
      timestamp: nowIso,
    });
    return { handled: true, status: 200, payload: { ok: true, reviewId } };
  }

  // ==================== 12. STORE SETTINGS & SYSTEM HEALTH ====================
  if (action === 'get_system_health') {
    let driveStatus: {
      connected: boolean;
      accountEmail: string | null;
      rootFolderId: string | null;
      appFolderId: string | null;
      error?: string;
    } = { connected: false, accountEmail: null, rootFolderId: null, appFolderId: null };

    try {
      const info = await verifyDriveConnectivity();
      driveStatus = {
        connected: true,
        accountEmail: info.emailAddress,
        rootFolderId: info.roots.heavenId,
        appFolderId: info.roots.appId,
      };
    } catch (err) {
      driveStatus.error = err instanceof Error ? err.message : 'Drive check failed';
    }

    const [{ count: productCount, error: dbErr }, { data: storeCfg }] = await Promise.all([
      supabaseAdmin.from('products').select('id', { count: 'exact', head: true }),
      supabaseAdmin.from('store_config').select('value').eq('key', 'store_settings').maybeSingle(),
    ]);

    return {
      handled: true,
      status: 200,
      payload: {
        ok: true,
        storeSettings: storeCfg?.value ?? null,
        health: {
          supabase: {
            connected: !dbErr,
            productCount: productCount ?? 0,
            error: dbErr?.message ?? null,
          },
          googleDrive: driveStatus,
          email: {
            configured: Boolean(
              Deno.env.get('GOOGLE_APP_PASSWORD') ||
                (Deno.env.get('GOOGLE_CLIENT_ID') && Deno.env.get('GOOGLE_REFRESH_TOKEN'))
            ),
            senderName: 'HEAVEN Cloud Store',
            otpDigits: 8,
            authTemplatesSynced: true,
          },
          checkedAt: nowIso,
        },
      },
    };
  }

  if (action === 'save_store_settings') {
    const raw = (body.storeSettings ?? {}) as Record<string, unknown>;
    const rawSupportEmail = String(raw.supportEmail ?? '').trim();
    if (rawSupportEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(rawSupportEmail)) {
      return {
        handled: true,
        status: 400,
        payload: { ok: false, error: 'Please enter a valid support email address or leave it empty.' },
      };
    }

    const rawLogoUrl = String(raw.logoUrl ?? '').trim();
    const isSafeLogoUrl =
      !rawLogoUrl ||
      rawLogoUrl.startsWith('/') ||
      /^https:\/\//i.test(rawLogoUrl) ||
      /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//i.test(rawLogoUrl);
    if (!isSafeLogoUrl) {
      return {
        handled: true,
        status: 400,
        payload: { ok: false, error: 'Logo URL must be a relative path or an HTTPS URL.' },
      };
    }

    const parsedAge = Number(raw.minimumAgeYears ?? 13);
    const minimumAgeYears = Number.isFinite(parsedAge)
      ? Math.min(21, Math.max(13, Math.round(parsedAge)))
      : 13;

    const sanitized = {
      storeName: String(raw.storeName ?? 'HEAVEN Cloud Store').trim() || 'HEAVEN Cloud Store',
      storeTagline: String(raw.storeTagline ?? '').trim().slice(0, 200),
      logoUrl: rawLogoUrl,
      supportEmail: rawSupportEmail,
      supportAvailability: String(raw.supportAvailability ?? '').trim().slice(0, 200),
      supportInstructions: String(raw.supportInstructions ?? '').trim().slice(0, 1200),
      supportFormEnabled: raw.supportFormEnabled !== false,
      minimumAgeYears,
      allowGuestDownloads: raw.allowGuestDownloads !== false,
      maintenanceMode: Boolean(raw.maintenanceMode),
      defaultLicenseType:
        String(raw.defaultLicenseType ?? 'HEAVEN Standard Digital License').trim() ||
        'HEAVEN Standard Digital License',
      featuredLimit: Math.min(24, Math.max(1, Number(raw.featuredLimit ?? 8) || 8)),
      showFeaturedCollections: raw.showFeaturedCollections !== false,
      requireSignedInPaidDownloads: raw.requireSignedInPaidDownloads !== false,
    };

    const { error: cfgErr } = await supabaseAdmin.from('store_config').upsert(
      {
        key: 'store_settings',
        value: sanitized,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );

    if (cfgErr) {
      return { handled: true, status: 500, payload: { ok: false, error: cfgErr.message } };
    }

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-cfg`,
      actor_email: adminEmail,
      action: 'Updated Store Settings',
      target_name: sanitized.storeName,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, storeSettings: sanitized } };
  }

  // ==================== 13. LEGAL DOCUMENTS MANAGEMENT ====================
  if (action === 'get_legal_documents') {
    const { data, error } = await supabaseAdmin
      .from('store_config')
      .select('key, value, updated_at')
      .in('key', ['legal_terms', 'legal_privacy']);

    if (error) {
      return { handled: true, status: 500, payload: { ok: false, error: error.message } };
    }

    const docs: Record<string, unknown> = {};
    for (const row of data ?? []) {
      docs[row.key] = row.value;
    }

    return { handled: true, status: 200, payload: { ok: true, documents: docs } };
  }

  if (action === 'save_legal_document') {
    const docKey = String(body.key ?? '').trim();
    if (docKey !== 'legal_terms' && docKey !== 'legal_privacy') {
      return { handled: true, status: 400, payload: { ok: false, error: 'Invalid legal document key.' } };
    }

    const raw = (body.document ?? {}) as Record<string, unknown>;
    const title = String(raw.title ?? '').trim().slice(0, 160);
    const subtitle = String(raw.subtitle ?? '').trim().slice(0, 400);
    const version = String(raw.version ?? '1.0').trim().slice(0, 40) || '1.0';
    const lastUpdated = String(raw.lastUpdated ?? nowIso.slice(0, 10)).trim().slice(0, 40);
    const status = raw.status === 'draft' ? 'draft' : 'published';
    const rawSections = Array.isArray(raw.sections) ? raw.sections : [];

    if (!title) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Document title is required.' } };
    }

    const sections = rawSections
      .slice(0, 40)
      .map((item, idx) => {
        const s = (item ?? {}) as Record<string, unknown>;
        const sectionTitle = String(s.title ?? '').trim().slice(0, 200);
        const rawBody =
          typeof s.body === 'string' && s.body.trim().length > 0
            ? s.body.trim()
            : Array.isArray(s.paragraphs)
            ? s.paragraphs
                .map((p) => (typeof p === 'string' ? p.trim() : ''))
                .filter(Boolean)
                .join('\n\n')
            : '';
        const sectionBody = rawBody.slice(0, 12000);
        const paragraphs = sectionBody
          .split(/\n{2,}/)
          .map((p) => p.trim())
          .filter(Boolean);
        const rawId = String(s.id ?? '').trim() || slugifyText(sectionTitle) || `section-${idx + 1}`;
        return {
          id: rawId.replace(/[^a-z0-9-]/gi, '-').toLowerCase().slice(0, 80),
          number: String(idx + 1),
          title: sectionTitle,
          body: sectionBody,
          paragraphs,
        };
      })
      .filter((s) => s.title && s.body);

    if (sections.length === 0) {
      return {
        handled: true,
        status: 400,
        payload: { ok: false, error: 'At least one section with title and content is required.' },
      };
    }

    const document = {
      key: docKey,
      title,
      subtitle,
      version,
      lastUpdated,
      status,
      sections,
    };

    const { error } = await supabaseAdmin.from('store_config').upsert(
      {
        key: docKey,
        value: document,
        updated_at: nowIso,
      },
      { onConflict: 'key' }
    );

    if (error) {
      return { handled: true, status: 500, payload: { ok: false, error: error.message } };
    }

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-legal`,
      actor_email: adminEmail,
      action: `Updated ${docKey === 'legal_terms' ? 'Terms of Service' : 'Privacy Policy'} (${status})`,
      target_name: `v${version}`,
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, key: docKey, document } };
  }

  // ==================== 14. FAQ MANAGEMENT ====================
  if (action === 'list_faq_items') {
    const { data, error } = await supabaseAdmin
      .from('faq_items')
      .select('id, category, question, answer, display_order, is_published, created_at, updated_at')
      .order('display_order', { ascending: true })
      .order('created_at', { ascending: true });

    if (error) {
      return { handled: true, status: 500, payload: { ok: false, error: error.message } };
    }

    return { handled: true, status: 200, payload: { ok: true, items: data ?? [] } };
  }

  if (action === 'save_faq_item') {
    const raw = (body.item ?? {}) as Record<string, unknown>;
    const existingId = String(raw.id ?? '').trim();
    const category = String(raw.category ?? 'General Questions').trim().slice(0, 100);
    const question = String(raw.question ?? '').trim().slice(0, 300);
    const answer = String(raw.answer ?? '').trim().slice(0, 4000);
    const isPublished = raw.is_published !== false && raw.isPublished !== false;
    const rawOrder = Number(raw.display_order ?? raw.sort_order ?? raw.sortOrder ?? 100);
    const displayOrder = Number.isFinite(rawOrder) ? Math.max(0, Math.round(rawOrder)) : 100;

    if (!category) {
      return { handled: true, status: 400, payload: { ok: false, error: 'FAQ category is required.' } };
    }
    if (!question || !answer) {
      return {
        handled: true,
        status: 400,
        payload: { ok: false, error: 'Question and answer are required.' },
      };
    }

    const baseRow = {
      category,
      question,
      answer,
      display_order: displayOrder,
      is_published: isPublished,
      updated_at: nowIso,
    };

    const query = existingId
      ? supabaseAdmin
          .from('faq_items')
          .upsert({ id: existingId, ...baseRow }, { onConflict: 'id' })
      : supabaseAdmin.from('faq_items').insert(baseRow);

    const { data, error } = await query
      .select('id, category, question, answer, display_order, is_published, created_at, updated_at')
      .single();

    if (error) {
      return { handled: true, status: 500, payload: { ok: false, error: error.message } };
    }

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-faq`,
      actor_email: adminEmail,
      action: existingId ? 'Updated FAQ item' : 'Created FAQ item',
      target_name: question.slice(0, 60),
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, item: data } };
  }

  if (action === 'delete_faq_item') {
    const id = String(body.id ?? '').trim();
    if (!id) {
      return { handled: true, status: 400, payload: { ok: false, error: 'FAQ item ID is required.' } };
    }
    const { error } = await supabaseAdmin.from('faq_items').delete().eq('id', id);
    if (error) {
      return { handled: true, status: 500, payload: { ok: false, error: error.message } };
    }
    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-faqdel`,
      actor_email: adminEmail,
      action: 'Deleted FAQ item',
      target_name: id.slice(0, 40),
      timestamp: nowIso,
    });
    return { handled: true, status: 200, payload: { ok: true, id } };
  }

  if (action === 'reorder_faq_items') {
    const orderedIds = Array.isArray(body.orderedIds)
      ? body.orderedIds.map((x) => String(x ?? '').trim()).filter(Boolean)
      : [];
    if (orderedIds.length === 0) {
      return { handled: true, status: 400, payload: { ok: false, error: 'orderedIds array required.' } };
    }
    for (let i = 0; i < orderedIds.length; i++) {
      await supabaseAdmin
        .from('faq_items')
        .update({ display_order: (i + 1) * 10, updated_at: nowIso })
        .eq('id', orderedIds[i]);
    }
    return { handled: true, status: 200, payload: { ok: true } };
  }

  // ==================== 15. SUPPORT REQUESTS INBOX ====================
  if (action === 'list_support_requests') {
    const statusFilter = String(body.status ?? '').trim();
    let query = supabaseAdmin
      .from('support_requests')
      .select(
        'id, user_id, email, category, subject, message, status, admin_note, resolved_by, resolved_at, created_at, updated_at'
      )
      .order('created_at', { ascending: false })
      .limit(200);

    if (['open', 'in_progress', 'resolved', 'closed'].includes(statusFilter)) {
      query = query.eq('status', statusFilter);
    }

    const { data, error } = await query;
    if (error) {
      return { handled: true, status: 500, payload: { ok: false, error: error.message } };
    }
    return { handled: true, status: 200, payload: { ok: true, requests: data ?? [] } };
  }

  if (action === 'update_support_request') {
    const id = String(body.id ?? '').trim();
    const status = String(body.status ?? '').trim();
    const resolutionNote = String(body.resolutionNote ?? '').trim().slice(0, 2000);

    if (!id || !['open', 'in_progress', 'resolved', 'closed'].includes(status)) {
      return { handled: true, status: 400, payload: { ok: false, error: 'Invalid support request update.' } };
    }

    const isResolved = status === 'resolved' || status === 'closed';
    const { data, error } = await supabaseAdmin
      .from('support_requests')
      .update({
        status,
        admin_note: resolutionNote || null,
        resolved_by: isResolved ? adminEmail : null,
        resolved_at: isResolved ? nowIso : null,
        updated_at: nowIso,
      })
      .eq('id', id)
      .select(
        'id, user_id, email, category, subject, message, status, admin_note, resolved_by, resolved_at, created_at, updated_at'
      )
      .single();

    if (error) {
      return { handled: true, status: 500, payload: { ok: false, error: error.message } };
    }

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${Date.now()}-sup`,
      actor_email: adminEmail,
      action: `Support request marked ${status}`,
      target_name: data?.subject?.slice(0, 60) || id.slice(0, 20),
      timestamp: nowIso,
    });

    return { handled: true, status: 200, payload: { ok: true, request: data } };
  }

  return { handled: false };
}
