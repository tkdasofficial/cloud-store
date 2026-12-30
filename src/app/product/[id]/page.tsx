import { notFound, permanentRedirect } from 'next/navigation';
import { fetchPublicStoreSnapshot, findProductInSnapshot } from '../../../lib/seoServer';
import { getProductPath } from '../../../utils/productUrl';

export const revalidate = 300;

export default async function LegacyProductRedirectPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const snapshot = await fetchPublicStoreSnapshot();
  const product = findProductInSnapshot(snapshot.products, id);
  if (!product) {
    notFound();
  }
  permanentRedirect(getProductPath(product));
}
