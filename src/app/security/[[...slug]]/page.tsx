import type { Metadata } from 'next';
import { CloudStoreShell } from '../../../components/CloudStoreShell';

export const dynamic = 'force-dynamic';

// Admin workspace gets ZERO SEO: no canonical, no OG/Twitter, no structured data.
export const metadata: Metadata = {
  title: 'Security Console',
  robots: { index: false, follow: false },
};

export default async function SecurityAdminPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  const pathname = slug && slug.length > 0 ? `/security/${slug.join('/')}` : '/security';
  return <CloudStoreShell initialPathname={pathname} />;
}
