import React, { useMemo, useState } from 'react';
import { Calendar, Loader2, User } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { AuthShell } from './AuthShell';

function calculateAgeFromIso(dateStr: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dob = new Date(Date.UTC(y, m - 1, d));
  if (dob.getUTCFullYear() !== y || dob.getUTCMonth() !== m - 1 || dob.getUTCDate() !== d) {
    return null;
  }
  const now = new Date();
  if (dob.getTime() > now.getTime()) return -1;
  let age = now.getUTCFullYear() - y;
  const monthDiff = now.getUTCMonth() - (m - 1);
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < d)) {
    age -= 1;
  }
  return age;
}

export const GettingStartedPage: React.FC = () => {
  const { currentUser, storeConfig, completeUserProfile, navigate } = useStore();
  const [fullName, setFullName] = useState(
    currentUser?.profileCompleted ? currentUser.fullName : ''
  );
  const [dateOfBirth, setDateOfBirth] = useState(currentUser?.dateOfBirth ?? '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const maxDate = useMemo(() => new Date().toISOString().slice(0, 10), []);

  // Existing users who already completed onboarding should not stay here
  if (currentUser && currentUser.profileCompleted) {
    return (
      <AuthShell
        title="Profile complete"
        subtitle={`Your ${storeConfig.storeName} account is already set up.`}
        backTo="/apps"
      >
        <button
          type="button"
          onClick={() => navigate('/apps', { replace: true })}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Go to Apps
        </button>
      </AuthShell>
    );
  }

  if (!currentUser) {
    return (
      <AuthShell
        title="Getting started"
        subtitle="Please verify your email address before setting up your profile."
        backTo="/auth"
      >
        <button
          type="button"
          onClick={() => navigate('/auth', { replace: true })}
          className="min-h-[48px] w-full rounded-full bg-[#090909] px-6 py-3 text-[13px] font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Continue with Email
        </button>
      </AuthShell>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = fullName.trim().replace(/\s+/g, ' ');
    if (cleanName.length < 2) {
      setError('Enter your full name.');
      return;
    }

    const age = calculateAgeFromIso(dateOfBirth);
    if (age === null) {
      setError('Select a valid date of birth.');
      return;
    }
    if (age < 0) {
      setError('Date of birth cannot be in the future.');
      return;
    }
    if (age < storeConfig.minimumAgeYears) {
      setError(
        `You must be at least ${storeConfig.minimumAgeYears} years old to use a ${storeConfig.storeName} account, per our Terms of Service.`
      );
      return;
    }

    setError(null);
    setSubmitting(true);
    const res = await completeUserProfile(cleanName, dateOfBirth);
    setSubmitting(false);

    if (!res.ok) {
      setError(res.error ?? 'Could not save your profile details.');
      return;
    }

    navigate(res.nextRoute ?? '/apps', { replace: true });
  };

  return (
    <AuthShell
      title="Complete your profile"
      subtitle="Add your name and date of birth."
      backTo="/auth/verify"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="getting-started-name"
            className="block text-[12px] font-semibold text-[#090909] dark:text-white"
          >
            Full name
          </label>
          <div className="mt-1.5 flex h-12 items-center gap-2.5 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 focus-within:border-[#090909] focus-within:bg-white dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:focus-within:border-white dark:focus-within:bg-[#262626]">
            <User className="h-4 w-4 shrink-0 text-[#525252] dark:text-[#B3B3B3]" />
            <input
              id="getting-started-name"
              type="text"
              autoComplete="name"
              required
              autoFocus
              maxLength={120}
              value={fullName}
              disabled={submitting}
              onChange={(e) => {
                setFullName(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Your full name"
              className="w-full bg-transparent text-[14px] text-[#090909] placeholder-[#737373] focus:outline-none disabled:opacity-60 dark:text-white dark:placeholder-[#808080]"
            />
          </div>
        </div>

        <div>
          <label
            htmlFor="getting-started-dob"
            className="block text-[12px] font-semibold text-[#090909] dark:text-white"
          >
            Date of birth
          </label>
          <div className="mt-1.5 flex h-12 items-center gap-2.5 rounded-2xl border border-[#E5E5E5] bg-[#F5F5F5] px-4 focus-within:border-[#090909] focus-within:bg-white dark:border-[#2E2E2E] dark:bg-[#1E1E1E] dark:focus-within:border-white dark:focus-within:bg-[#262626]">
            <Calendar className="h-4 w-4 shrink-0 text-[#525252] dark:text-[#B3B3B3]" />
            <input
              id="getting-started-dob"
              type="date"
              required
              max={maxDate}
              value={dateOfBirth}
              disabled={submitting}
              onChange={(e) => {
                setDateOfBirth(e.target.value);
                if (error) setError(null);
              }}
              className="w-full bg-transparent text-[14px] text-[#090909] focus:outline-none disabled:opacity-60 dark:text-white"
            />
          </div>
          <p className="mt-1.5 text-[11px] text-[#737373] dark:text-[#808080]">
            Must be {storeConfig.minimumAgeYears}+ years old (
            <button
              type="button"
              onClick={() => navigate('/terms-service')}
              className="underline underline-offset-2 hover:text-[#090909] dark:hover:text-white"
            >
              Terms
            </button>
            ).
          </p>
        </div>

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
              <span>Saving profile...</span>
            </>
          ) : (
            <span>Complete Setup</span>
          )}
        </button>
      </form>
    </AuthShell>
  );
};

export default GettingStartedPage;
