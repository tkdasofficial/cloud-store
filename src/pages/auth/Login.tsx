import React, { useEffect, useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { AuthShell } from './AuthShell';

export const LoginPage: React.FC = () => {
  const { pendingAuthEmail, loginWithPassword, navigate } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (pendingAuthEmail && !email) {
      setEmail(pendingAuthEmail);
    }
  }, [pendingAuthEmail, email]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await loginWithPassword(email, password);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Sign in failed.');
      return;
    }
    if (res.requiresAdminSecurity) {
      navigate('/auth/security', { replace: true });
      return;
    }
    navigate(res.nextRoute ?? '/account', { replace: true });
  };

  return (
    <AuthShell
      title="Sign In"
      subtitle="Enter your password to verify your credentials and continue."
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
            placeholder="name@domain.com"
            className="mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:bg-[#141414] dark:text-white"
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
            autoFocus={Boolean(email)}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Enter password"
            className="mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-sm text-[#090909] placeholder-[#888888] focus:outline-none dark:bg-[#141414] dark:text-white"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-xl bg-[#F5F5F5] px-3 py-2 text-xs font-medium text-[#090909] dark:bg-[#191919] dark:text-white"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-medium text-white transition-colors hover:bg-[#252525] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Verifying...' : 'Sign In'}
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

export default LoginPage;
