import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import nodemailer from 'npm:nodemailer@6.9.16';

const AUTHORIZED_ADMIN_EMAIL = 'tusharkantidasofficial@gmail.com';
const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const OTP_RATE_WINDOW_MS = 15 * 60 * 1000;
const OTP_RATE_LIMIT_MAX = 6;
const OTP_MAX_ATTEMPTS = 5;
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;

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

function generateEightDigitOtp(): string {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return String(buf[0] % 100_000_000).padStart(8, '0');
}

function extractSessionIdFromJwt(jwt: string): string | null {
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

async function computeOtpHmac(
  secret: string,
  challengeId: string,
  sessionId: string,
  otp: string
): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const message = `${AUTHORIZED_ADMIN_EMAIL}::${challengeId}::${sessionId}::${otp}`;
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return new Uint8Array(sig);
}

function bytesToHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function constantTimeEqualHex(hexA: string, bytesB: Uint8Array): boolean {
  const hexB = bytesToHex(bytesB);
  if (hexA.length !== hexB.length) return false;
  let diff = 0;
  for (let i = 0; i < hexA.length; i++) {
    diff |= hexA.charCodeAt(i) ^ hexB.charCodeAt(i);
  }
  return diff === 0;
}

async function sendAdminOtpEmail(otp: string): Promise<void> {
  const appPassword = Deno.env.get('GOOGLE_APP_PASSWORD');
  const smtpSender = 'noreply.heaven.auth@gmail.com';
  const subject = 'HEAVEN Cloud Store — Admin Verification Code';
  const textBody = [
    'HEAVEN Cloud Store Security Verification',
    '',
    `Your 8-digit Admin verification code is: ${otp}`,
    '',
    'This code expires in 5 minutes and can only be used once.',
    'If you did not initiate an Admin sign-in, secure your account immediately.',
  ].join('\n');

  const htmlBody = `
    <div style="font-family: Inter, -apple-system, sans-serif; max-width: 480px; margin: 0 auto; padding: 24px; color: #090909;">
      <h2 style="margin: 0 0 12px; font-size: 18px; font-weight: 600;">HEAVEN Cloud Store</h2>
      <p style="margin: 0 0 16px; font-size: 14px; color: #555555;">
        Enter this 8-digit verification code to complete your Administrator sign-in:
      </p>
      <div style="background: #F5F5F5; border-radius: 14px; padding: 16px 20px; text-align: center; font-family: monospace; font-size: 26px; font-weight: 700; letter-spacing: 6px; color: #090909;">
        ${otp}
      </div>
      <p style="margin: 16px 0 0; font-size: 12px; color: #888888;">
        Expires in 5 minutes. Single-use only.
      </p>
    </div>
  `;

  if (appPassword) {
    try {
      const transporter = nodemailer.createTransport({
        host: 'smtp.gmail.com',
        port: 465,
        secure: true,
        auth: {
          user: smtpSender,
          pass: appPassword,
        },
      });
      await transporter.sendMail({
        from: `HEAVEN Cloud Store <${smtpSender}>`,
        to: AUTHORIZED_ADMIN_EMAIL,
        subject,
        text: textBody,
        html: htmlBody,
      });
      return;
    } catch {
      // Fall through to Gmail OAuth2 API fallback if configured
    }
  }

  const clientId = Deno.env.get('GOOGLE_CLIENT_ID');
  const clientSecret = Deno.env.get('GOOGLE_CLIENT_SECRET');
  const refreshToken = Deno.env.get('GOOGLE_REFRESH_TOKEN');
  if (clientId && clientSecret && refreshToken) {
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: refreshToken,
        grant_type: 'refresh_token',
      }),
    });
    if (tokenRes.ok) {
      const tokenData = await tokenRes.json();
      const rawMime = [
        `To: ${AUTHORIZED_ADMIN_EMAIL}`,
        `Subject: ${subject}`,
        'MIME-Version: 1.0',
        'Content-Type: text/plain; charset="UTF-8"',
        '',
        textBody,
      ].join('\r\n');
      const encoded = btoa(unescape(encodeURIComponent(rawMime)))
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=+$/, '');
      const gmailRes = await fetch(
        'https://gmail.googleapis.com/gmail/v1/users/me/messages/send',
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${tokenData.access_token}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ raw: encoded }),
        }
      );
      if (gmailRes.ok) return;
    }
  }

  throw new Error('Unable to deliver Admin verification email via configured mail transport.');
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

  const authHeader = req.headers.get('authorization') ?? '';
  const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!jwt) {
    return jsonResponse(req, 401, { ok: false, error: 'Authentication required' });
  }

  const supabaseAdmin = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(jwt);
  if (userErr || !userData.user) {
    return jsonResponse(req, 401, { ok: false, error: 'Invalid or expired session' });
  }

  const user = userData.user;
  const sessionId = extractSessionIdFromJwt(jwt);
  if (!sessionId) {
    return jsonResponse(req, 401, { ok: false, error: 'Session identifier missing' });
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
    return jsonResponse(req, 403, { ok: false, error: 'Administrator access denied' });
  }

  let body: { action?: string; code?: string } = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, 400, { ok: false, error: 'Invalid JSON request' });
  }

  const action = body.action;
  const nowMs = Date.now();

  if (action === 'status') {
    const { data: verifiedRow } = await supabaseAdmin
      .from('admin_verified_sessions')
      .select('expires_at, revoked_at')
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .maybeSingle();

    const verified = Boolean(
      verifiedRow &&
        !verifiedRow.revoked_at &&
        new Date(verifiedRow.expires_at).getTime() > nowMs
    );

    const { data: latestChallenge } = await supabaseAdmin
      .from('admin_otp_challenges')
      .select('expires_at, resend_available_at, attempts, max_attempts, used')
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .eq('used', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    return jsonResponse(req, 200, {
      ok: true,
      isAdmin: true,
      verified,
      challenge: latestChallenge
        ? {
            expiresAt: new Date(latestChallenge.expires_at).getTime(),
            resendAvailableAt: new Date(latestChallenge.resend_available_at).getTime(),
            attemptsRemaining: Math.max(
              0,
              latestChallenge.max_attempts - latestChallenge.attempts
            ),
          }
        : null,
    });
  }

  if (action === 'revoke') {
    await supabaseAdmin
      .from('admin_verified_sessions')
      .update({ revoked_at: new Date(nowMs).toISOString() })
      .eq('user_id', user.id)
      .eq('session_id', sessionId);

    return jsonResponse(req, 200, { ok: true });
  }

  if (action === 'issue') {
    // Rate limit across recent 15 minutes
    const windowStart = new Date(nowMs - OTP_RATE_WINDOW_MS).toISOString();
    const { count: recentCount } = await supabaseAdmin
      .from('admin_otp_challenges')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', user.id)
      .gte('created_at', windowStart);

    if ((recentCount ?? 0) >= OTP_RATE_LIMIT_MAX) {
      return jsonResponse(req, 429, {
        ok: false,
        error: 'Rate limit reached. Please wait 15 minutes before requesting another code.',
      });
    }

    // Cooldown on active challenge
    const { data: activeChallenge } = await supabaseAdmin
      .from('admin_otp_challenges')
      .select('id, resend_available_at, expires_at')
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .eq('used', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (activeChallenge) {
      const cooldownUntil = new Date(activeChallenge.resend_available_at).getTime();
      if (nowMs < cooldownUntil) {
        const waitSecs = Math.ceil((cooldownUntil - nowMs) / 1000);
        return jsonResponse(req, 429, {
          ok: false,
          error: `Please wait ${waitSecs}s before requesting another verification code.`,
          resendAvailableAt: cooldownUntil,
          expiresAt: new Date(activeChallenge.expires_at).getTime(),
        });
      }
    }

    // Invalidate previous unused challenges for this session
    await supabaseAdmin
      .from('admin_otp_challenges')
      .update({ used: true })
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .eq('used', false);

    const challengeId = crypto.randomUUID();
    const otp = generateEightDigitOtp();
    const hashBytes = await computeOtpHmac(serviceRoleKey, challengeId, sessionId, otp);
    const codeHash = bytesToHex(hashBytes);
    const expiresAtMs = nowMs + OTP_EXPIRY_MS;
    const resendAvailableAtMs = nowMs + OTP_COOLDOWN_MS;

    const { error: insertErr } = await supabaseAdmin.from('admin_otp_challenges').insert({
      id: challengeId,
      user_id: user.id,
      session_id: sessionId,
      email: AUTHORIZED_ADMIN_EMAIL,
      code_hash: codeHash,
      expires_at: new Date(expiresAtMs).toISOString(),
      resend_available_at: new Date(resendAvailableAtMs).toISOString(),
      attempts: 0,
      max_attempts: OTP_MAX_ATTEMPTS,
      used: false,
    });

    if (insertErr) {
      return jsonResponse(req, 500, { ok: false, error: 'Unable to create OTP challenge' });
    }

    try {
      await sendAdminOtpEmail(otp);
    } catch (mailErr) {
      // Mark challenge used if mail delivery failed so stale codes don't linger
      await supabaseAdmin
        .from('admin_otp_challenges')
        .update({ used: true })
        .eq('id', challengeId);
      return jsonResponse(req, 502, {
        ok: false,
        error:
          mailErr instanceof Error
            ? mailErr.message
            : 'Failed to deliver 8-digit verification code.',
      });
    }

    return jsonResponse(req, 200, {
      ok: true,
      expiresAt: expiresAtMs,
      resendAvailableAt: resendAvailableAtMs,
      attemptsRemaining: OTP_MAX_ATTEMPTS,
    });
  }

  if (action === 'verify') {
    const cleanCode = typeof body.code === 'string' ? body.code.replace(/\D/g, '') : '';
    if (!/^\d{8}$/.test(cleanCode)) {
      return jsonResponse(req, 400, {
        ok: false,
        error: 'Enter the 8-digit verification code sent to your email.',
      });
    }

    const { data: challenge } = await supabaseAdmin
      .from('admin_otp_challenges')
      .select('id, code_hash, expires_at, attempts, max_attempts, used')
      .eq('user_id', user.id)
      .eq('session_id', sessionId)
      .eq('used', false)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!challenge || challenge.used) {
      return jsonResponse(req, 400, {
        ok: false,
        error: 'Verification code is invalid or expired. Request a new code.',
      });
    }

    if (nowMs > new Date(challenge.expires_at).getTime()) {
      await supabaseAdmin
        .from('admin_otp_challenges')
        .update({ used: true })
        .eq('id', challenge.id);
      return jsonResponse(req, 400, {
        ok: false,
        error: 'Verification code expired after 5 minutes. Request a new code.',
      });
    }

    if (challenge.attempts >= challenge.max_attempts) {
      await supabaseAdmin
        .from('admin_otp_challenges')
        .update({ used: true })
        .eq('id', challenge.id);
      return jsonResponse(req, 429, {
        ok: false,
        error: 'Too many failed attempts. Please request a new code.',
      });
    }

    const candidateBytes = await computeOtpHmac(
      serviceRoleKey,
      challenge.id,
      sessionId,
      cleanCode
    );
    const isValid = constantTimeEqualHex(challenge.code_hash, candidateBytes);

    if (!isValid) {
      const nextAttempts = challenge.attempts + 1;
      const locked = nextAttempts >= challenge.max_attempts;
      await supabaseAdmin
        .from('admin_otp_challenges')
        .update({
          attempts: nextAttempts,
          used: locked,
        })
        .eq('id', challenge.id);

      const remaining = Math.max(0, challenge.max_attempts - nextAttempts);
      return jsonResponse(req, locked ? 429 : 401, {
        ok: false,
        error: locked
          ? 'Too many incorrect attempts. Please request a new 8-digit code.'
          : `Incorrect 8-digit code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
        attemptsRemaining: remaining,
      });
    }

    // Enforce single-use atomically
    const { data: consumed, error: consumeErr } = await supabaseAdmin
      .from('admin_otp_challenges')
      .update({ used: true })
      .eq('id', challenge.id)
      .eq('used', false)
      .select('id')
      .maybeSingle();

    if (consumeErr || !consumed) {
      return jsonResponse(req, 409, {
        ok: false,
        error: 'This verification code has already been used.',
      });
    }

    const verifiedUntilMs = nowMs + ADMIN_SESSION_TTL_MS;
    const { error: sessionErr } = await supabaseAdmin
      .from('admin_verified_sessions')
      .upsert(
        {
          session_id: sessionId,
          user_id: user.id,
          verified_at: new Date(nowMs).toISOString(),
          expires_at: new Date(verifiedUntilMs).toISOString(),
          revoked_at: null,
        },
        { onConflict: 'session_id' }
      );

    if (sessionErr) {
      return jsonResponse(req, 500, {
        ok: false,
        error: 'Failed to establish verified Admin session.',
      });
    }

    await supabaseAdmin
      .from('profiles')
      .update({ verified: true })
      .eq('id', user.id);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${nowMs}-2fa`,
      actor_email: AUTHORIZED_ADMIN_EMAIL,
      action: 'Verified Admin 2FA session',
      target_name: sessionId.slice(0, 8),
      timestamp: new Date(nowMs).toISOString(),
    });

    return jsonResponse(req, 200, {
      ok: true,
      verified: true,
      expiresAt: verifiedUntilMs,
    });
  }

  return jsonResponse(req, 400, { ok: false, error: 'Unsupported action' });
});
