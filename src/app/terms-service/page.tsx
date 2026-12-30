import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/terms-service'); }
export default async function TermsServiceRoutePage() { return renderStaticStoreRoute('/terms-service'); }
