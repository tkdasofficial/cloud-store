import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return generateStaticRouteMetadata('/search', { forceNoindex: true }); }
export default async function SearchRoutePage() { return renderStaticStoreRoute('/search', { forceNoindex: true, includeSchema: false }); }
