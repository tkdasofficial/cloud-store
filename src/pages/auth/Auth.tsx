import React, { useState } from 'react';
import { Loader2, Mail } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { validateEmailFormat } from '../../utils/auth';
import { AuthShell } from './AuthShell';

export const AuthEntryPage: React.FC = () => {
  const { pendingAuthEmail, sendUserEmailOtp, navigate, storeConfig } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [needsConsent, setNeedsConsent] = useState(false);
  const [termsAccepted, setTermsAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (needsConsent) {
      setNeedsConsent(false);
      setTermsAccepted(false);
    }
    if (error) setError(null);
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmailFormat(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    if (needsConsent && !termsAccepted) {
      setError(
        `Please agree to the Terms of Service and Privacy Policy to continue creating your ${storeConfig.storeName} account.`
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    const res = await sendUserEmailOtp(cleanEmail, needsConsent ? termsAccepted : false);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not send verification code.');
      return;
    }

    if (res.requiresConsent) {
      setNeedsConsent(true);
      setTermsAccepted(false);
      return;
    }

    navigate('/auth/verify');
  };

  return (
    <AuthShell
      title="Welcome"
      subtitle="Enter your email to get an 8-digit code."
    >
      <form onSubmit={handleContinue} className="space-y-4">
        <div>
          <label
            htmlFor="auth-entry-email"
            className="block text-[12px] font-semibold text-[#090909] dark:text-white"
          >
            Email address
          </label>
          <div className="mt-1.5 flex h-12 items-center gap-2.5 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 focus-within:border-[#090909] focus-within:bg-white dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:focus-within:border-white dark:focus-within:bg-[#262626]">
            <Mail className="h-4 w-4 shrink-0 text-[#525252] dark:text-[#B3B3B3]" />
            <input
              id="auth-entry-email"
              type="email"
              autoComplete="email"
              required
              autoFocus
              value={email}
              disabled={submitting}
              onChange={(e) => handleEmailChange(e.target.value)}
              placeholder="name@example.com"
              className="w-full bg-transparent text-[14px] text-[#090909] placeholder-[#737373] focus:outline-none disabled:opacity-60 dark:text-white dark:placeholder-[#808080]"
            />
          </div>
        </div>

        {needsConsent && (
          <div className="rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-4 dark:border-[#2E2E2E] dark:bg-[#1E1E1E]">
            <label className="flex cursor-pointer items-start gap-3">
              <input
                type="checkbox"
                checked={termsAccepted}
                onChange={(e) => {
                  setTermsAccepted(e.target.checked);
                  if (error) setError(null);
                }}
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#090909] dark:accent-white"
              />
              <span className="text-[12px] leading-relaxed text-[#525252] dark:text-[#B3B3B3]">
                By continuing, you agree to {storeConfig.storeName}&apos;s{' '}
                <button
                  type="button"
                  onClick={() => navigate('/terms-service')}
                  className="font-semibold text-[#090909] underline underline-offset-2 dark:text-white"
                >
                  Terms of Service
                </button>{' '}
                and{' '}
                <button
                  type="button"
                  onClick={() => navigate('/privacy-policy')}
                  className="font-semibold text-[#090909] underline underline-offset-2 dark:text-white"
                >
                  Privacy Policy
                </button>
                .
              </span>
            </label>
          </div>
        )}

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-[#090909] px-4 py-2.5 text-[12px] font-medium text-white dark:bg-white dark:text-[#090909]"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex min-h-[48px] w-full items-center justify-center gap-2 rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#262626] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Sending code...</span>
            </>
          ) : needsConsent ? (
            <span>Agree &amp; Send Code</span>
          ) : (
            <span>Continue</span>
          )}
        </button>

        <div className="pt-2 text-center text-[12px] leading-relaxed text-[#737373] dark:text-[#808080]">
          <button
            type="button"
            onClick={() => navigate('/terms-service')}
            className="underline underline-offset-2 hover:text-[#090909] dark:hover:text-white"
          >
            Terms of Service
          </button>
          <span className="mx-2">·</span>
          <button
            type="button"
            onClick={() => navigate('/privacy-policy')}
            className="underline underline-offset-2 hover:text-[#090909] dark:hover:text-white"
          >
            Privacy Policy
          </button>
          <span className="mx-2">·</span>
          <button
            type="button"
            onClick={() => navigate('/support')}
            className="underline underline-offset-2 hover:text-[#090909] dark:hover:text-white"
          >
            Support
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export default AuthEntryPage;
