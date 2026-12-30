import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/privacy-policy'); }
export default async function PrivacyPolicyRoutePage() { return renderStaticStoreRoute('/privacy-policy'); }
