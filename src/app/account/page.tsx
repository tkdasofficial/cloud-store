import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return generateStaticRouteMetadata('/account', { forceNoindex: true }); }
export default async function AccountRoutePage() { return renderStaticStoreRoute('/account', { forceNoindex: true, includeSchema: false }); }
