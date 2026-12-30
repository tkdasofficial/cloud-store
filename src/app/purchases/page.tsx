import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return generateStaticRouteMetadata('/purchases', { forceNoindex: true }); }
export default async function PurchasesRoutePage() { return renderStaticStoreRoute('/purchases', { forceNoindex: true, includeSchema: false }); }
