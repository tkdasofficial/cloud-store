import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { AuthShell } from './AuthShell';

export const SignupPage: React.FC = () => {
  const { pendingAuthEmail, beginSignup, navigate } = useStore();
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState(pendingAuthEmail);
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await beginSignup({ fullName, email, password });
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Could not initiate registration.');
      return;
    }
    navigate(res.autoSignedIn ? '/account' : '/auth/verify', {
      replace: Boolean(res.autoSignedIn),
    });
  };

  return (
    <AuthShell
      title="Create Account"
      subtitle="Verify your email with a one-time code to activate your HEAVEN account."
      backTo="/auth"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="signup-name"
            className="block text-xs font-bold text-[#090909] dark:text-white"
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
            className="mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-sm text-[#090909] placeholder-[#737373] focus:outline-2 focus:outline-[#090909] dark:bg-[#141414] dark:sm:bg-[#262626] dark:text-white dark:placeholder-[#808080] dark:focus:outline-white"
          />
        </div>

        <div>
          <label
            htmlFor="signup-email"
            className="block text-xs font-bold text-[#090909] dark:text-white"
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
            className="mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-sm text-[#090909] placeholder-[#737373] focus:outline-2 focus:outline-[#090909] dark:bg-[#141414] dark:sm:bg-[#262626] dark:text-white dark:placeholder-[#808080] dark:focus:outline-white"
          />
        </div>

        <div>
          <label
            htmlFor="signup-password"
            className="block text-xs font-bold text-[#090909] dark:text-white"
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
            className="mt-1.5 h-12 w-full rounded-2xl bg-[#F5F5F5] px-4 text-sm text-[#090909] placeholder-[#737373] focus:outline-2 focus:outline-[#090909] dark:bg-[#141414] dark:sm:bg-[#262626] dark:text-white dark:placeholder-[#808080] dark:focus:outline-white"
          />
        </div>

        {error && (
          <p
            role="alert"
            className="rounded-2xl bg-[#090909] px-4 py-2.5 text-xs font-semibold text-white dark:bg-white dark:text-[#090909]"
          >
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={busy}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white transition-colors hover:bg-[#262626] disabled:opacity-60 dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          {busy ? 'Sending code...' : 'Send Code'}
        </button>

        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => navigate('/auth/login')}
            className="inline-flex min-h-[40px] items-center rounded-full px-4 text-xs font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:text-white dark:hover:bg-[#262626]"
          >
            Already have an account? Sign in
          </button>
        </div>
      </form>
    </AuthShell>
  );
};

export default SignupPage;
