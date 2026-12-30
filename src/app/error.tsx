'use client';

import React from 'react';

export default function GlobalError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-white p-6 text-center text-[#090909] dark:bg-[#090909] dark:text-white">
      <h1 className="font-display text-[22px] font-bold tracking-[-0.02em]">
        Something went wrong
      </h1>
      <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3]">
        Reload the application to restore your Cloud Store session.
      </p>
      <div className="mt-5 flex flex-wrap justify-center gap-3">
        <button
          type="button"
          onClick={() => reset()}
          className="min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Try Again
        </button>
        <a
          href="/"
          className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[#E5E5E5] bg-white px-6 py-2 text-xs font-semibold text-[#090909] hover:bg-[#EBEBEB] dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white"
        >
          Go to Home
        </a>
      </div>
    </main>
  );
}
