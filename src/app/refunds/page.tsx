import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/refunds'); }
export default async function RefundsRoutePage() { return renderStaticStoreRoute('/refunds'); }
