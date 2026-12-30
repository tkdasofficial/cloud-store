import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/contact'); }
export default async function ContactRoutePage() { return renderStaticStoreRoute('/contact'); }
