import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const RATE_WINDOW_MS = 15 * 60 * 1000;
const RATE_LIMIT_MAX = 5;

const ALLOWED_CATEGORIES = new Set([
  'General Support',
  'Account and Authentication Issues',
  'OTP and Email Verification',
  'Product Download Problems',
  'Purchase and Payment Assistance',
  'Product Information and Version Issues',
  'Privacy Requests',
  'Copyright and Intellectual Property Complaints',
  'Security Reports',
  'Account Deletion Requests',
]);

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
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    Vary: 'Origin',
  };
}

function jsonResponse(
  req: Request,
  status: number,
  payload: Record<string, unknown>
): Response {
  return new Response(JSON.stringify(payload), {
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

  const { data: cfgRow } = await supabaseAdmin
    .from('store_config')
    .select('value')
    .eq('key', 'store_settings')
    .maybeSingle();

  const storeSettings = (cfgRow?.value ?? {}) as Record<string, unknown>;
  if (storeSettings.supportFormEnabled === false) {
    return jsonResponse(req, 503, {
      ok: false,
      error: 'The support request form is currently disabled.',
    });
  }

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, 400, { ok: false, error: 'Invalid JSON request.' });
  }

  const email = String(body.email ?? '').trim().toLowerCase();
  const category = String(body.category ?? '').trim();
  const subject = String(body.subject ?? '').trim();
  const message = String(body.message ?? '').trim();

  if (!EMAIL_REGEX.test(email) || email.length > 254) {
    return jsonResponse(req, 400, { ok: false, error: 'Enter a valid email address.' });
  }
  if (!ALLOWED_CATEGORIES.has(category)) {
    return jsonResponse(req, 400, { ok: false, error: 'Select a valid support category.' });
  }
  if (subject.length < 4 || subject.length > 160) {
    return jsonResponse(req, 400, {
      ok: false,
      error: 'Subject must be between 4 and 160 characters.',
    });
  }
  if (message.length < 15 || message.length > 4000) {
    return jsonResponse(req, 400, {
      ok: false,
      error: 'Message must be between 15 and 4000 characters.',
    });
  }

  const windowStartIso = new Date(Date.now() - RATE_WINDOW_MS).toISOString();
  const { count } = await supabaseAdmin
    .from('support_requests')
    .select('id', { count: 'exact', head: true })
    .ilike('email', email)
    .gte('created_at', windowStartIso);

  if ((count ?? 0) >= RATE_LIMIT_MAX) {
    return jsonResponse(req, 429, {
      ok: false,
      error: 'Too many support requests submitted recently. Please try again later.',
    });
  }

  let userId: string | null = null;
  const authHeader = req.headers.get('authorization') ?? '';
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (jwt) {
    const { data: userData } = await supabaseAdmin.auth.getUser(jwt);
    userId = userData.user?.id ?? null;
  }

  const { data: inserted, error: insertErr } = await supabaseAdmin
    .from('support_requests')
    .insert({
      user_id: userId,
      email,
      category,
      subject,
      message,
      status: 'open',
    })
    .select('id, created_at')
    .single();

  if (insertErr || !inserted) {
    return jsonResponse(req, 500, { ok: false, error: 'Could not save support request.' });
  }

  return jsonResponse(req, 200, {
    ok: true,
    requestId: inserted.id,
    createdAt: inserted.created_at,
  });
});
