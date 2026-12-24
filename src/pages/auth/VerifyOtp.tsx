import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { toFiniteNumber } from '../../utils/catalog';
import { AuthShell } from './AuthShell';

const OTP_LENGTH = 8;

export const VerifyOtpPage: React.FC = () => {
  const {
    pendingAuthEmail,
    pendingOtpChallenge,
    sendUserEmailOtp,
    verifyUserEmailOtp,
    navigate,
  } = useStore();

  const targetEmail = pendingOtpChallenge?.email || pendingAuthEmail;
  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    inputRefs.current[0]?.focus();
  }, []);

  if (!targetEmail) {
    return (
      <AuthShell
        title="Verify your email"
        subtitle="Enter your email address to receive an 8-digit verification code."
        backTo="/auth"
      >
        <button
          type="button"
          onClick={() => navigate('/auth', { replace: true })}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Go to Email Sign In
        </button>
      </AuthShell>
    );
  }

  const expiresAt = toFiniteNumber(pendingOtpChallenge?.expiresAt, now);
  const resendAt = toFiniteNumber(pendingOtpChallenge?.resendAvailableAt, 0);
  const expirySeconds = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const cooldownSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const isExpired = Boolean(pendingOtpChallenge && expirySeconds === 0);
  const mins = Math.floor(expirySeconds / 60);
  const secs = expirySeconds % 60;
  const fullCode = digits.join('');

  const handleDigitChange = (index: number, raw: string) => {
    const cleaned = raw.replace(/\D/g, '');
    if (!cleaned) {
      setDigits((prev) => {
        const next = [...prev];
        next[index] = '';
        return next;
      });
      return;
    }

    if (cleaned.length > 1) {
      const next = [...digits];
      let cursor = index;
      for (const ch of cleaned) {
        if (cursor >= OTP_LENGTH) break;
        next[cursor] = ch;
        cursor += 1;
      }
      setDigits(next);
      const focusIdx = Math.min(OTP_LENGTH - 1, cursor);
      inputRefs.current[focusIdx]?.focus();
      setError(null);
      return;
    }

    setDigits((prev) => {
      const next = [...prev];
      next[index] = cleaned;
      return next;
    });
    setError(null);
    if (index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handleKeyDown = (index: number, e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Backspace') {
      if (digits[index]) {
        setDigits((prev) => {
          const next = [...prev];
          next[index] = '';
          return next;
        });
      } else if (index > 0) {
        setDigits((prev) => {
          const next = [...prev];
          next[index - 1] = '';
          return next;
        });
        inputRefs.current[index - 1]?.focus();
      }
    } else if (e.key === 'ArrowLeft' && index > 0) {
      inputRefs.current[index - 1]?.focus();
    } else if (e.key === 'ArrowRight' && index < OTP_LENGTH - 1) {
      inputRefs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text').replace(/\D/g, '').slice(0, OTP_LENGTH);
    if (!pasted) return;
    const next = Array(OTP_LENGTH).fill('');
    for (let i = 0; i < pasted.length; i++) {
      next[i] = pasted[i];
    }
    setDigits(next);
    setError(null);
    inputRefs.current[Math.min(OTP_LENGTH - 1, pasted.length - 1)]?.focus();
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (fullCode.length !== OTP_LENGTH) {
      setError('Enter all 8 digits from your email.');
      return;
    }

    setError(null);
    setInfo(null);
    setSubmitting(true);
    const res = await verifyUserEmailOtp(targetEmail, fullCode);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Verification failed.');
      if (res.code === 'locked' || res.code === 'expired' || res.code === 'used') {
        setDigits(Array(OTP_LENGTH).fill(''));
      }
      return;
    }

    navigate(res.nextRoute ?? '/apps', { replace: true });
  };

  const handleResend = async () => {
    if (cooldownSeconds > 0 || resending) return;
    setError(null);
    setInfo(null);
    setResending(true);
    const res = await sendUserEmailOtp(
      targetEmail,
      pendingOtpChallenge?.flow === 'signup' ? true : false
    );
    setResending(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not resend code.');
      return;
    }
    setDigits(Array(OTP_LENGTH).fill(''));
    inputRefs.current[0]?.focus();
    setInfo('A new 8-digit code has been sent to your email.');
  };

  return (
    <AuthShell
      title="Enter code"
      subtitle={`Sent to ${targetEmail}.`}
      backTo="/auth"
    >
      <div className="mb-5 flex items-center justify-between gap-3 text-[12px] text-[#737373] dark:text-[#A3A3A3]">
        <span>
          Expires in{' '}
          <span className="font-mono-tabular font-semibold text-[#090909] dark:text-white">
            {isExpired ? '00:00' : `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`}
          </span>
        </span>
        <button
          type="button"
          onClick={() => navigate('/auth', { replace: true })}
          className="font-semibold text-[#090909] underline underline-offset-2 dark:text-white"
        >
          Change email
        </button>
      </div>

      <form onSubmit={handleVerify} className="space-y-5">
        <div
          className="grid grid-cols-8 gap-1.5 sm:gap-2"
          role="group"
          aria-label="8-digit verification code"
        >
          {digits.map((digit, index) => (
            <input
              key={index}
              ref={(el) => {
                inputRefs.current[index] = el;
              }}
              type="text"
              inputMode="numeric"
              autoComplete={index === 0 ? 'one-time-code' : 'off'}
              maxLength={8}
              value={digit}
              disabled={submitting}
              aria-label={`Digit ${index + 1}`}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className="font-mono-tabular h-12 w-full rounded-xl border border-[#E5E5E5] bg-[#F5F5F5] text-center text-[17px] font-bold text-[#090909] transition-colors focus:border-[#090909] focus:bg-white focus:outline-none disabled:opacity-60 dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white dark:focus:border-white dark:focus:bg-[#262626]"
            />
          ))}
        </div>

        {isExpired && !error && (
          <p
            role="alert"
            className="rounded-2xl bg-[#090909] px-4 py-2.5 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
          >
            This verification code has expired. Request a new code below.
          </p>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-[#090909] px-4 py-2.5 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
          >
            {error}
          </p>
        )}

        {info && (
          <p className="rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-2.5 text-[12px] font-medium text-[#090909] dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:text-white">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting || fullCode.length !== OTP_LENGTH || isExpired}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#262626] disabled:opacity-50 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <span>Verify &amp; Continue</span>
          )}
        </button>

        <div className="pt-1 text-center">
          <button
            type="button"
            disabled={cooldownSeconds > 0 || resending}
            onClick={handleResend}
            className="inline-flex min-h-[40px] items-center rounded-full px-4 text-[12px] font-semibold text-[#090909] hover:bg-[#F5F5F5] disabled:opacity-50 dark:text-white dark:hover:bg-[#262626]"
          >
            {resending
              ? 'Sending new code...'
              : cooldownSeconds > 0
              ? `Resend code in ${cooldownSeconds}s`
              : 'Resend code'}
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export default VerifyOtpPage;
