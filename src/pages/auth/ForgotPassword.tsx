import React, { useState } from 'react';
import { useStore } from '../../context/StoreContext';
import { AuthShell } from './AuthShell';

export const ForgotPasswordPage: React.FC = () => {
  const { pendingAuthEmail, requestPasswordReset, navigate } = useStore();
  const [email, setEmail] = useState(pendingAuthEmail);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setBusy(true);
    const res = await requestPasswordReset(email);
    setBusy(false);
    if (!res.ok) {
      setError(res.error ?? 'Failed to request reset.');
      return;
    }
    navigate('/auth/reset-password');
  };

  return (
    <AuthShell
      title="Forgot Password"
      subtitle="Enter your registered email to receive a password recovery code and reset link."
      backTo="/auth/login"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="reset-email"
            className="block text-xs font-bold text-[#090909] dark:text-white"
          >
            Registered Email
          </label>
          <input
            id="reset-email"
            type="email"
            required
            autoFocus
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@domain.com"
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
          {busy ? 'Sending recovery email...' : 'Send Recovery Email'}
        </button>
      </form>
    </AuthShell>
  );
};

export default ForgotPasswordPage;
