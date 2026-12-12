import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { toFiniteNumber } from '../utils/catalog';
import { AuthShell } from './auth/AuthShell';

export { AuthEntryPage } from './auth/Auth';
export { LoginPage } from './auth/Login';
export { SignupPage } from './auth/Signup';
export { ForgotPasswordPage } from './auth/ForgotPassword';
export { ResetPasswordPage } from './auth/ResetPassword';
export { SecurityPage } from './auth/Security';

export const VerifyOtpPage: React.FC = () => {
  const {
    activeOtpRecord,
    otpPurpose,
    simulatedInboxOtp,
    verifyOtpAndComplete,
    resendOtp,
    navigate,
  } = useStore();

  const [code, setCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(t);
  }, []);

  if (!activeOtpRecord) {
    return (
      <AuthShell
        title="Verify Email"
        subtitle="Start registration or password recovery to receive an 8-digit verification code."
        backTo="/auth"
      >
        <button
          type="button"
          onClick={() => navigate('/auth')}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Go to Email Entry
        </button>
      </AuthShell>
    );
  }

  const expiresAt = toFiniteNumber(activeOtpRecord.expiresAt, now);
  const resendAt = toFiniteNumber(activeOtpRecord.resendAvailableAt, now);
  const expirySeconds = Math.max(0, Math.floor((expiresAt - now) / 1000));
  const cooldownSeconds = Math.max(0, Math.ceil((resendAt - now) / 1000));
  const mins = Math.floor(expirySeconds / 60);
  const secs = expirySeconds % 60;

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setInfo(null);
    const res = await verifyOtpAndComplete(code, newPassword);
    if (!res.ok) {
      setError(res.error ?? 'Verification failed.');
      return;
    }
    navigate(otpPurpose === 'signup' ? '/account' : '/auth/login', { replace: true });
  };

  const handleResend = async () => {
    setError(null);
    const res = await resendOtp();
    if (!res.ok) {
      setError(res.error ?? 'Unable to resend code.');
      return;
    }
    setInfo('A new 8-digit code has been issued.');
  };

  return (
    <AuthShell
      title="Email Verification"
      subtitle={`Enter the verification code sent to ${activeOtpRecord.email}.`}
      backTo={otpPurpose === 'signup' ? '/auth/signup' : '/auth/forgot-password'}
    >
      {simulatedInboxOtp ? (
        <div className="mb-5 rounded-[22px] border border-[#E5E5E5] bg-[#F5F5F5] p-4 dark:border-[#242424] dark:bg-[#1E1E1E]">
          <div className="flex items-center gap-2 text-xs font-bold text-[#090909] dark:text-white">
            <ShieldCheck className="h-4 w-4" />
            <span>Verification Code</span>
          </div>
          <p
            data-testid="simulated-otp-code"
            className="font-mono-tabular mt-2 text-lg font-bold tracking-[0.22em] text-[#090909] dark:text-white"
          >
            {simulatedInboxOtp}
          </p>
        </div>
      ) : (
        <div className="mb-5 rounded-[22px] bg-[#F5F5F5] p-4 dark:bg-[#1E1E1E]">
          <div className="flex items-center gap-2 text-xs font-bold text-[#090909] dark:text-white">
            <ShieldCheck className="h-4 w-4" />
            <span>Check Your Inbox</span>
          </div>
          <p className="mt-1 text-xs text-[#737373] dark:text-[#B3B3B3]">
            We sent a verification code to {activeOtpRecord.email}. Enter it below to continue.
          </p>
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="otp-code-input"
              className="block text-xs font-bold text-[#090909] dark:text-white"
            >
              Verification Code
            </label>
            <span className="font-mono-tabular rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[11px] font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
              {String(mins).padStart(2, '0')}:{String(secs).padStart(2, '0')}
            </span>
          </div>
          <input
            id="otp-code-input"
            type="text"
            inputMode="numeric"
            maxLength={8}
            required
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, '').slice(0, 8))}
            placeholder="00000000"
            className="font-mono-tabular mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-center text-lg font-bold tracking-[0.24em] text-[#090909] focus:outline-2 focus:outline-[#090909] dark:bg-[#262626] dark:text-white dark:focus:outline-white"
          />
        </div>

        {otpPurpose === 'reset' && (
          <div>
            <label
              htmlFor="otp-new-password"
              className="block text-xs font-bold text-[#090909] dark:text-white"
            >
              New Password
            </label>
            <div className="mt-1.5 flex h-12 items-center gap-2 rounded-2xl bg-[#F5F5F5] px-4 focus-within:ring-2 focus-within:ring-[#090909]/30 dark:bg-[#262626] dark:focus-within:ring-white/30">
              <KeyRound className="h-4 w-4 text-[#090909] dark:text-white" />
              <input
                id="otp-new-password"
                type="password"
                required
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="Min 8 chars, letter + number"
                className="w-full bg-transparent text-sm text-[#090909] focus:outline-none dark:text-white"
              />
            </div>
          </div>
        )}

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
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Verify Code
        </button>

        <div className="pt-2 text-center">
          <button
            type="button"
            disabled={cooldownSeconds > 0}
            onClick={handleResend}
            className="inline-flex min-h-[40px] items-center rounded-full px-4 text-xs font-semibold text-[#090909] hover:bg-[#F5F5F5] disabled:opacity-50 dark:text-white dark:hover:bg-[#262626]"
          >
            {cooldownSeconds > 0
              ? `Resend code available in ${cooldownSeconds}s`
              : 'Resend verification code'}
          </button>
        </div>
      </form>
    </AuthShell>
  );
};
