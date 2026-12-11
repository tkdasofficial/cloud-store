import React, { useEffect, useState } from 'react';
import { ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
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
        <div className="h-6 w-6 animate-spin rounded-full bg-[#090909]/20 dark:bg-white/20" />
      </div>
    );
  }

  const expirySeconds = Math.max(0, Math.floor((pendingAdminSecurity.expiresAt - now) / 1000));
  const cooldownSeconds = Math.max(
    0,
    Math.ceil((pendingAdminSecurity.resendAvailableAt - now) / 1000)
  );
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
      <div className="mb-5 rounded-2xl bg-[#F5F5F5] p-4 dark:bg-[#141414]">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#090909] dark:text-white">
          <ShieldCheck className="h-4 w-4" />
          <span>Mandatory Two-Factor Authentication</span>
        </div>
        <p className="mt-1 text-xs leading-relaxed text-[#888888]">
          Administrator access requires an 8-digit single-use verification code before any
          dashboard controls are unlocked. Codes expire after 5 minutes.
        </p>
      </div>

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="admin-security-otp"
              className="block text-xs font-semibold text-[#090909] dark:text-white"
            >
              8-Digit Security Code
            </label>
            <span className="font-mono-tabular text-xs text-[#888888]">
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
            className="font-mono-tabular mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-center text-lg font-semibold tracking-[0.24em] text-[#090909] placeholder-[#888888] focus:outline-none dark:bg-[#141414] dark:text-white"
          />
          <p className="mt-1.5 text-[11px] text-[#888888]">
            {pendingAdminSecurity.attemptsRemaining} verification{' '}
            {pendingAdminSecurity.attemptsRemaining === 1 ? 'attempt' : 'attempts'} remaining
          </p>
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-[#F5F5F5] px-3 py-2 text-xs font-medium text-[#090909] dark:bg-[#191919] dark:text-white"
          >
            {error}
          </p>
        )}
        {info && <p className="text-xs text-[#888888]">{info}</p>}

        <button
          type="submit"
          disabled={busy || code.length !== 8}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Verifying Code...' : 'Verify & Open Dashboard'}
        </button>

        <div className="flex flex-col items-center gap-1 pt-2">
          <button
            type="button"
            disabled={resending || cooldownSeconds > 0}
            onClick={handleResend}
            className="min-h-[40px] text-xs font-medium text-[#888888] hover:text-[#090909] disabled:opacity-50 dark:hover:text-white"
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
            className="min-h-[36px] text-xs font-medium text-[#888888] hover:text-[#090909] dark:hover:text-white"
          >
            Cancel &amp; Sign Out
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export default SecurityPage;
