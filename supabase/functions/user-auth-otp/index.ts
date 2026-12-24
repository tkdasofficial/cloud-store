import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { buildUserOtpEmailContent } from '../_shared/emailTemplates.ts';
import { sendHeavenEmail } from '../_shared/mail.ts';

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 30 * 1000;
const OTP_RATE_WINDOW_MS = 15 * 60 * 1000;
const OTP_RATE_LIMIT_MAX = 6;
const OTP_MAX_ATTEMPTS = 5;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;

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
  const max = 4_200_000_000; // multiple of 100_000_000 to avoid modulo bias
  const buf = new Uint32Array(1);
  while (true) {
    crypto.getRandomValues(buf);
    if (buf[0] < max) {
      return String(buf[0] % 100_000_000).padStart(8, '0');
    }
  }
}

async function computeOtpHmac(
  secret: string,
  email: string,
  challengeId: string,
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
  const message = `heaven-user-otp::${email}::${challengeId}::${otp}`;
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

function calculateAgeYears(dobStr: string): number | null {
  if (!DATE_REGEX.test(dobStr)) return null;
  const [y, m, d] = dobStr.split('-').map(Number);
  const dob = new Date(Date.UTC(y, m - 1, d));
  if (
    dob.getUTCFullYear() !== y ||
    dob.getUTCMonth() !== m - 1 ||
    dob.getUTCDate() !== d
  ) {
    return null;
  }
  const now = new Date();
  if (dob.getTime() > now.getTime()) return -1;
  let age = now.getUTCFullYear() - y;
  const monthDiff = now.getUTCMonth() - (m - 1);
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) {
    age -= 1;
  }
  return age;
}

async function getStoreConfigSummary(
  supabaseAdmin: ReturnType<typeof createClient>
): Promise<{
  storeName: string;
  minimumAgeYears: number;
  termsVersion: string;
  privacyVersion: string;
}> {
  const [{ data: storeCfg }, { data: termsCfg }, { data: privacyCfg }] = await Promise.all([
    supabaseAdmin.from('store_config').select('value').eq('key', 'store_settings').maybeSingle(),
    supabaseAdmin.from('store_config').select('value').eq('key', 'legal_terms').maybeSingle(),
    supabaseAdmin.from('store_config').select('value').eq('key', 'legal_privacy').maybeSingle(),
  ]);

  const sVal = (storeCfg?.value ?? {}) as Record<string, unknown>;
  const tVal = (termsCfg?.value ?? {}) as Record<string, unknown>;
  const pVal = (privacyCfg?.value ?? {}) as Record<string, unknown>;

  const rawAge = Number(sVal.minimumAgeYears ?? 13);
  const minimumAgeYears = Number.isFinite(rawAge) ? Math.min(21, Math.max(0, Math.round(rawAge))) : 13;

  return {
    storeName:
      typeof sVal.storeName === 'string' && sVal.storeName.trim()
        ? sVal.storeName.trim()
        : 'HEAVEN Cloud Store',
    minimumAgeYears,
    termsVersion:
      typeof tVal.version === 'string' && tVal.version.trim() ? tVal.version.trim() : '1.0',
    privacyVersion:
      typeof pVal.version === 'string' && pVal.version.trim() ? pVal.version.trim() : '1.0',
  };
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

  let body: Record<string, unknown> = {};
  try {
    body = await req.json();
  } catch {
    return jsonResponse(req, 400, { ok: false, error: 'Invalid JSON request body.' });
  }

  const action = String(body.action ?? '').trim();

  // ==================== 1. SEND OTP (Universal entry point) ====================
  if (action === 'send_otp') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const termsAccepted = body.termsAccepted === true;

    if (!EMAIL_REGEX.test(email) || email.length > 254) {
      return jsonResponse(req, 400, { ok: false, error: 'Enter a valid email address.' });
    }

    const { data: existingProfile } = await supabaseAdmin
      .from('profiles')
      .select('id, role, status, status_reason')
      .ilike('email', email)
      .maybeSingle();

    if (existingProfile && existingProfile.role !== 'admin' && existingProfile.status === 'suspended') {
      return jsonResponse(req, 403, {
        ok: false,
        error: existingProfile.status_reason
          ? `Account suspended: ${existingProfile.status_reason}`
          : 'This account has been suspended.',
      });
    }

    const isExisting = Boolean(existingProfile);
    if (!isExisting && !termsAccepted) {
      return jsonResponse(req, 200, {
        ok: true,
        requiresConsent: true,
        flow: 'signup',
      });
    }

    const nowMs = Date.now();
    const windowStartIso = new Date(nowMs - OTP_RATE_WINDOW_MS).toISOString();

    const { data: recentOtps } = await supabaseAdmin
      .from('auth_email_otps')
      .select('id, created_at, resend_available_at')
      .ilike('email', email)
      .gte('created_at', windowStartIso)
      .order('created_at', { ascending: false });

    const recentList = recentOtps ?? [];
    if (recentList.length >= OTP_RATE_LIMIT_MAX) {
      return jsonResponse(req, 429, {
        ok: false,
        error: 'Too many verification code requests. Please wait before trying again.',
      });
    }

    const latest = recentList[0];
    if (latest) {
      const resendAtMs = new Date(latest.resend_available_at).getTime();
      if (nowMs < resendAtMs) {
        const waitSecs = Math.max(1, Math.ceil((resendAtMs - nowMs) / 1000));
        return jsonResponse(req, 429, {
          ok: false,
          error: `Please wait ${waitSecs}s before requesting a new code.`,
          resendAvailableAt: resendAtMs,
        });
      }
    }

    const cfg = await getStoreConfigSummary(supabaseAdmin);
    const flow: 'signin' | 'signup' = isExisting ? 'signin' : 'signup';
    const challengeId = crypto.randomUUID();
    const otp = generateEightDigitOtp();
    const codeHash = bytesToHex(await computeOtpHmac(serviceRoleKey, email, challengeId, otp));
    const expiresAtMs = nowMs + OTP_EXPIRY_MS;
    const resendAvailableAtMs = nowMs + OTP_COOLDOWN_MS;

    // Invalidate any prior unused codes for this email
    await supabaseAdmin
      .from('auth_email_otps')
      .update({ used: true })
      .ilike('email', email)
      .eq('used', false);

    const { error: insertErr } = await supabaseAdmin.from('auth_email_otps').insert({
      id: challengeId,
      email,
      code_hash: codeHash,
      flow,
      expires_at: new Date(expiresAtMs).toISOString(),
      resend_available_at: new Date(resendAvailableAtMs).toISOString(),
      attempts: 0,
      max_attempts: OTP_MAX_ATTEMPTS,
      used: false,
      terms_consent_version: flow === 'signup' ? cfg.termsVersion : null,
      terms_consent_at: flow === 'signup' ? new Date(nowMs).toISOString() : null,
    });

    if (insertErr) {
      return jsonResponse(req, 500, { ok: false, error: 'Unable to create verification challenge.' });
    }

    try {
      const content = buildUserOtpEmailContent(otp, flow, cfg.storeName);
      await sendHeavenEmail({
        to: email,
        subject: content.subject,
        text: content.text,
        html: content.html,
        senderName: cfg.storeName,
      });
    } catch {
      await supabaseAdmin.from('auth_email_otps').delete().eq('id', challengeId);
      return jsonResponse(req, 502, {
        ok: false,
        error: 'Unable to send verification email right now. Please try again shortly.',
      });
    }

    return jsonResponse(req, 200, {
      ok: true,
      requiresConsent: false,
      flow,
      expiresAt: expiresAtMs,
      resendAvailableAt: resendAvailableAtMs,
      attemptsRemaining: OTP_MAX_ATTEMPTS,
    });
  }

  // ==================== 2. VERIFY 8-DIGIT OTP & ISSUE SUPABASE SESSION ====================
  if (action === 'verify_otp') {
    const email = String(body.email ?? '').trim().toLowerCase();
    const candidate = String(body.code ?? '').replace(/\D/g, '');

    if (!EMAIL_REGEX.test(email)) {
      return jsonResponse(req, 400, { ok: false, error: 'Invalid email address.' });
    }
    if (!/^\d{8}$/.test(candidate)) {
      return jsonResponse(req, 400, { ok: false, error: 'Enter the complete 8-digit code.' });
    }

    const { data: challenge } = await supabaseAdmin
      .from('auth_email_otps')
      .select('*')
      .ilike('email', email)
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (!challenge) {
      return jsonResponse(req, 400, {
        ok: false,
        code: 'not_found',
        error: 'No active verification code found. Request a new code.',
      });
    }

    if (challenge.used) {
      return jsonResponse(req, 400, {
        ok: false,
        code: 'used',
        error: 'This verification code has already been used. Request a new code.',
      });
    }

    const nowMs = Date.now();
    if (nowMs > new Date(challenge.expires_at).getTime()) {
      await supabaseAdmin.from('auth_email_otps').update({ used: true }).eq('id', challenge.id);
      return jsonResponse(req, 400, {
        ok: false,
        code: 'expired',
        error: 'This verification code has expired. Request a new code.',
      });
    }

    if (challenge.attempts >= challenge.max_attempts) {
      await supabaseAdmin.from('auth_email_otps').update({ used: true }).eq('id', challenge.id);
      return jsonResponse(req, 429, {
        ok: false,
        code: 'locked',
        attemptsRemaining: 0,
        error: 'Too many invalid attempts. Request a new verification code.',
      });
    }

    const expectedSig = await computeOtpHmac(serviceRoleKey, email, challenge.id, candidate);
    const isMatch = constantTimeEqualHex(challenge.code_hash, expectedSig);

    if (!isMatch) {
      const nextAttempts = challenge.attempts + 1;
      const locked = nextAttempts >= challenge.max_attempts;
      await supabaseAdmin
        .from('auth_email_otps')
        .update({ attempts: nextAttempts, used: locked ? true : false })
        .eq('id', challenge.id);

      const remaining = Math.max(0, challenge.max_attempts - nextAttempts);
      return jsonResponse(req, locked ? 429 : 400, {
        ok: false,
        code: locked ? 'locked' : 'invalid',
        attemptsRemaining: remaining,
        error: locked
          ? 'Too many invalid attempts. Request a new verification code.'
          : `Incorrect code. ${remaining} ${remaining === 1 ? 'attempt' : 'attempts'} remaining.`,
      });
    }

    // Mark OTP single-use before creating user or session
    const { data: consumed } = await supabaseAdmin
      .from('auth_email_otps')
      .update({ used: true })
      .eq('id', challenge.id)
      .eq('used', false)
      .select('id')
      .maybeSingle();

    if (!consumed) {
      return jsonResponse(req, 400, {
        ok: false,
        code: 'used',
        error: 'This verification code has already been used.',
      });
    }

    const cfg = await getStoreConfigSummary(supabaseAdmin);

    // Check existing account in public.profiles
    let { data: profileRow } = await supabaseAdmin
      .from('profiles')
      .select('id, email, role, status, status_reason, profile_completed')
      .ilike('email', email)
      .maybeSingle();

    let isNewUser = false;

    if (!profileRow) {
      // Require recorded consent when creating a brand new user account
      if (!challenge.terms_consent_at) {
        return jsonResponse(req, 400, {
          ok: false,
          error: 'Terms of Service and Privacy Policy acceptance is required for registration.',
        });
      }

      const { data: created, error: createErr } = await supabaseAdmin.auth.admin.createUser({
        email,
        email_confirm: true,
      });

      if (createErr) {
        // Race condition: account may already exist in auth.users
        const msg = createErr.message.toLowerCase();
        if (!msg.includes('already') && !msg.includes('registered') && !msg.includes('exists')) {
          return jsonResponse(req, 500, { ok: false, error: 'Unable to create account.' });
        }
      } else if (created.user) {
        isNewUser = true;
        const consentIso = challenge.terms_consent_at ?? new Date(nowMs).toISOString();
        const consentVer = challenge.terms_consent_version ?? cfg.termsVersion;
        await supabaseAdmin
          .from('profiles')
          .update({
            verified: true,
            profile_completed: created.user.email?.toLowerCase() === 'tusharkantidasofficial@gmail.com',
            terms_accepted_at: consentIso,
            terms_version: consentVer,
            privacy_accepted_at: consentIso,
            privacy_version: cfg.privacyVersion,
          })
          .eq('id', created.user.id);
      }

      const { data: reloadedProfile } = await supabaseAdmin
        .from('profiles')
        .select('id, email, role, status, status_reason, profile_completed')
        .ilike('email', email)
        .maybeSingle();
      profileRow = reloadedProfile ?? null;
    } else if (profileRow.role !== 'admin' && profileRow.status === 'suspended') {
      return jsonResponse(req, 403, {
        ok: false,
        error: profileRow.status_reason
          ? `Account suspended: ${profileRow.status_reason}`
          : 'This account has been suspended.',
      });
    } else {
      await supabaseAdmin
        .from('profiles')
        .update({ verified: true })
        .eq('id', profileRow.id);
    }

    // Issue a real Supabase Auth session via one-time magiclink hashed_token
    const { data: linkData, error: linkErr } = await supabaseAdmin.auth.admin.generateLink({
      type: 'magiclink',
      email,
    });

    const hashedToken = linkData?.properties?.hashed_token;
    if (linkErr || !hashedToken) {
      return jsonResponse(req, 500, {
        ok: false,
        error: 'Verified email, but could not initialize session. Please try again.',
      });
    }

    const isAdmin = profileRow?.role === 'admin';
    const profileCompleted = isAdmin ? true : Boolean(profileRow?.profile_completed);

    return jsonResponse(req, 200, {
      ok: true,
      hashedToken,
      verificationType: 'magiclink',
      isNewUser,
      profileCompleted,
      isAdmin,
    });
  }

  // ==================== 3. COMPLETE PROFILE (Getting Started) ====================
  if (action === 'complete_profile') {
    const authHeader = req.headers.get('authorization') ?? '';
    const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!jwt) {
      return jsonResponse(req, 401, { ok: false, error: 'Authentication required.' });
    }

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(jwt);
    if (userErr || !userData.user) {
      return jsonResponse(req, 401, { ok: false, error: 'Invalid or expired session.' });
    }

    const fullName = String(body.fullName ?? '').trim().replace(/\s+/g, ' ');
    const dob = String(body.dateOfBirth ?? '').trim();

    if (!fullName || fullName.length < 2) {
      return jsonResponse(req, 400, { ok: false, error: 'Enter your full name.' });
    }
    if (fullName.length > 120) {
      return jsonResponse(req, 400, { ok: false, error: 'Full name is too long (max 120 characters).' });
    }

    const cfg = await getStoreConfigSummary(supabaseAdmin);
    const age = calculateAgeYears(dob);
    if (age === null) {
      return jsonResponse(req, 400, { ok: false, error: 'Select a valid date of birth.' });
    }
    if (age < 0) {
      return jsonResponse(req, 400, { ok: false, error: 'Date of birth cannot be in the future.' });
    }
    if (cfg.minimumAgeYears > 0 && age < cfg.minimumAgeYears) {
      return jsonResponse(req, 400, {
        ok: false,
        error: `You must be at least ${cfg.minimumAgeYears} years old to create a ${cfg.storeName} account.`,
      });
    }

    const { error: updateErr } = await supabaseAdmin
      .from('profiles')
      .update({
        full_name: fullName,
        date_of_birth: dob,
        profile_completed: true,
        verified: true,
      })
      .eq('id', userData.user.id);

    if (updateErr) {
      return jsonResponse(req, 500, { ok: false, error: 'Could not save profile details.' });
    }

    await supabaseAdmin.auth.admin.updateUserById(userData.user.id, {
      user_metadata: { full_name: fullName },
    });

    return jsonResponse(req, 200, {
      ok: true,
      fullName,
      dateOfBirth: dob,
      profileCompleted: true,
    });
  }

  return jsonResponse(req, 400, { ok: false, error: 'Unsupported authentication action.' });
});
