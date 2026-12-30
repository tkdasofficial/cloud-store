import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/licensing'); }
export default async function LicensingRoutePage() { return renderStaticStoreRoute('/licensing'); }
