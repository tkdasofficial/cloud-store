import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return generateStaticRouteMetadata('/downloads', { forceNoindex: true }); }
export default async function DownloadsRoutePage() { return renderStaticStoreRoute('/downloads', { forceNoindex: true, includeSchema: false }); }
