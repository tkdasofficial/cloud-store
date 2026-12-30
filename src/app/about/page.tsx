import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/about'); }
export default async function AboutPage() { return renderStaticStoreRoute('/about'); }
