import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const dynamic = 'force-dynamic';
export async function generateMetadata() { return generateStaticRouteMetadata('/wishlist', { forceNoindex: true }); }
export default async function WishlistRoutePage() { return renderStaticStoreRoute('/wishlist', { forceNoindex: true, includeSchema: false }); }
