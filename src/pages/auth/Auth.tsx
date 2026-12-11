import React, { useState } from 'react';
import { Mail } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { validateEmailFormat } from '../../utils/auth';
import { AuthShell } from './AuthShell';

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
          <div className="mt-1.5 flex h-12 items-center gap-2.5 rounded-2xl bg-[#F5F5F5] px-4 dark:bg-[#141414]">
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

        <div className="pt-2 text-center">
          <button
            type="button"
            onClick={() => navigate('/auth/signup')}
            className="min-h-[40px] text-xs font-medium text-[#888888] hover:text-[#090909] dark:hover:text-white"
          >
            New to HEAVEN? Create an account
          </button>
        </div>

        <div className="pt-1">
          <p className="text-xs leading-relaxed text-[#888888]">
            Cloud Store uses email-only authentication. No third-party social trackers.
          </p>
        </div>
      </form>
    </AuthShell>
  );
};

export default AuthEntryPage;
