import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';
import { buildUserOtpEmailContent } from '../_shared/emailTemplates.ts';
import { sendHeavenEmail } from '../_shared/mail.ts';
import { buildCorsHeaders } from '../_shared/cors.ts';

const OTP_EXPIRY_MS = 5 * 60 * 1000;
const OTP_COOLDOWN_MS = 60 * 1000;
const OTP_RATE_WINDOW_MS = 15 * 60 * 1000;
const OTP_RATE_LIMIT_MAX = 6;
const OTP_MAX_ATTEMPTS = 5;
const AUTHORIZED_ADMIN_EMAIL = 'tusharkantidasofficial@gmail.com';
const ADMIN_SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const ADMIN_PROOF_TTL_MS = 2 * 60 * 1000;
const ADMIN_PROOF_PREFIX = 'admin_proof::';
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const DATE_REGEX = /^\d{4}-\d{2}-\d{2}$/;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function getCorsHeaders(req: Request): Record<string, string> {
  return buildCorsHeaders(req, { methods: 'POST, OPTIONS' });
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

async function computeAdminProofHmac(
  secret: string,
  userId: string,
  proofId: string
): Promise<Uint8Array> {
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const message = `heaven-admin-proof::${userId}::${proofId}`;
  const sig = await crypto.subtle.sign('HMAC', key, encoder.encode(message));
  return new Uint8Array(sig);
}

function extractSessionIdFromJwt(jwt: string): string | null {
  try {
    const parts = jwt.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = JSON.parse(atob(padded)) as Record<string, unknown>;
    return typeof payload.session_id === 'string' && payload.session_id.trim()
      ? payload.session_id.trim()
      : null;
  } catch {
    return null;
  }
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
    // Continuing with email automatically accepts Privacy Policy & Terms of Service unless explicitly declined
    const termsAccepted = body.termsAccepted !== false;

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
      return jsonResponse(req, 400, {
        ok: false,
        error: 'Terms of Service and Privacy Policy acceptance is required to continue.',
      });
    }

    const nowMs = Date.now();
    const windowStartIso = new Date(nowMs - OTP_RATE_WINDOW_MS).toISOString();

    const { data: recentOtps } = await supabaseAdmin
      .from('auth_email_otps')
      .select('id, created_at, resend_available_at')
      .ilike('email', email)
      .not('code_hash', 'like', `${ADMIN_PROOF_PREFIX}%`)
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

    // Invalidate any prior unused codes for this email (leave active admin proofs untouched)
    await supabaseAdmin
      .from('auth_email_otps')
      .update({ used: true })
      .ilike('email', email)
      .eq('used', false)
      .not('code_hash', 'like', `${ADMIN_PROOF_PREFIX}%`);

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
      terms_consent_version: termsAccepted ? cfg.termsVersion : null,
      terms_consent_at: termsAccepted ? new Date(nowMs).toISOString() : null,
    });

    if (insertErr) {
      return jsonResponse(req, 500, { ok: false, error: 'Unable to create verification challenge.' });
    }

    // Use Supabase Auth's native OTP mailer first (GoTrue SMTP port 587 with HEAVEN 8-digit template)
    // because direct raw SMTP from Edge Functions is frequently blocked/timed out in serverless runtimes.
    let delivered = false;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? serviceRoleKey;
    try {
      const otpRes = await fetch(`${supabaseUrl}/auth/v1/otp`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: anonKey,
        },
        body: JSON.stringify({
          email,
          create_user: true,
        }),
      });
      if (otpRes.ok) {
        delivered = true;
        await supabaseAdmin
          .from('auth_email_otps')
          .update({ code_hash: 'supabase_auth_otp' })
          .eq('id', challengeId);
      } else {
        const errBody = (await otpRes.json().catch(() => ({}))) as {
          msg?: string;
          message?: string;
          error_description?: string;
        };
        const reason =
          errBody.msg || errBody.message || errBody.error_description || `HTTP ${otpRes.status}`;
        console.error('[user-auth-otp] Supabase Auth OTP failed:', reason);
        if (otpRes.status === 429) {
          await supabaseAdmin.from('auth_email_otps').delete().eq('id', challengeId);
          return jsonResponse(req, 429, {
            ok: false,
            error: 'Please wait a minute before requesting a new verification code.',
            resendAvailableAt: nowMs + OTP_COOLDOWN_MS,
          });
        }
      }
    } catch (nativeErr) {
      console.error(
        '[user-auth-otp] Supabase Auth OTP exception:',
        nativeErr instanceof Error ? nativeErr.message : 'unknown'
      );
    }

    if (!delivered) {
      try {
        const reqOrigin = req.headers.get('origin') ?? '';
        const safeBaseUrl =
          /^https:\/\/[a-z0-9.-]+\.(run\.app|aistudio\.google\.com|web\.app|firebaseapp\.com)$/i.test(
            reqOrigin
          )
            ? reqOrigin
            : undefined;
        const content = buildUserOtpEmailContent(otp, flow, cfg.storeName, safeBaseUrl);
        await sendHeavenEmail({
          to: email,
          subject: content.subject,
          text: content.text,
          html: content.html,
          senderName: cfg.storeName,
        });
        delivered = true;
      } catch (mailErr) {
        console.error(
          '[user-auth-otp] fallback direct mail failed:',
          mailErr instanceof Error ? mailErr.message : 'unknown'
        );
        await supabaseAdmin.from('auth_email_otps').delete().eq('id', challengeId);
        return jsonResponse(req, 502, {
          ok: false,
          error: 'Unable to send verification email right now. Please try again shortly.',
        });
      }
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
      .not('code_hash', 'like', `${ADMIN_PROOF_PREFIX}%`)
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

    const isSupabaseNativeOtp = challenge.code_hash === 'supabase_auth_otp';
    let isMatch = false;

    if (isSupabaseNativeOtp) {
      const anonKey = Deno.env.get('SUPABASE_ANON_KEY') ?? serviceRoleKey;
      try {
        const verifyRes = await fetch(`${supabaseUrl}/auth/v1/verify`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            apikey: anonKey,
          },
          body: JSON.stringify({
            email,
            token: candidate,
            type: 'email',
          }),
        });
        isMatch = verifyRes.ok;
      } catch {
        isMatch = false;
      }
    } else {
      const expectedSig = await computeOtpHmac(serviceRoleKey, email, challenge.id, candidate);
      isMatch = constantTimeEqualHex(challenge.code_hash, expectedSig);
    }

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
      .select('id, email, role, status, status_reason, profile_completed, admin_2fa_required, terms_accepted_at, privacy_accepted_at')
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
        .select('id, email, role, status, status_reason, profile_completed, admin_2fa_required, terms_accepted_at, privacy_accepted_at')
        .ilike('email', email)
        .maybeSingle();
      profileRow = reloadedProfile ?? null;

      // Extra safety net: if auth.users already contained this email (e.g., from Google OAuth)
      // but the profiles row was somehow absent, hydrate that single profile row instead of failing.
      if (!profileRow) {
        const { data: usersList } = await supabaseAdmin.auth.admin.listUsers({
          page: 1,
          perPage: 1000,
        });
        const existingAuthUser = usersList?.users?.find(
          (u) => (u.email ?? '').trim().toLowerCase() === email
        );
        if (existingAuthUser) {
          const isExistingAdmin = email === AUTHORIZED_ADMIN_EMAIL;
          const googleName = String(
            existingAuthUser.user_metadata?.full_name ??
              existingAuthUser.user_metadata?.name ??
              ''
          )
            .trim()
            .replace(/\s+/g, ' ');
          const consentIso = challenge.terms_consent_at ?? new Date(nowMs).toISOString();
          const consentVer = challenge.terms_consent_version ?? cfg.termsVersion;
          await supabaseAdmin.from('profiles').upsert(
            {
              id: existingAuthUser.id,
              email,
              full_name: googleName || (isExistingAdmin ? 'Administrator' : ''),
              role: isExistingAdmin ? 'admin' : 'user',
              verified: true,
              admin_2fa_required: true,
              profile_completed: isExistingAdmin || googleName.length >= 2,
              terms_accepted_at: consentIso,
              terms_version: consentVer,
              privacy_accepted_at: consentIso,
              privacy_version: cfg.privacyVersion,
            },
            { onConflict: 'id' }
          );
          const { data: recoveredProfile } = await supabaseAdmin
            .from('profiles')
            .select('id, email, role, status, status_reason, profile_completed, admin_2fa_required, terms_accepted_at, privacy_accepted_at')
            .eq('id', existingAuthUser.id)
            .maybeSingle();
          profileRow = recoveredProfile ?? null;
        }
      }
    } else if (profileRow.role !== 'admin' && profileRow.status === 'suspended') {
      return jsonResponse(req, 403, {
        ok: false,
        error: profileRow.status_reason
          ? `Account suspended: ${profileRow.status_reason}`
          : 'This account has been suspended.',
      });
    } else {
      const consentIso = challenge.terms_consent_at ?? new Date(nowMs).toISOString();
      const consentVer = challenge.terms_consent_version ?? cfg.termsVersion;
      const profileUpdate: Record<string, unknown> = { verified: true };
      if (!profileRow.terms_accepted_at) {
        profileUpdate.terms_accepted_at = consentIso;
        profileUpdate.terms_version = consentVer;
      }
      if (!profileRow.privacy_accepted_at) {
        profileUpdate.privacy_accepted_at = consentIso;
        profileUpdate.privacy_version = cfg.privacyVersion;
      }
      await supabaseAdmin
        .from('profiles')
        .update(profileUpdate)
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
    const isAuthorizedAdmin = Boolean(
      isAdmin &&
        profileRow?.email?.toLowerCase() === AUTHORIZED_ADMIN_EMAIL &&
        profileRow?.admin_2fa_required === true
    );
    const profileCompleted = isAdmin ? true : Boolean(profileRow?.profile_completed);

    // Issue a single-use, 2-minute proof so the authorized admin can activate the new
    // Supabase session directly from this verified OTP without a redundant second email OTP.
    let adminProofId: string | undefined;
    if (isAuthorizedAdmin && profileRow) {
      const proofId = crypto.randomUUID();
      const proofHex = bytesToHex(
        await computeAdminProofHmac(serviceRoleKey, profileRow.id, proofId)
      );
      const proofNowMs = Date.now();
      const { error: proofErr } = await supabaseAdmin.from('auth_email_otps').insert({
        id: proofId,
        email,
        code_hash: `${ADMIN_PROOF_PREFIX}${proofHex}`,
        flow: 'signin',
        expires_at: new Date(proofNowMs + ADMIN_PROOF_TTL_MS).toISOString(),
        resend_available_at: new Date(proofNowMs).toISOString(),
        attempts: 0,
        max_attempts: 1,
        used: false,
      });
      if (proofErr) {
        return jsonResponse(req, 500, {
          ok: false,
          error: 'Verified email, but could not prepare administrator session. Please try again.',
        });
      }
      adminProofId = proofId;
    }

    return jsonResponse(req, 200, {
      ok: true,
      hashedToken,
      verificationType: 'magiclink',
      isNewUser,
      profileCompleted,
      isAdmin: isAuthorizedAdmin,
      ...(adminProofId ? { adminProofId } : {}),
    });
  }

  // ==================== 2B. ACTIVATE VERIFIED ADMIN SESSION ====================
  if (action === 'activate_admin_session') {
    const authHeader = req.headers.get('authorization') ?? '';
    const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!jwt) {
      return jsonResponse(req, 401, { ok: false, error: 'Authentication required.' });
    }

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(jwt);
    if (userErr || !userData.user) {
      return jsonResponse(req, 401, { ok: false, error: 'Invalid or expired session.' });
    }

    const sessionId = extractSessionIdFromJwt(jwt);
    if (!sessionId) {
      return jsonResponse(req, 401, { ok: false, error: 'Session identifier missing.' });
    }

    const adminProofId = String(body.adminProofId ?? '').trim();
    if (!UUID_REGEX.test(adminProofId)) {
      return jsonResponse(req, 400, { ok: false, error: 'Invalid verification proof.' });
    }

    const user = userData.user;
    const userEmail = (user.email ?? '').trim().toLowerCase();
    if (userEmail !== AUTHORIZED_ADMIN_EMAIL) {
      return jsonResponse(req, 403, { ok: false, error: 'Administrator access denied.' });
    }

    const { data: profileRow } = await supabaseAdmin
      .from('profiles')
      .select('id, email, role, admin_2fa_required')
      .eq('id', user.id)
      .maybeSingle();

    if (
      !profileRow ||
      profileRow.role !== 'admin' ||
      profileRow.email?.toLowerCase() !== AUTHORIZED_ADMIN_EMAIL ||
      profileRow.admin_2fa_required !== true
    ) {
      return jsonResponse(req, 403, { ok: false, error: 'Administrator access denied.' });
    }

    const { data: proofRow } = await supabaseAdmin
      .from('auth_email_otps')
      .select('id, code_hash, expires_at, used')
      .eq('id', adminProofId)
      .ilike('email', userEmail)
      .eq('used', false)
      .like('code_hash', `${ADMIN_PROOF_PREFIX}%`)
      .maybeSingle();

    if (!proofRow) {
      return jsonResponse(req, 400, {
        ok: false,
        error: 'Verification proof not found or already used. Please sign in again.',
      });
    }

    const nowMs = Date.now();
    if (nowMs > new Date(proofRow.expires_at).getTime()) {
      await supabaseAdmin.from('auth_email_otps').update({ used: true }).eq('id', proofRow.id);
      return jsonResponse(req, 400, {
        ok: false,
        error: 'Verification proof expired. Please sign in again.',
      });
    }

    const storedHex = proofRow.code_hash.slice(ADMIN_PROOF_PREFIX.length);
    const expectedSig = await computeAdminProofHmac(serviceRoleKey, profileRow.id, adminProofId);
    if (!constantTimeEqualHex(storedHex, expectedSig)) {
      return jsonResponse(req, 403, { ok: false, error: 'Invalid verification proof.' });
    }

    // Consume proof atomically (single-use)
    const { data: consumedProof } = await supabaseAdmin
      .from('auth_email_otps')
      .update({ used: true })
      .eq('id', proofRow.id)
      .eq('used', false)
      .select('id')
      .maybeSingle();

    if (!consumedProof) {
      return jsonResponse(req, 400, {
        ok: false,
        error: 'Verification proof has already been used.',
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
        error: 'Failed to establish verified administrator session.',
      });
    }

    await supabaseAdmin.from('profiles').update({ verified: true }).eq('id', user.id);

    await supabaseAdmin.from('admin_logs').insert({
      id: `log-${nowMs}-otp`,
      actor_email: AUTHORIZED_ADMIN_EMAIL,
      action: 'Verified Admin OTP session',
      target_name: sessionId.slice(0, 8),
      timestamp: new Date(nowMs).toISOString(),
    });

    return jsonResponse(req, 200, {
      ok: true,
      verified: true,
      expiresAt: verifiedUntilMs,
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

  // ==================== 4. ENSURE OAUTH PROFILE (Single-Account Guarantee) ====================
  if (action === 'ensure_oauth_profile') {
    const authHeader = req.headers.get('authorization') ?? '';
    const jwt = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
    if (!jwt) {
      return jsonResponse(req, 401, { ok: false, error: 'Authentication required.' });
    }

    const { data: userData, error: userErr } = await supabaseAdmin.auth.getUser(jwt);
    if (userErr || !userData.user) {
      return jsonResponse(req, 401, { ok: false, error: 'Invalid or expired session.' });
    }

    const authUser = userData.user;
    const email = (authUser.email ?? '').trim().toLowerCase();
    if (!email || !EMAIL_REGEX.test(email)) {
      return jsonResponse(req, 400, { ok: false, error: 'Verified email address is required.' });
    }

    const metaName = String(
      authUser.user_metadata?.full_name ?? authUser.user_metadata?.name ?? ''
    )
      .trim()
      .replace(/\s+/g, ' ');
    const isAdminEmail = email === AUTHORIZED_ADMIN_EMAIL;
    const cfg = await getStoreConfigSummary(supabaseAdmin);
    const nowIso = new Date().toISOString();
    const termsAccepted = body.termsAccepted === true;

    let { data: profileRow } = await supabaseAdmin
      .from('profiles')
      .select(
        'id, email, full_name, role, status, status_reason, verified, profile_completed, terms_accepted_at, privacy_accepted_at'
      )
      .eq('id', authUser.id)
      .maybeSingle();

    if (!profileRow) {
      // Check if a profile with this exact email already exists (should not happen when
      // Supabase identity linking is active, so prevent creating a duplicate profile row).
      const { data: existingByEmail } = await supabaseAdmin
        .from('profiles')
        .select(
          'id, email, full_name, role, status, status_reason, verified, profile_completed, terms_accepted_at, privacy_accepted_at'
        )
        .ilike('email', email)
        .maybeSingle();

      if (existingByEmail && existingByEmail.id !== authUser.id) {
        return jsonResponse(req, 409, {
          ok: false,
          code: 'account_exists',
          error:
            'An account with this email already exists. Please sign in using your email verification code.',
        });
      }

      const { error: insertErr } = await supabaseAdmin.from('profiles').upsert(
        {
          id: authUser.id,
          email,
          full_name: metaName || (isAdminEmail ? 'Administrator' : ''),
          role: isAdminEmail ? 'admin' : 'user',
          verified: true,
          admin_2fa_required: true,
          profile_completed: isAdminEmail || metaName.length >= 2,
          ...(termsAccepted
            ? {
                terms_accepted_at: nowIso,
                terms_version: cfg.termsVersion,
                privacy_accepted_at: nowIso,
                privacy_version: cfg.privacyVersion,
              }
            : {}),
        },
        { onConflict: 'id' }
      );

      if (insertErr) {
        return jsonResponse(req, 500, { ok: false, error: 'Could not initialize account profile.' });
      }

      const { data: createdRow } = await supabaseAdmin
        .from('profiles')
        .select(
          'id, email, full_name, role, status, status_reason, verified, profile_completed, terms_accepted_at, privacy_accepted_at'
        )
        .eq('id', authUser.id)
        .maybeSingle();
      profileRow = createdRow ?? null;
    } else {
      if (profileRow.role !== 'admin' && profileRow.status === 'suspended') {
        return jsonResponse(req, 403, {
          ok: false,
          code: 'suspended',
          error: profileRow.status_reason
            ? `Account suspended: ${profileRow.status_reason}`
            : 'This account has been suspended.',
        });
      }

      // Preserve existing user profile fields; only backfill empty name, verified flag, and missing consent.
      const patch: Record<string, unknown> = {};
      if (!profileRow.verified) patch.verified = true;
      if (!String(profileRow.full_name ?? '').trim() && metaName) {
        patch.full_name = metaName;
      }
      if (termsAccepted && !profileRow.terms_accepted_at) {
        patch.terms_accepted_at = nowIso;
        patch.terms_version = cfg.termsVersion;
      }
      if (termsAccepted && !profileRow.privacy_accepted_at) {
        patch.privacy_accepted_at = nowIso;
        patch.privacy_version = cfg.privacyVersion;
      }
      if (Object.keys(patch).length > 0) {
        await supabaseAdmin.from('profiles').update(patch).eq('id', authUser.id);
        if (typeof patch.full_name === 'string') {
          profileRow.full_name = patch.full_name;
        }
      }
    }

    const isAdmin = profileRow?.role === 'admin' && isAdminEmail;
    return jsonResponse(req, 200, {
      ok: true,
      email,
      fullName: String(profileRow?.full_name ?? metaName),
      isAdmin,
      profileCompleted: isAdmin ? true : Boolean(profileRow?.profile_completed),
    });
  }

  return jsonResponse(req, 400, { ok: false, error: 'Unsupported authentication action.' });
});
