import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;
export async function generateMetadata() { return generateStaticRouteMetadata('/faq'); }
export default async function FaqRoutePage() { return renderStaticStoreRoute('/faq'); }
