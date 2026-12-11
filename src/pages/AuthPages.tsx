import React, { useEffect, useState } from 'react';
import { ArrowLeft, KeyRound, Mail, ShieldCheck } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { HEAVEN_LOGO_URL } from '../components/GlobalHeader';
import { validateEmailFormat } from '../utils/auth';

interface AuthHeaderProps {
  title: string;
  subtitle: string;
  backTo?: string;
}

const AuthShell: React.FC<AuthHeaderProps & { children: React.ReactNode }> = ({
  title,
  subtitle,
  backTo,
  children,
}) => {
  const { goBack, navigate } = useStore();
  return (
    <div className="min-h-screen bg-white px-4 py-6 dark:bg-[#090909] sm:px-6">
      <div className="mx-auto max-w-md">
        <div className="flex items-center justify-between">
          <button
            type="button"
            onClick={() => (backTo ? navigate(backTo) : goBack())}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full border border-[#E5E5E5] text-[#090909] hover:bg-[#F5F5F5] dark:border-[#252525] dark:text-white dark:hover:bg-[#252525]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <img
            src={HEAVEN_LOGO_URL}
            alt="Cloud Store"
            className="h-8 w-8 rounded-lg object-cover"
          />
        </div>

        <div className="mt-8">
          <h1 className="text-[26px] font-semibold tracking-[-0.025em] text-[#090909] dark:text-white">
            {title}
          </h1>
          <p className="mt-2 text-[14px] leading-relaxed text-[#888888]">{subtitle}</p>
        </div>

        <div className="mt-7">{children}</div>
      </div>
    </div>
  );
};

export const AuthEntryPage: React.FC = () => {
  const { pendingAuthEmail, startEmailAuth, navigate } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [error, setError] = useState<string | null>(null);

  const handleContinue = (e: React.FormEvent) => {
    e.preventDefault();
    if (!validateEmailFormat(email)) {
      setError('Enter a valid email address.');
      return;
    }
    setError(null);
    const { nextRoute } = startEmailAuth(email);
    navigate(nextRoute);
  };

  return (
    <AuthShell
      title="Continue with Email"
      subtitle="Enter your email address to sign in or create a Cloud Store account."
      backTo="/account"
    >
      <form onSubmit={handleContinue} className="space-y-4">
        <div>
          <label
            htmlFor="auth-entry-email"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            Email Address
          </label>
          <div className="mt-1.5 flex h-12 items-center gap-2.5 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 focus-within:border-[#090909] dark:border-[#252525] dark:bg-[#141414] dark:focus-within:border-white">
            <Mail className="h-4 w-4 text-[#888888]" />
            <input
              id="auth-entry-email"
              type="email"
              required
              autoFocus
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@domain.com"
              className="w-full bg-transparent text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:text-white"
            />
          </div>
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-[#090909] dark:text-white">
            {error}
          </p>
        )}

        <button
          type="submit"
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Continue
        </button>

        <div className="border-t border-[#E5E5E5] pt-5 dark:border-[#252525]">
          <p className="text-xs leading-relaxed text-[#888888]">
            Cloud Store uses email-only authentication. No third-party social trackers.
          </p>
          <p className="mt-2 font-mono-tabular text-[11px] text-[#888888]">
            Demo accounts: member@heaven.cloud (HeavenUser2026) · admin@heaven.cloud (HeavenAdmin2026)
          </p>
        </div>
      </form>
    </AuthShell>
  );
};

export const LoginPage: React.FC = () => {
  const { pendingAuthEmail, loginWithPassword, navigate } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await loginWithPassword(email, password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Sign in failed.');
      return;
    }
    navigate('/account', { replace: true });
  };

  return (
    <AuthShell
      title="Sign In"
      subtitle="Enter your password to access your purchases, wishlist, and download history."
      backTo="/auth"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            Email Address
          </label>
          <input
            id="login-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="mt-1.5 h-12 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-sm text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:focus:border-white"
          />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="login-password"
              className="block text-xs font-semibold text-[#090909] dark:text-white"
            >
              Password
            </label>
            <button
              type="button"
              onClick={() => navigate('/auth/forgot-password')}
              className="text-xs font-medium text-[#888888] hover:text-[#090909] dark:hover:text-white"
            >
              Forgot Password?
            </button>
          </div>
          <input
            id="login-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="mt-1.5 h-12 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-sm text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:focus:border-white"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-[#252525] px-3 py-2 text-xs font-medium text-[#090909] dark:text-white">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Signing in...' : 'Sign In'}
        </button>

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => navigate('/auth/signup')}
            className="min-h-[40px] text-xs font-medium text-[#888888] hover:text-[#090909] dark:hover:text-white"
          >
            New to HEAVEN? Create an account
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export const SignupPage: React.FC = () => {
  const { pendingAuthEmail, beginSignup, navigate } = useStore();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(pendingAuthEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await beginSignup({ fullName, email, password });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not initiate registration.');
      return;
    }
    navigate('/auth/verify');
  };

  return (
    <AuthShell
      title="Create Account"
      subtitle="Verify your email with an 8-digit one-time code to activate your HEAVEN account."
      backTo="/auth"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="signup-name"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            Full Name
          </label>
          <input
            id="signup-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="Alex Mercer"
            className="mt-1.5 h-12 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-sm text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:focus:border-white"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            Email Address
          </label>
          <input
            id="signup-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@domain.com"
            className="mt-1.5 h-12 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-sm text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:focus:border-white"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            Password
          </label>
          <input
            id="signup-password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="At least 8 characters with letters & numbers"
            className="mt-1.5 h-12 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-sm text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:focus:border-white"
          />
        </div>

        {error && (
          <p role="alert" className="rounded-xl border border-[#252525] px-3 py-2 text-xs font-medium text-[#090909] dark:text-white">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Sending code...' : 'Send Code'}
        </button>

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => navigate('/auth/login')}
            className="min-h-[40px] text-xs font-medium text-[#888888] hover:text-[#090909] dark:hover:text-white"
          >
            Already have an account? Sign in
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export const ForgotPasswordPage: React.FC = () => {
  const { pendingAuthEmail, requestPasswordReset, navigate } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    const res = await requestPasswordReset(email);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Failed to request reset.');
      return;
    }
    navigate('/auth/verify');
  };

  return (
    <AuthShell
      title="Reset Password"
      subtitle="Enter your registered email to receive an 8-digit verification code."
      backTo="/auth/login"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="reset-email"
            className="block text-xs font-semibold text-[#090909] dark:text-white"
          >
            Registered Email
          </label>
          <input
            id="reset-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@domain.com"
            className="mt-1.5 h-12 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-sm text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:focus:border-white"
          />
        </div>

        {error && (
          <p role="alert" className="text-xs font-medium text-[#090909] dark:text-white">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Generating code...' : 'Send Recovery Code'}
        </button>
      </form>
    </AuthShell>
  );
};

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
      title="8-Digit Verification"
      subtitle={`Enter the 8-digit code sent to ${activeOtpRecord.email}.`}
      backTo={otpPurpose === 'signup' ? '/auth/signup' : '/auth/forgot-password'}
    >
      {/* Frontend-only simulated email delivery preview so user can test real OTP flow */}
      {simulatedInboxOtp && (
        <div className="mb-5 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] p-4 dark:border-[#252525] dark:bg-[#141414]">
          <div className="flex items-center gap-2 text-xs font-semibold text-[#090909] dark:text-white">
            <ShieldCheck className="h-4 w-4" />
            <span>Frontend Preview Inbox</span>
          </div>
          <p className="mt-1 text-xs text-[#888888]">
            One-time code for verification (expires in 5 minutes):
          </p>
          <p
            data-testid="simulated-otp-code"
            className="font-mono-tabular mt-2 text-lg font-bold tracking-[0.22em] text-[#090909] dark:text-white"
          >
            {simulatedInboxOtp}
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
              8-Digit OTP Code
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
            className="font-mono-tabular mt-1.5 h-12 w-full rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 text-center text-lg font-semibold tracking-[0.24em] text-[#090909] focus:border-[#090909] focus:outline-none dark:border-[#252525] dark:bg-[#141414] dark:text-white dark:focus:border-white"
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
            <div className="mt-1.5 flex h-12 items-center gap-2 rounded-2xl border border-[#E5E5E5] bg-[#FAFAFA] px-4 dark:border-[#252525] dark:bg-[#141414]">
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
          <p role="alert" className="rounded-xl border border-[#252525] px-3 py-2 text-xs font-medium text-[#090909] dark:text-white">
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
              : 'Resend 8-digit code'}
          </button>
        </div>
      </form>
    </AuthShell>
  );
};
