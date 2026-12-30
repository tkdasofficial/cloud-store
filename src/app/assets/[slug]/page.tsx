import { generateProductRouteMetadata, renderProductStoreRoute } from '../../../lib/routePageHelpers';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return generateProductRouteMetadata('assets', slug);
}

export default async function AssetDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return renderProductStoreRoute('assets', slug);
}
