import type { OtpRecord } from '../types/store';

export const OTP_EXPIRY_MS = 5 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_MAX_ATTEMPTS = 5;

export function generateEightDigitOtp(): string {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.getRandomValues) {
    const array = new Uint32Array(1);
    globalThis.crypto.getRandomValues(array);
    const num = array[0] % 100_000_000;
    return String(num).padStart(8, '0');
  }
  const fallback = Math.floor(Math.random() * 100_000_000);
  return String(fallback).padStart(8, '0');
}

export async function hashValue(input: string): Promise<string> {
  if (typeof globalThis !== 'undefined' && globalThis.crypto?.subtle) {
    const encoder = new TextEncoder();
    const data = encoder.encode(`heaven-cloud-store::${input}`);
    const digest = await globalThis.crypto.subtle.digest('SHA-256', data);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, '0'))
      .join('');
  }
  let hash = 2166136261;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return `fnv_${(hash >>> 0).toString(16).padStart(8, '0')}`;
}

export async function createOtpRecord(
  email: string,
  purpose: 'signup' | 'reset',
  nowMs = Date.now()
): Promise<{ record: OtpRecord; plainCode: string }> {
  const plainCode = generateEightDigitOtp();
  const codeHash = await hashValue(`${email.trim().toLowerCase()}::${purpose}::${plainCode}`);
  return {
    plainCode,
    record: {
      email: email.trim().toLowerCase(),
      purpose,
      codeHash,
      expiresAt: nowMs + OTP_EXPIRY_MS,
      resendAvailableAt: nowMs + OTP_RESEND_COOLDOWN_MS,
      attempts: 0,
      maxAttempts: OTP_MAX_ATTEMPTS,
      used: false,
    },
  };
}

export async function verifyOtpAttempt(
  record: OtpRecord,
  candidateCode: string,
  nowMs = Date.now()
): Promise<{
  valid: boolean;
  reason?: 'expired' | 'locked' | 'invalid' | 'used';
  updatedRecord: OtpRecord;
}> {
  if (record.used) {
    return { valid: false, reason: 'used', updatedRecord: record };
  }
  if (nowMs > record.expiresAt) {
    return { valid: false, reason: 'expired', updatedRecord: record };
  }
  if (record.attempts >= record.maxAttempts) {
    return { valid: false, reason: 'locked', updatedRecord: record };
  }

  const cleanCode = candidateCode.replace(/\D/g, '');
  const candidateHash = await hashValue(`${record.email}::${record.purpose}::${cleanCode}`);
  if (candidateHash !== record.codeHash) {
    const nextAttempts = record.attempts + 1;
    return {
      valid: false,
      reason: nextAttempts >= record.maxAttempts ? 'locked' : 'invalid',
      updatedRecord: {
        ...record,
        attempts: nextAttempts,
      },
    };
  }

  return {
    valid: true,
    updatedRecord: {
      ...record,
      used: true,
    },
  };
}

export function validateEmailFormat(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim());
}

export function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (password.length < 8) {
    return { valid: false, message: 'Password must be at least 8 characters long.' };
  }
  if (!/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return { valid: false, message: 'Password must include at least one letter and one number.' };
  }
  return { valid: true };
}
