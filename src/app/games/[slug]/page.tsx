import { generateProductRouteMetadata, renderProductStoreRoute } from '../../../lib/routePageHelpers';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return generateProductRouteMetadata('games', slug);
}

export default async function GameDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return renderProductStoreRoute('games', slug);
}
