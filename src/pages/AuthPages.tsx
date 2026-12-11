import React, { useEffect, useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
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
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-xs font-bold text-white dark:bg-white dark:text-[#090909]"
        >
          Go to Email Entry
        </button>
      </AuthShell>
    );
  }

  const expirySeconds = Math.max(0, Math.floor((activeOtpRecord.expiresAt - now) / 1000));
  const cooldownSeconds = Math.max(
    0,
    Math.ceil((activeOtpRecord.resendAvailableAt - now) / 1000)
  );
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
        <div className="mb-5 rounded-2xl bg-[#F5F5F5] p-4 dark:bg-[#141414]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#090909] dark:text-white">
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
        <div className="mb-5 rounded-2xl bg-[#F5F5F5] p-4 dark:bg-[#141414]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#090909] dark:text-white">
            <ShieldCheck className="h-4 w-4" />
            <span>Check Your Inbox</span>
          </div>
          <p className="mt-1 text-xs text-[#888888]">
            We sent a verification code to {activeOtpRecord.email}. Enter it below to continue.
          </p>
        </div>
      )}

      <form onSubmit={handleVerify} className="space-y-4">
        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="otp-code-input"
              className="block text-xs font-semibold text-[#090909] dark:text-white"
            >
              Verification Code
            </label>
            <span className="font-mono-tabular text-xs text-[#888888]">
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
            className="font-mono-tabular mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-center text-lg font-semibold tracking-[0.24em] text-[#090909] focus:outline-none dark:bg-[#141414] dark:text-white"
          />
        </div>

        {otpPurpose === 'reset' && (
          <div>
            <label
              htmlFor="otp-new-password"
              className="block text-xs font-semibold text-[#090909] dark:text-white"
            >
              New Password
            </label>
            <div className="mt-1.5 flex h-12 items-center gap-2 rounded-2xl bg-[#F5F5F5] px-4 dark:bg-[#141414]">
              <KeyRound className="h-4 w-4 text-[#888888]" />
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
            className="rounded-xl bg-[#F5F5F5] px-3 py-2 text-xs font-medium text-[#090909] dark:bg-[#191919] dark:text-white"
          >
            {error}
          </p>
        )}
        {info && <p className="text-xs text-[#888888]">{info}</p>}

        <button
          type="submit"
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Verify Code
        </button>

        <div className="pt-2 text-center">
          <button
            type="button"
            disabled={cooldownSeconds > 0}
            onClick={handleResend}
            className="min-h-[40px] text-xs font-medium text-[#888888] hover:text-[#090909] disabled:opacity-50 dark:hover:text-white"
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
