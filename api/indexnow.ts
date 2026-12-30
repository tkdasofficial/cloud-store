import type { IncomingMessage, ServerResponse } from 'node:http';
import { getSupabaseServerConfig, getSiteUrlForRequest } from './_seo';

interface VercelReq extends IncomingMessage {
  body?: unknown;
}

function sendJson(res: ServerResponse, statusCode: number, data: Record<string, unknown>) {
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  res.end(JSON.stringify(data));
}

export default async function handler(req: VercelReq, res: ServerResponse) {
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  const indexNowKey = (process.env.INDEXNOW_KEY || '').trim();
  if (!indexNowKey) {
    sendJson(res, 200, { ok: true, skipped: true, reason: 'INDEXNOW_KEY not configured' });
    return;
  }

  // Enforce server-side admin verification via Supabase Auth Bearer token
  const authHeader = String(req.headers.authorization || '');
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    sendJson(res, 401, { ok: false, error: 'Authentication required' });
    return;
  }

  const { url: supabaseUrl, anonKey } = getSupabaseServerConfig();
  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) {
    sendJson(res, 401, { ok: false, error: 'Invalid session' });
    return;
  }
  const userData = (await userRes.json()) as { id?: string };
  if (!userData.id) {
    sendJson(res, 401, { ok: false, error: 'Invalid user' });
    return;
  }

  const profileRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?select=role&id=eq.${encodeURIComponent(userData.id)}&limit=1`,
    {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    }
  );
  const profiles = (await profileRes.json().catch(() => [])) as Array<{ role?: string }>;
  if (!Array.isArray(profiles) || profiles[0]?.role !== 'admin') {
    sendJson(res, 403, { ok: false, error: 'Administrator access required' });
    return;
  }

  const { siteUrl } = getSiteUrlForRequest(req.headers);
  const bodyObj = (req.body && typeof req.body === 'object' ? req.body : {}) as {
    urls?: unknown;
  };
  const host = new URL(siteUrl).hostname;
  const rawUrls = Array.isArray(bodyObj.urls) ? bodyObj.urls : [];
  const validUrls = rawUrls
    .filter((u): u is string => typeof u === 'string' && u.startsWith(`${siteUrl}/`))
    .slice(0, 100);

  if (validUrls.length === 0) {
    sendJson(res, 400, { ok: false, error: 'No valid same-origin URLs supplied' });
    return;
  }

  try {
    const pingRes = await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({
        host,
        key: indexNowKey,
        keyLocation: `${siteUrl}/${indexNowKey}.txt`,
        urlList: validUrls,
      }),
    });
    sendJson(res, 200, { ok: pingRes.ok, status: pingRes.status, count: validUrls.length });
  } catch {
    sendJson(res, 502, { ok: false, error: 'IndexNow submission failed' });
  }
}
