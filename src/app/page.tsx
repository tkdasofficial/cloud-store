import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../lib/routePageHelpers';

export const revalidate = 300;

export async function generateMetadata() {
  return generateStaticRouteMetadata('/');
}

export default async function HomePage() {
  return renderStaticStoreRoute('/');
}
