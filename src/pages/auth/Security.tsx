import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { toFiniteNumber } from '../../utils/catalog';
import { AuthShell } from './AuthShell';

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

  const [code, setCode] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resending, setResending] = useState(false);
  const [now, setNow] = useState(Date.now());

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
      navigate('/admin/dashboard', { replace: true });
      return;
    }
    if (!pendingAdminSecurity) {
      navigate('/auth', { replace: true });
    }
  }, [authLoading, currentUser, adminSessionVerified, pendingAdminSecurity, navigate]);

  if (authLoading || !pendingAdminSecurity) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-white dark:bg-[#090909]">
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

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    setBusy(true);
    const res = await verifyAdminOtp(code);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Verification failed.');
      return;
    }
    navigate('/admin/dashboard', { replace: true });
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
    setCode('');
    setInfo('A new 8-digit verification code has been sent.');
  };

  const handleCancel = async () => {
    await cancelAdminSecurity();
    navigate('/auth', { replace: true });
  };

  return (
    <AuthShell
      title="Security Verification"
      subtitle={`Enter the 8-digit verification code sent to ${pendingAdminSecurity.email}.`}
      onBackClick={handleCancel}
    >
      <div className="mb-5 rounded-[22px] border border-[#E5E5E5] bg-[#F5F5F5] p-4 dark:border-[#242424] dark:bg-[#1E1E1E]">
        <div className="flex items-center gap-2 text-xs font-bold text-[#090909] dark:text-white">
          <ShieldCheck className="h-4 w-4" />
          <span>Mandatory Two-Factor Authentication</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#737373] dark:text-[#B3B3B3]">
          Administrator access requires an 8-digit single-use verification code before any
          dashboard controls are unlocked. Codes expire after 5 minutes.
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="admin-security-otp"
              className="block text-xs font-bold text-[#090909] dark:text-white"
            >
              8-Digit Security Code
            </label>
            <span className="font-mono-tabular rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>
          <input
            id="admin-security-otp"
            type="text"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={8}
            required
            autoFocus
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="00000000"
            className="font-mono-tabular mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-center text-lg font-bold tracking-[0.24em] text-[#090909] placeholder-[#737373] focus:outline-2 focus:outline-[#090909] dark:bg-[#141414] dark:sm:bg-[#262626] dark:text-white dark:placeholder-[#808080] dark:focus:outline-white"
          />
          <p className="mt-1.5 text-[11px] font-medium text-[#737373] dark:text-[#808080]">
            {attemptsRemaining} verification{' '}
            {attemptsRemaining === 1 ? 'attempt' : 'attempts'} remaining
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-[#090909] px-4 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
          >
            {error}
          </p>
        )}
        {info && (
          <p className="rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 py-2 text-xs font-semibold text-[#090909] dark:border-[#333333] dark:bg-[#262626] dark:text-white">
            {info}
          </p>
        )}

        <button
          type="submit"
          disabled={busy || code.length !== 8}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#262626] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Verifying Code...' : 'Verify & Open Dashboard'}
        </button>

        <div className="flex flex-col items-center gap-1.5 pt-2">
          <button
            type="button"
            disabled={resending || cooldownSeconds > 0}
            onClick={handleResend}
            className="inline-flex min-h-[38px] items-center rounded-full px-4 text-xs font-semibold text-[#090909] hover:bg-[#EBEBEB] disabled:opacity-50 dark:text-white dark:hover:bg-[#262626]"
          >
            {resending
              ? 'Sending verification code...'
              : cooldownSeconds > 0
              ? `Resend code available in ${cooldownSeconds}s`
              : 'Resend 8-digit code'}
          </button>
          <button
            type="button"
            onClick={handleCancel}
            className="inline-flex min-h-[36px] items-center rounded-full px-4 text-xs font-semibold text-[#525252] hover:bg-[#EBEBEB] hover:text-[#090909] dark:text-[#B3B3B3] dark:hover:bg-[#262626] dark:hover:text-white"
          >
            Cancel &amp; Sign Out
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export default SecurityPage;
