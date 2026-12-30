import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';
export async function generateMetadata({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  return generateStaticRouteMetadata('/search/results', { forceNoindex: true, searchQuery: sp.q });
}
export default async function SearchResultsRoutePage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const sp = await searchParams;
  return renderStaticStoreRoute('/search/results', { forceNoindex: true, searchQuery: sp.q, includeSchema: false });
}
