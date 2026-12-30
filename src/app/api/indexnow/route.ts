import { NextResponse } from 'next/server';
import { getSiteInfoFromRequestHeaders, getSupabaseServerConfig } from '../../../lib/seoServer';

export const dynamic = 'force-dynamic';

function jsonNoIndex(data: Record<string, unknown>, status = 200) {
  return NextResponse.json(data, {
    status,
    headers: { 'X-Robots-Tag': 'noindex, nofollow' },
  });
}

export async function POST(req: Request) {
  const indexNowKey = (process.env.INDEXNOW_KEY || '').trim();
  if (!indexNowKey) {
    return jsonNoIndex({ ok: true, skipped: true, reason: 'INDEXNOW_KEY not configured' });
  }

  const authHeader = req.headers.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return jsonNoIndex({ ok: false, error: 'Authentication required' }, 401);
  }

  const { url: supabaseUrl, anonKey } = getSupabaseServerConfig();
  const userRes = await fetch(`${supabaseUrl}/auth/v1/user`, {
    headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
  });
  if (!userRes.ok) {
    return jsonNoIndex({ ok: false, error: 'Invalid session' }, 401);
  }
  const userData = (await userRes.json()) as { id?: string };
  if (!userData.id) {
    return jsonNoIndex({ ok: false, error: 'Invalid user' }, 401);
  }

  const profileRes = await fetch(
    `${supabaseUrl}/rest/v1/profiles?select=role&id=eq.${encodeURIComponent(userData.id)}&limit=1`,
    {
      headers: { apikey: anonKey, Authorization: `Bearer ${token}` },
    }
  );
  const profiles = (await profileRes.json().catch(() => [])) as Array<{ role?: string }>;
  if (!Array.isArray(profiles) || profiles[0]?.role !== 'admin') {
    return jsonNoIndex({ ok: false, error: 'Administrator access required' }, 403);
  }

  const { siteUrl } = getSiteInfoFromRequestHeaders(req.headers);
  const bodyObj = (await req.json().catch(() => ({}))) as { urls?: unknown };
  const host = new URL(siteUrl).hostname;
  const rawUrls = Array.isArray(bodyObj.urls) ? bodyObj.urls : [];
  const validUrls = rawUrls
    .filter((u): u is string => typeof u === 'string' && u.startsWith(`${siteUrl}/`))
    .slice(0, 100);

  if (validUrls.length === 0) {
    return jsonNoIndex({ ok: false, error: 'No valid same-origin URLs supplied' }, 400);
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
    return jsonNoIndex({ ok: pingRes.ok, status: pingRes.status, count: validUrls.length });
  } catch {
    return jsonNoIndex({ ok: false, error: 'IndexNow submission failed' }, 502);
  }
}
