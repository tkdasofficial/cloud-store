import React, { useState } from 'react';
import { Loader2, Mail } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { validateEmailFormat } from '../../utils/auth';
import { AuthShell } from './AuthShell';

export const AuthEntryPage: React.FC = () => {
  const { pendingAuthEmail, sendUserEmailOtp, navigate } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleEmailChange = (val: string) => {
    setEmail(val);
    if (error) setError(null);
  };

  const handleContinue = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = email.trim().toLowerCase();
    if (!validateEmailFormat(cleanEmail)) {
      setError('Enter a valid email address.');
      return;
    }

    setError(null);
    setSubmitting(true);
    // Entering email and continuing automatically accepts Terms of Service & Privacy Policy
    const res = await sendUserEmailOtp(cleanEmail, true);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not send verification code.');
      return;
    }

    navigate('/auth/verify');
  };

  return (
    <AuthShell
      title="Welcome to Cloud Store"
      subtitle="Enter your email to sign in or create an account."
    >
      <form onSubmit={handleContinue} className="space-y-4">
        <div>
          <label
            htmlFor="auth-entry-email"
            className="sr-only"
          >
            Email address
          </label>
          <div className="flex h-[54px] items-center gap-3 rounded-full border border-[#D4D4D4] bg-[#F7F7F7] pl-5 pr-4 transition-all duration-150 focus-within:border-[#090909] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#090909]/10 dark:border-[#2C2C2C] dark:bg-[#141414] dark:focus-within:border-white dark:focus-within:bg-[#181818] dark:focus-within:ring-white/15">
            <Mail
              className="h-[18px] w-[18px] shrink-0 text-[#737373] dark:text-[#8A8A8A]"
              strokeWidth={1.75}
              aria-hidden="true"
            />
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
              className="w-full bg-transparent text-[15px] text-[#090909] placeholder-[#737373] focus:outline-none disabled:opacity-60 dark:text-white dark:placeholder-[#737373]"
            />
          </div>
        </div>

        {error && (
          <p
            role="alert"
            className="px-2 text-center text-[13px] font-medium text-[#B91C1C] dark:text-[#FCA5A5]"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={submitting}
          className="inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#090909] px-7 text-[15px] font-semibold tracking-[-0.01em] text-white transition-all duration-150 hover:bg-[#222222] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5] dark:focus-visible:outline-white"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Sending code...</span>
            </>
          ) : (
            <span>Continue</span>
          )}
        </button>

        <p className="pt-3 text-center text-[12px] leading-relaxed text-[#737373] dark:text-[#8A8A8A]">
          By continuing, you agree to HEAVEN&apos;s{' '}
          <button
            type="button"
            onClick={() => navigate('/terms-service')}
            className="text-[#090909] underline decoration-[#A3A3A3] underline-offset-3 transition-colors hover:decoration-[#090909] dark:text-white dark:decoration-[#525252] dark:hover:decoration-white"
          >
            Terms of Service
          </button>{' '}
          and{' '}
          <button
            type="button"
            onClick={() => navigate('/privacy-policy')}
            className="text-[#090909] underline decoration-[#A3A3A3] underline-offset-3 transition-colors hover:decoration-[#090909] dark:text-white dark:decoration-[#525252] dark:hover:decoration-white"
          >
            Privacy Policy
          </button>
          .
        </p>
      </form>
    </AuthShell>
  );
};

export default AuthEntryPage;
