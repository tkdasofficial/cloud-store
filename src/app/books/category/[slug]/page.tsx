import { generateCategoryRouteMetadata, renderCategoryStoreRoute } from '../../../../lib/routePageHelpers';

export const revalidate = 300;

export async function generateMetadata({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  return generateCategoryRouteMetadata('books', slug, sp.page);
}

export default async function BooksCategoryPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string }>;
}) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  return renderCategoryStoreRoute('books', slug, sp.page);
}
