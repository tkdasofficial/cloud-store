import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const pathname = slug && slug.length > 0 ? `/auth/${slug.join('/')}` : '/auth';
  return generateStaticRouteMetadata(pathname, { forceNoindex: true });
}

export default async function AuthCatchAllPage({ params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params;
  const pathname = slug && slug.length > 0 ? `/auth/${slug.join('/')}` : '/auth';
  return renderStaticStoreRoute(pathname, { forceNoindex: true, includeSchema: false });
}
