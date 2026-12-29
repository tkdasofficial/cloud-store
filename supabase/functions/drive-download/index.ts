import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { downloadDriveFileStream } from '../_shared/gdrive.ts';
import { verifyVerifiedAdminRequest } from '../_shared/productSync.ts';
import { sanitizeStorageFileName } from '../_shared/validation.ts';

function getCorsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') ?? '';
  const isAllowedOrigin =
    origin === 'http://localhost:3000' ||
    origin === 'http://127.0.0.1:3000' ||
    /^https:\/\/[a-z0-9.-]+\.(run\.app|aistudio\.google\.com|scf\.usercontent\.goog|googleusercontent\.com|web\.app|firebaseapp\.com)$/i.test(
      origin
    );

  return {
    'Access-Control-Allow-Origin': isAllowedOrigin ? origin : 'http://localhost:3000',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, range',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
    'Access-Control-Expose-Headers':
      'Content-Length, Content-Range, Content-Disposition, Accept-Ranges, X-Heaven-Filename, X-Heaven-Version',
    Vary: 'Origin',
  };
}

function jsonError(req: Request, status: number, error: string): Response {
  return new Response(JSON.stringify({ ok: false, error }), {
    status,
    headers: {
      ...getCorsHeaders(req),
      'Content-Type': 'application/json',
    },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders(req) });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return jsonError(req, 405, 'Method not allowed');
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return jsonError(req, 500, 'Server configuration unavailable');
  }

  const url = new URL(req.url);
  const productId = (url.searchParams.get('productId') ?? '').trim();
  const requestedVersion = (url.searchParams.get('version') ?? '').trim();

  if (!productId) {
    return jsonError(req, 400, 'Missing productId parameter.');
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const [{ data: product, error: prodErr }, { data: settingsRow }] = await Promise.all([
    supabaseAdmin
      .from('products')
      .select('id, name, status, price_cents, download_available, version')
      .eq('id', productId)
      .maybeSingle(),
    supabaseAdmin
      .from('store_config')
      .select('value')
      .eq('key', 'store_settings')
      .maybeSingle(),
  ]);

  if (prodErr || !product) {
    return jsonError(req, 404, 'Product not found.');
  }

  const storeSettings = (settingsRow?.value ?? {}) as Record<string, unknown>;
  const maintenanceMode = Boolean(storeSettings.maintenanceMode);
  const allowGuestDownloads = storeSettings.allowGuestDownloads !== false;
  const requireSignedInPaidDownloads = storeSettings.requireSignedInPaidDownloads !== false;

  const authHeader = req.headers.get('authorization') ?? '';
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  let authenticatedUserId: string | null = null;
  let isVerifiedAdmin = false;

  if (jwt) {
    const { data: userData } = await supabaseAdmin.auth.getUser(jwt);
    if (userData.user) {
      authenticatedUserId = userData.user.id;
      const adminCheck = await verifyVerifiedAdminRequest(req, supabaseAdmin);
      isVerifiedAdmin = adminCheck.ok;
    }
  }

  if (maintenanceMode && !isVerifiedAdmin) {
    return jsonError(
      req,
      503,
      'HEAVEN Cloud Store is temporarily undergoing maintenance. Downloads are paused.'
    );
  }

  if (product.status !== 'published' && !isVerifiedAdmin) {
    return jsonError(req, 404, 'Product is not currently published.');
  }

  if (product.price_cents > 0 && !isVerifiedAdmin) {
    if (requireSignedInPaidDownloads && !authenticatedUserId) {
      return jsonError(req, 401, 'Sign in and complete purchase verification to download this product.');
    }
    if (!authenticatedUserId) {
      return jsonError(req, 401, 'Sign in and complete purchase verification to download this product.');
    }
    const { data: purchaseRow } = await supabaseAdmin
      .from('purchases')
      .select('id')
      .eq('user_id', authenticatedUserId)
      .eq('product_id', productId)
      .maybeSingle();

    if (!purchaseRow) {
      return jsonError(req, 403, 'Purchase verification required before downloading paid products.');
    }
  } else if (!allowGuestDownloads && !authenticatedUserId && !isVerifiedAdmin) {
    return jsonError(req, 401, 'Please sign in to download this product.');
  }

  // Resolve target version package (never expose drive_file_id to frontend)
  let versionQuery = supabaseAdmin
    .from('product_versions')
    .select('id, version, file_name, file_format, mime_type, file_size_bytes, drive_file_id, upload_status, is_current')
    .eq('product_id', productId);

  if (requestedVersion) {
    versionQuery = versionQuery.eq('version', requestedVersion);
  } else {
    versionQuery = versionQuery.eq('is_current', true);
  }

  const { data: versionRow } = await versionQuery
    .order('created_at', { ascending: false })
    .limit(1)
    .maybeSingle();

  if (
    !product.download_available ||
    !versionRow ||
    !versionRow.drive_file_id ||
    versionRow.upload_status !== 'ready'
  ) {
    return jsonError(
      req,
      404,
      'Download package is not uploaded yet for this product.'
    );
  }

  const safeFilename = sanitizeStorageFileName(versionRow.file_name, `${productId}.bin`);

  // Serve temporary test TXT files stored in the private temp-test-downloads bucket
  if (versionRow.drive_file_id.startsWith('storage:temp-test-downloads/')) {
    const objectName = versionRow.drive_file_id.slice('storage:temp-test-downloads/'.length);
    if (!/^[a-z0-9._-]+\.txt$/i.test(objectName)) {
      return jsonError(req, 400, 'Invalid temporary package reference.');
    }

    const { data: storedBlob, error: storageErr } = await supabaseAdmin.storage
      .from('temp-test-downloads')
      .download(objectName);

    if (storageErr || !storedBlob) {
      return jsonError(req, 404, 'Temporary test file could not be retrieved from storage.');
    }

    const headers = new Headers(getCorsHeaders(req));
    headers.set('Content-Type', versionRow.mime_type || 'text/plain; charset=utf-8');
    headers.set('Content-Disposition', `attachment; filename="${safeFilename}"`);
    headers.set('Content-Length', String(storedBlob.size));
    headers.set('Accept-Ranges', 'none');
    headers.set('X-Content-Type-Options', 'nosniff');
    headers.set('X-Heaven-Filename', safeFilename);
    headers.set('X-Heaven-Version', versionRow.version);

    return new Response(req.method === 'HEAD' ? null : storedBlob, {
      status: 200,
      headers,
    });
  }

  const rangeHeader = req.headers.get('range');
  const driveRes = await downloadDriveFileStream(versionRow.drive_file_id, rangeHeader);

  if (!driveRes.ok && driveRes.status !== 206) {
    return jsonError(
      req,
      driveRes.status === 404 ? 404 : 502,
      'Package file could not be retrieved from storage.'
    );
  }

  const headers = new Headers(getCorsHeaders(req));
  headers.set('Content-Type', versionRow.mime_type || 'application/octet-stream');
  headers.set('Content-Disposition', `attachment; filename="${safeFilename}"`);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Heaven-Filename', safeFilename);
  headers.set('X-Heaven-Version', versionRow.version);

  const contentLength = driveRes.headers.get('content-length');
  if (contentLength) {
    headers.set('Content-Length', contentLength);
  } else if (!rangeHeader && versionRow.file_size_bytes > 0) {
    headers.set('Content-Length', String(versionRow.file_size_bytes));
  }

  const contentRange = driveRes.headers.get('content-range');
  if (contentRange) {
    headers.set('Content-Range', contentRange);
  }

  return new Response(req.method === 'HEAD' ? null : driveRes.body, {
    status: driveRes.status === 206 ? 206 : 200,
    headers,
  });
});
