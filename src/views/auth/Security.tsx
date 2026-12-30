import React, { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { toFiniteNumber } from '../../utils/catalog';
import { AuthShell } from './AuthShell';

const OTP_LENGTH = 8;

export const SecurityPage: React.FC = () => {
  const {
    authLoading,
    currentUser,
    adminSessionVerified,
    pendingAdminSecurity,
    verifyAdminOtp,
    issueAdminOtp,
    cancelAdminSecurity,
    navigate,
  } = useStore();

  const [digits, setDigits] = useState<string[]>(() => Array(OTP_LENGTH).fill(''));
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [now, setNow] = useState(Date.now());
  const inputRefs = useRef<Array<HTMLInputElement | null>>([]);

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  useEffect(() => {
    if (pendingAdminSecurity?.initialError) {
      setError(pendingAdminSecurity.initialError);
    }
  }, [pendingAdminSecurity?.initialError]);

  useEffect(() => {
    if (authLoading) return;
    if (currentUser?.role === 'admin' && adminSessionVerified) {
      navigate('/security/dashboard', { replace: true });
      return;
    }
    if (!pendingAdminSecurity) {
      navigate('/auth', { replace: true });
    }
  }, [authLoading, currentUser, adminSessionVerified, pendingAdminSecurity, navigate]);

  useEffect(() => {
    if (!authLoading && pendingAdminSecurity) {
      inputRefs.current[0]?.focus();
    }
  }, [authLoading, pendingAdminSecurity]);

  if (authLoading || !pendingAdminSecurity) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-white dark:bg-[#090909]">
        <div className="h-7 w-7 animate-spin rounded-full border-2 border-[#090909]/20 border-t-[#090909] dark:border-white/20 dark:border-t-white" />
      </div>
    );
  }

  const expiresAt = toFiniteNumber(pendingAdminSecurity.expiresAt, now);
  const resendAt = toFiniteNumber(pendingAdminSecurity.resendAvailableAt, now);
  const attemptsRemaining = Math.max(
    0,
    Math.round(toFiniteNumber(pendingAdminSecurity.attemptsRemaining, 0))
  );
  const expirySeconds = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const cooldownSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));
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
      inputRefs.current[Math.min(OTP_LENGTH - 1, cursor)]?.focus();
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
    setError(null);
    setInfo(null);
    setBusy(true);
    const res = await verifyAdminOtp(fullCode);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Verification failed.');
      return;
    }
    navigate('/security/dashboard', { replace: true });
  };

  const handleResend = async () => {
    setError(null);
    setInfo(null);
    setResending(true);
    const res = await issueAdminOtp();
    setResending(false);
    if (!res.ok) {
      setError(res.error ?? 'Unable to send verification code.');
      return;
    }
    setDigits(Array(OTP_LENGTH).fill(''));
    inputRefs.current[0]?.focus();
    setInfo('A new 8-digit verification code has been sent.');
  };

  const handleCancel = async () => {
    await cancelAdminSecurity();
    navigate('/auth', { replace: true });
  };

  return (
    <AuthShell
      title="Security verification"
      subtitle={
        <>
          Enter the 8-digit admin code sent to{' '}
          <span className="font-medium text-[#090909] dark:text-white">
            {pendingAdminSecurity.email}
          </span>
          .
        </>
      }
      onBackClick={handleCancel}
    >
      <form onSubmit={handleVerify} className="space-y-6">
        <div
          className="grid w-full grid-cols-8 gap-1.5 sm:gap-2"
          role="group"
          aria-label="8-digit admin security code"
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
              disabled={busy}
              aria-label={`Digit ${index + 1}`}
              onChange={(e) => handleDigitChange(index, e.target.value)}
              onKeyDown={(e) => handleKeyDown(index, e)}
              onPaste={handlePaste}
              className={`font-mono-tabular aspect-square w-full min-w-0 rounded-xl border text-center text-[17px] font-semibold transition-all duration-150 focus:border-[#090909] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#090909]/10 disabled:opacity-60 sm:text-[19px] dark:focus:border-white dark:focus:bg-[#1C1C1C] dark:focus:ring-white/15 ${
                digit
                  ? 'border-[#090909]/60 bg-white text-[#090909] dark:border-white/50 dark:bg-[#1A1A1A] dark:text-white'
                  : 'border-[#D4D4D4] bg-[#F7F7F7] text-[#090909] dark:border-[#2C2C2C] dark:bg-[#141414] dark:text-white'
              }`}
            />
          ))}
        </div>

        <p className="font-mono-tabular text-center text-[12px] text-[#737373] dark:text-[#8A8A8A]">
          {attemptsRemaining} {attemptsRemaining === 1 ? 'attempt' : 'attempts'} remaining · Expires in{' '}
          {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
        </p>

        {error && (
          <p
            role="alert"
            className="text-center text-[13px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            {error}
          </p>
        )}
        {info && (
          <p className="text-center text-[13px] font-medium text-[#090909] dark:text-white">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || fullCode.length !== OTP_LENGTH}
          className="inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#090909] px-7 text-[15px] font-semibold tracking-[-0.01em] text-white transition-all duration-150 hover:bg-[#222222] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] disabled:opacity-45 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5] dark:focus-visible:outline-white"
        >
          {busy ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Verifying...</span>
            </>
          ) : (
            <span>Verify &amp; Open Dashboard</span>
          )}
        </button>

        <div className="flex items-center justify-center gap-4 text-[13px]">
          <button
            type="button"
            disabled={resending || cooldownSeconds > 0}
            onClick={handleResend}
            className="whitespace-nowrap font-medium text-[#090909] transition-opacity hover:opacity-70 disabled:opacity-45 dark:text-white"
          >
            {resending
              ? 'Sending...'
              : cooldownSeconds > 0
              ? `Resend in ${cooldownSeconds}s`
              : 'Resend code'}
          </button>
          <span aria-hidden="true" className="text-[#D4D4D4] dark:text-[#3A3A3A]">
            ·
          </span>
          <button
            type="button"
            onClick={handleCancel}
            className="whitespace-nowrap text-[#525252] transition-colors hover:text-[#090909] dark:text-[#A3A3A3] dark:hover:text-white"
          >
            Sign out
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export default SecurityPage;
