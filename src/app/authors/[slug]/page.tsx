import { generateCreatorRouteMetadata, renderCreatorStoreRoute } from '../../../lib/routePageHelpers';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return generateCreatorRouteMetadata('authors', slug);
}

export default async function AuthorProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return renderCreatorStoreRoute('authors', slug);
}
