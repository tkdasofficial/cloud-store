import React, { useEffect, useState } from 'react';
import { ExternalLink, Loader2, Mail } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { validateEmailFormat } from '../../utils/auth';
import { DEFAULT_HOME_PATH, sanitizeInternalPath } from '../../utils/navigation';
import { AuthShell } from './AuthShell';

const GoogleMark: React.FC = () => (
  <svg
    className="h-[18px] w-[18px] shrink-0"
    viewBox="0 0 24 24"
    aria-hidden="true"
  >
    <path
      fill="#4285F4"
      d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
    />
    <path
      fill="#34A853"
      d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
    />
    <path
      fill="#FBBC05"
      d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
    />
    <path
      fill="#EA4335"
      d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
    />
  </svg>
);

export const AuthEntryPage: React.FC = () => {
  const {
    authLoading,
    currentUser,
    adminSessionVerified,
    pendingAdminSecurity,
    pendingIntendedAction,
    pendingAuthEmail,
    sendUserEmailOtp,
    signInWithGoogle,
    clearPendingIntendedAction,
    navigate,
  } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [oauthFallbackUrl, setOauthFallbackUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [returningFromOAuth, setReturningFromOAuth] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (searchParams.get('error') || hashParams.get('error')) return false;
    const hasUrlToken =
      searchParams.has('code') ||
      hashParams.has('access_token') ||
      hashParams.has('refresh_token');
    let hasPending = false;
    try {
      const raw = localStorage.getItem('heaven_store_oauth_pending_v1');
      if (raw) {
        const parsed = JSON.parse(raw) as { startedAt?: number };
        hasPending =
          typeof parsed.startedAt === 'number' &&
          Date.now() - parsed.startedAt <= 15 * 60 * 1000;
      }
    } catch {
      hasPending = false;
    }
    return hasUrlToken || hasPending;
  });

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const searchParams = new URLSearchParams(window.location.search);
    const hashParams = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    const oauthErr = searchParams.get('error') || hashParams.get('error');
    const oauthDesc =
      searchParams.get('error_description') || hashParams.get('error_description');

    if (oauthErr) {
      setReturningFromOAuth(false);
      try {
        localStorage.removeItem('heaven_store_oauth_pending_v1');
      } catch {
        // Ignore storage errors cleanly
      }
      if (oauthErr === 'access_denied') {
        setError('Google sign-in was canceled.');
      } else {
        setError(oauthDesc ? oauthDesc.replace(/\+/g, ' ') : 'Google sign-in failed. Please try again.');
      }
      window.history.replaceState(window.history.state, '', window.location.pathname);
    }
  }, []);

  useEffect(() => {
    if (!authLoading && !currentUser && !pendingAdminSecurity && returningFromOAuth) {
      setReturningFromOAuth(false);
    }
  }, [authLoading, currentUser, pendingAdminSecurity, returningFromOAuth]);

  const isBusy = submitting || googleLoading;

  useEffect(() => {
    if (authLoading || isBusy) return;
    if (pendingAdminSecurity) {
      navigate('/auth/security', { replace: true });
      return;
    }
    if (!currentUser) return;
    if (currentUser.role === 'admin') {
      navigate(adminSessionVerified ? '/security/dashboard' : '/auth/security', { replace: true });
      return;
    }
    if (!currentUser.profileCompleted) {
      navigate('/auth/getting-started', { replace: true });
      return;
    }
    const nextRoute = sanitizeInternalPath(pendingIntendedAction?.returnPath, DEFAULT_HOME_PATH);
    if (pendingIntendedAction?.returnPath) {
      clearPendingIntendedAction();
    }
    navigate(nextRoute, { replace: true });
  }, [
    adminSessionVerified,
    authLoading,
    clearPendingIntendedAction,
    currentUser,
    isBusy,
    navigate,
    pendingAdminSecurity,
    pendingIntendedAction?.returnPath,
  ]);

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
    setOauthFallbackUrl(null);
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

  const handleGoogleContinue = async () => {
    if (isBusy) return;
    setError(null);
    setOauthFallbackUrl(null);
    setGoogleLoading(true);
    const res = await signInWithGoogle();
    if (!res.ok) {
      setGoogleLoading(false);
      if (res.oauthUrl) {
        setOauthFallbackUrl(res.oauthUrl);
        return;
      }
      setError(res.error ?? 'Could not start Google sign-in.');
    }
  };

  if (returningFromOAuth || (!isBusy && (currentUser || pendingAdminSecurity))) {
    return (
      <AuthShell
        title="Signing you in"
        subtitle="Taking you back to Cloud Store..."
      >
        <div className="flex items-center justify-center py-6">
          <Loader2
            className="h-6 w-6 animate-spin text-[#090909] dark:text-white"
            aria-label="Completing sign-in"
          />
        </div>
      </AuthShell>
    );
  }

  return (
    <AuthShell
      title="Welcome to Cloud Store"
      subtitle="Continue with Google or enter your email to sign in."
    >
      <div className="space-y-4">
        {oauthFallbackUrl ? (
          <div className="space-y-2">
            <a
              href={oauthFallbackUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-[54px] w-full items-center justify-center gap-3 rounded-full border border-[#090909] bg-white px-7 text-[15px] font-semibold tracking-[-0.01em] text-[#090909] transition-all duration-150 hover:bg-[#F5F5F5] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:border-white dark:bg-[#141414] dark:text-white dark:hover:bg-[#1E1E1E] dark:focus-visible:outline-white"
            >
              <GoogleMark />
              <span>Open Google Sign-In</span>
              <ExternalLink className="h-4 w-4 shrink-0 opacity-70" aria-hidden="true" />
            </a>
            <p className="px-2 text-center text-[12px] text-[#737373] dark:text-[#8A8A8A]">
              Google requires a separate browser tab outside this preview frame.
            </p>
          </div>
        ) : (
          <button
            type="button"
            onClick={handleGoogleContinue}
            disabled={isBusy}
            className="inline-flex h-[54px] w-full items-center justify-center gap-3 rounded-full border border-[#D4D4D4] bg-white px-7 text-[15px] font-semibold tracking-[-0.01em] text-[#090909] transition-all duration-150 hover:bg-[#F5F5F5] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] disabled:opacity-60 dark:border-[#2C2C2C] dark:bg-[#141414] dark:text-white dark:hover:bg-[#1E1E1E] dark:focus-visible:outline-white"
          >
            {googleLoading ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Connecting to Google...</span>
              </>
            ) : (
              <>
                <GoogleMark />
                <span>Continue with Google</span>
              </>
            )}
          </button>
        )}

        <div className="flex items-center gap-3 py-1" aria-hidden="true">
          <span className="h-px flex-1 bg-[#E5E5E5] dark:bg-[#242424]" />
          <span className="text-[12px] font-medium uppercase tracking-[0.08em] text-[#737373] dark:text-[#8A8A8A]">
            or
          </span>
          <span className="h-px flex-1 bg-[#E5E5E5] dark:bg-[#242424]" />
        </div>

        <form onSubmit={handleContinue} className="space-y-4">
          <div>
            <label htmlFor="auth-entry-email" className="sr-only">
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
                value={email}
                disabled={isBusy}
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
            disabled={isBusy}
            className="inline-flex h-[54px] w-full items-center justify-center gap-2 rounded-full bg-[#090909] px-7 text-[15px] font-semibold tracking-[-0.01em] text-white transition-all duration-150 hover:bg-[#222222] active:scale-[0.99] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5] dark:focus-visible:outline-white"
          >
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Sending code...</span>
              </>
            ) : (
              <span>Continue with Email</span>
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
      </div>
    </AuthShell>
  );
};

export default AuthEntryPage;
