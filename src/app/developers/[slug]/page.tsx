import { generateCreatorRouteMetadata, renderCreatorStoreRoute } from '../../../lib/routePageHelpers';

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return generateCreatorRouteMetadata('developers', slug);
}

export default async function DeveloperProfilePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  return renderCreatorStoreRoute('developers', slug);
}
