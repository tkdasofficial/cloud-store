import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { downloadDriveFileStream } from '../_shared/gdrive.ts';
import { verifyVerifiedAdminRequest } from '../_shared/productSync.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getCorsHeaders(): Record<string, string> {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'GET, HEAD, OPTIONS',
  };
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: getCorsHeaders() });
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    return new Response(JSON.stringify({ ok: false, error: 'Method not allowed' }), {
      status: 405,
      headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
    });
  }

  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (!supabaseUrl || !serviceRoleKey) {
    return new Response(JSON.stringify({ ok: false, error: 'Server misconfigured' }), {
      status: 500,
      headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
    });
  }

  const url = new URL(req.url);
  const mediaId = (url.searchParams.get('id') ?? '').trim();
  if (!UUID_REGEX.test(mediaId)) {
    return new Response(JSON.stringify({ ok: false, error: 'Invalid media ID' }), {
      status: 400,
      headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
    });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Strictly read from product_media (which only ever stores Public/ artwork and collection heroes, never Versions/)
  const { data: mediaRow, error: mediaErr } = await supabaseAdmin
    .from('product_media')
    .select('id, product_id, collection_id, media_type, file_name, mime_type, drive_file_id')
    .eq('id', mediaId)
    .maybeSingle();

  if (mediaErr || !mediaRow || !mediaRow.drive_file_id) {
    return new Response(JSON.stringify({ ok: false, error: 'Artwork not found' }), {
      status: 404,
      headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
    });
  }

  // Ensure draft/unpublished/archived product artwork is not exposed publicly unless caller is verified Admin
  if (mediaRow.product_id) {
    const { data: prod } = await supabaseAdmin
      .from('products')
      .select('status')
      .eq('id', mediaRow.product_id)
      .maybeSingle();

    if (!prod || prod.status !== 'published') {
      const adminCheck = await verifyVerifiedAdminRequest(req, supabaseAdmin);
      if (!adminCheck.ok) {
        return new Response(JSON.stringify({ ok: false, error: 'Artwork unavailable' }), {
          status: 404,
          headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
        });
      }
    }
  }

  const driveRes = await downloadDriveFileStream(mediaRow.drive_file_id);
  if (!driveRes.ok || !driveRes.body) {
    return new Response(JSON.stringify({ ok: false, error: 'Unable to retrieve artwork from storage' }), {
      status: 502,
      headers: { ...getCorsHeaders(), 'Content-Type': 'application/json' },
    });
  }

  const headers = new Headers(getCorsHeaders());
  headers.set('Content-Type', mediaRow.mime_type || 'image/webp');
  headers.set('Cache-Control', 'public, max-age=3600, stale-while-revalidate=86400');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (mediaRow.mime_type === 'image/svg+xml') {
    headers.set('Content-Security-Policy', "sandbox; default-src 'none'; style-src 'unsafe-inline'");
  }
  const len = driveRes.headers.get('content-length');
  if (len) headers.set('Content-Length', len);

  return new Response(req.method === 'HEAD' ? null : driveRes.body, {
    status: 200,
    headers,
  });
});
