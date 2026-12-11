import type { DownloadRecord, Product, PurchaseRecord } from '../types/store';

export type ProductActionState = 'GET' | 'PURCHASE' | 'DOWNLOADING' | 'DOWNLOAD_READY' | 'UPDATE';

export function compareSemver(a: string, b: string): number {
  const partsA = a.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const partsB = b.replace(/^v/i, '').split('.').map((n) => parseInt(n, 10) || 0);
  const maxLen = Math.max(partsA.length, partsB.length);
  for (let i = 0; i < maxLen; i++) {
    const va = partsA[i] ?? 0;
    const vb = partsB[i] ?? 0;
    if (va > vb) return 1;
    if (va < vb) return -1;
  }
  return 0;
}

export function getProductActionState(
  product: Product,
  downloads: DownloadRecord[],
  purchases: PurchaseRecord[],
  isCurrentlyDownloading: boolean
): ProductActionState {
  if (isCurrentlyDownloading) {
    return 'DOWNLOADING';
  }

  const isPurchased = purchases.some((p) => p.productId === product.id);
  if (product.priceCents > 0 && !isPurchased) {
    return 'PURCHASE';
  }

  const productDownloads = downloads
    .filter((d) => d.productId === product.id && d.status === 'ready')
    .sort((a, b) => new Date(b.downloadedAt).getTime() - new Date(a.downloadedAt).getTime());

  if (productDownloads.length > 0) {
    const latestDownload = productDownloads[0];
    if (compareSemver(product.version, latestDownload.version) > 0) {
      return 'UPDATE';
    }
    return 'DOWNLOAD_READY';
  }

  return 'GET';
}

export function formatPrice(priceCents: number): string {
  if (priceCents <= 0) return 'Free';
  return `$${(priceCents / 100).toFixed(2)}`;
}

export function validatePublishReadiness(product: Partial<Product>): {
  ready: boolean;
  errors: string[];
} {
  const errors: string[] = [];
  if (!product.name?.trim()) errors.push('Product name is required.');
  if (!product.developerOrAuthor?.trim()) errors.push('Developer or author name is required.');
  if (!product.shortDescription?.trim()) errors.push('Short description is required.');
  if (!product.about?.trim()) errors.push('Detailed description is required.');
  if (!product.version?.trim()) errors.push('Version number is required.');
  if (!product.downloadSize?.trim()) errors.push('Download file size is required.');
  if (!product.fileName?.trim()) errors.push('A downloadable package or file name is required.');
  if (!product.formats || product.formats.length === 0) errors.push('At least one supported format is required.');
  return {
    ready: errors.length === 0,
    errors,
  };
}

export function chunkIntoTriples<T>(items: T[]): T[][] {
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += 3) {
    chunks.push(items.slice(i, i + 3));
  }
  return chunks;
}

