import { generateStaticRouteMetadata, renderStaticStoreRoute } from '../../lib/routePageHelpers';

export const revalidate = 300;

export async function generateMetadata({ searchParams }: { searchParams: Promise<{ page?: string }> }) {
  const sp = await searchParams;
  const raw = Number(sp.page ?? '1');
  return generateStaticRouteMetadata('/assets', { pageNumber: Number.isInteger(raw) && raw > 1 ? raw : undefined });
}

export default async function AssetsRoutePage() {
  return renderStaticStoreRoute('/assets');
}
