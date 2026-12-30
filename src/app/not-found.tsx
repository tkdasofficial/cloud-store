import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Page Not Found | Cloud Store by HEAVEN',
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-lg items-center justify-center bg-white px-4 py-20 text-center dark:bg-black">
      <div className="w-full rounded-[28px] bg-[#F5F5F5] p-8 dark:bg-[#141414]">
        <h1 className="font-display text-[22px] font-bold tracking-[-0.02em] text-[#090909] dark:text-white">
          Page Not Found
        </h1>
        <p className="mt-2 text-sm text-[#525252] dark:text-[#A3A3A3]">
          This Cloud Store page could not be located.
        </p>
        <Link
          href="/"
          className="mt-5 inline-flex min-h-[44px] items-center justify-center rounded-full bg-[#090909] px-6 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#222222] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
        >
          Go to Home
        </Link>
      </div>
    </main>
  );
}
