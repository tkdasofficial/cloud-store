import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/support'); }
export default async function SupportRoutePage() { return renderStaticStoreRoute('/support'); }
