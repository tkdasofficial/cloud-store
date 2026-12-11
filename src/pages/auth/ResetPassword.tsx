import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AuthShell } from './AuthShell';

export const ResetPasswordPage: React.FC = () => {
  const {
    activeOtpRecord,
    pendingAuthEmail,
    recoverySessionReady,
    verifyOtpAndComplete,
    completePasswordRecoverySession,
    resendOtp,
    navigate,
  } = useStore();

  const [email, setEmail] = useState(activeOtpRecord?.email || pendingAuthEmail || '');
  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  const cooldownSeconds = activeOtpRecord
    ? Math.max(0, Math.ceil((activeOtpRecord.resendAvailableAt - now) / 1000))
    : 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);

    if (newPassword !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setBusy(true);
    if (recoverySessionReady) {
      const res = await completePasswordRecoverySession(newPassword);
      setBusy(false);
      if (!res.ok) {
        setError(res.error ?? 'Failed to update password.');
        return;
      }
      navigate('/auth/login', { replace: true });
      return;
    }

    const res = await verifyOtpAndComplete(code, newPassword, email);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Unable to reset password.');
      return;
    }
    navigate('/auth/login', { replace: true });
  };

  const handleResend = async () => {
    setError(null);
    const res = await resendOtp();
    if (!res.ok) {
      setError(res.error ?? 'Unable to resend recovery code.');
      return;
    }
    setInfo('A new recovery code has been sent to your email.');
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle={
        recoverySessionReady
          ? 'Choose a strong new password to secure your account.'
          : 'Enter the recovery code from your email and choose a new password.'
      }
      backTo="/auth/forgot-password"
    >
      <div className="mb-5 rounded-2xl bg-[#F5F5F5] p-4 dark:bg-[#141414]">
        <div className="flex items-center gap-2 text-xs font-semibold text-[#090909] dark:text-white">
          <ShieldCheck className="h-4 w-4" />
          <span>
            {recoverySessionReady ? 'Recovery Session Verified' : 'Check Your Inbox'}
          </span>
        </div>
        <p className="mt-1 text-xs text-[#888888]">
          {recoverySessionReady
            ? 'After saving your new password, sign in normally to complete authentication.'
            : 'Enter the verification code sent to your email or click the recovery link in your inbox.'}
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {!recoverySessionReady && (
          <>
            <div>
              <label
                htmlFor="reset-confirm-email"
                className="block text-xs font-semibold text-[#090909] dark:text-white"
              >
                Email Address
              </label>
              <input
                id="reset-confirm-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@domain.com"
                className="mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:bg-[#141414] dark:text-white"
              />
            </div>

            <div>
              <label
                htmlFor="reset-otp-code"
                className="block text-xs font-semibold text-[#090909] dark:text-white"
              >
                Recovery Code
              </label>
              <input
                id="reset-otp-code"
                type="text"
                inputMode="numeric"
                maxLength={8}
                required
                value={code}
                onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
                placeholder="00000000"
                className="font-mono-tabular mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-center text-lg font-semibold tracking-[0.24em] text-[#090909] focus:outline-none dark:bg-[#141414] dark:text-white"
              />
            </div>
          </>
        )}

        <div>
          <label
            htmlFor="reset-new-password"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            New Password
          </label>
          <div className="mt-1.5 flex h-12 items-center gap-2 rounded-2xl bg-[#F5F5F5] px-4 dark:bg-[#141414]">
            <KeyRound className="h-4 w-4 text-[#888888]" />
            <input
              id="reset-new-password"
              type="password"
              required
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Min 8 chars, letter + number"
              className="w-full bg-transparent text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:text-white"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="reset-confirm-password"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            Confirm Password
          </label>
          <div className="mt-1.5 flex h-12 items-center gap-2 rounded-2xl bg-[#F5F5F5] px-4 dark:bg-[#141414]">
            <KeyRound className="h-4 w-4 text-[#888888]" />
            <input
              id="reset-confirm-password"
              type="password"
              required
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Re-enter new password"
              className="w-full bg-transparent text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:text-white"
            />
          </div>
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
          disabled={busy}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Updating password...' : 'Update Password'}
        </button>

        {!recoverySessionReady && activeOtpRecord && (
          <div className="pt-2 text-center">
            <button
              type="button"
              disabled={cooldownSeconds > 0}
              onClick={handleResend}
              className="min-h-[40px] text-xs font-medium text-[#888888] hover:text-[#090909] disabled:opacity-50 dark:hover:text-white"
            >
              {cooldownSeconds > 0
                ? `Resend code available in ${cooldownSeconds}s`
                : 'Resend recovery code'}
            </button>
          </div>
        )}
      </form>
    </AuthShell>
  );
};

export default ResetPasswordPage;
