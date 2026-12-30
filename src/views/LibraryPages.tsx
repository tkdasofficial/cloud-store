import React from 'react';
import { Bookmark, Download, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { GlobalHeader } from '../components/GlobalHeader';
import { formatPrice } from '../utils/catalog';
import { ProductArtwork } from '../components/ProductArtwork';
import { getProductPath } from '../utils/productUrl';

const SubPageShell: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const { goBack } = useStore();
  return (
    <div className="min-h-screen bg-[#F5F5F7] pb-16 text-[#1D1D1F] dark:bg-black dark:text-[#F5F5F7]">
      <GlobalHeader title={title} onBack={goBack} maxWidthClassName="max-w-3xl" />
      <main className="mx-auto max-w-3xl px-4 pt-6 sm:px-6">
        <h1 className="sr-only">{title}</h1>
        {children}
      </main>
    </div>
  );
};

export const DownloadsPage: React.FC = () => {
  const { downloads, getProductById, retryDownload, navigate, currentUser } = useStore();

  return (
    <SubPageShell title="My Downloads">
      {!currentUser && (
        <div className="store-card-shadow mb-6 flex flex-col justify-between gap-3 rounded-[22px] bg-white p-5 dark:bg-[#1C1C1E] sm:flex-row sm:items-center">
          <p className="text-[13.5px] font-medium text-[#515154] dark:text-[#A1A1A6]">
            Showing downloads from this browser session. Sign in to sync history across sessions.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="inline-flex h-[38px] shrink-0 items-center justify-center rounded-full bg-[#0071E3] px-5 text-[13px] font-semibold text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
          >
            Sign In
          </button>
        </div>
      )}

      {downloads.length === 0 ? (
        <div className="store-card-shadow rounded-[24px] bg-white p-12 text-center dark:bg-[#1C1C1E]">
          <span className="store-icon-shadow mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#0A84FF] to-[#0055D4] text-white">
            <Download className="h-6 w-6" strokeWidth={2} />
          </span>
          <h2 className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            No downloads yet
          </h2>
          <p className="mt-1.5 text-[14px] text-[#6E6E73] dark:text-[#98989D]">
            Packages you download from Cloud Store will appear here with version details.
          </p>
          <button
            type="button"
            onClick={() => navigate('/apps')}
            className="mt-6 inline-flex h-[42px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[14px] font-semibold text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
          >
            Discover Products
          </button>
        </div>
      ) : (
        <div className="store-card-shadow divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
          {downloads.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-6"
            >
              <button
                type="button"
                onClick={() => {
                  const matched = getProductById(rec.productId);
                  navigate(matched ? getProductPath(matched) : `/product/${rec.productId}`);
                }}
                className="text-left"
              >
                <p className="font-display text-[15px] font-semibold text-[#1D1D1F] hover:text-[#0071E3] dark:text-[#F5F5F7] dark:hover:text-[#0A84FF]">
                  {rec.productName}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-2">
                  <span className="font-mono-tabular rounded-full bg-[#0071E3]/10 px-2.5 py-0.5 text-[11px] font-semibold text-[#0071E3] dark:bg-[#0A84FF]/20 dark:text-[#7AD7FF]">
                    v{rec.version}
                  </span>
                  <span className="font-mono-tabular text-[12px] text-[#6E6E73] dark:text-[#98989D]">
                    {rec.fileSize} · {new Date(rec.downloadedAt).toLocaleDateString()}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase ${
                      rec.status === 'ready'
                        ? 'bg-[#30D158]/15 text-[#0B8F5F] dark:bg-[#30D158]/20 dark:text-[#6EE7B7]'
                        : rec.status === 'failed'
                        ? 'bg-[#EF4444]/15 text-[#DC2626] dark:bg-[#EF4444]/20 dark:text-[#FCA5A5]'
                        : 'bg-[#F2F2F7] text-[#515154] dark:bg-[#2C2C2E] dark:text-[#D1D1D6]'
                    }`}
                  >
                    {rec.status}
                  </span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => retryDownload(rec)}
                aria-label={`Get ${rec.productName}`}
                className="font-mono-tabular inline-flex h-[30px] min-w-[72px] w-fit items-center justify-center rounded-full bg-[#F2F2F7] px-4 text-[13px] font-bold tracking-[0.02em] text-[#0071E3] transition-all active:scale-[0.94] hover:bg-[#E5E5EA] dark:bg-[#2C2C2E] dark:text-[#0A84FF] dark:hover:bg-[#3A3A3C]"
              >
                <span>GET</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </SubPageShell>
  );
};

export const PurchasesPage: React.FC = () => {
  const { currentUser, purchases, navigate } = useStore();

  return (
    <SubPageShell title="My Purchases">
      {!currentUser ? (
        <div className="store-card-shadow rounded-[24px] bg-white p-12 text-center dark:bg-[#1C1C1E]">
          <span className="store-icon-shadow mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#30D158] to-[#0B8F5F] text-white">
            <ShoppingBag className="h-6 w-6" strokeWidth={2} />
          </span>
          <h2 className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Sign in to view purchases
          </h2>
          <p className="mt-1.5 text-[14px] text-[#6E6E73] dark:text-[#98989D]">
            Your receipts and paid product access are tied to your Cloud Store account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="mt-6 inline-flex h-[42px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[14px] font-semibold text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
          >
            Sign In
          </button>
        </div>
      ) : purchases.length === 0 ? (
        <div className="store-card-shadow rounded-[24px] bg-white p-12 text-center dark:bg-[#1C1C1E]">
          <span className="store-icon-shadow mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#30D158] to-[#0B8F5F] text-white">
            <ShoppingBag className="h-6 w-6" strokeWidth={2} />
          </span>
          <h2 className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            No purchases recorded
          </h2>
          <p className="mt-1.5 text-[14px] text-[#6E6E73] dark:text-[#98989D]">
            Paid product purchases will appear here once a payment provider is configured.
          </p>
        </div>
      ) : (
        <div className="store-card-shadow divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
          {purchases.map((p) => (
            <div key={p.id} className="flex items-center justify-between p-5">
              <div>
                <p className="font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                  {p.productName}
                </p>
                <p className="font-mono-tabular mt-0.5 text-[12.5px] text-[#6E6E73] dark:text-[#98989D]">
                  Receipt {p.receiptCode} · {new Date(p.purchasedAt).toLocaleDateString()}
                </p>
              </div>
              <span className="font-mono-tabular rounded-full bg-[#30D158]/15 px-3 py-1 text-[12.5px] font-bold text-[#0B8F5F] dark:bg-[#30D158]/20 dark:text-[#6EE7B7]">
                {formatPrice(p.priceCents)}
              </span>
            </div>
          ))}
        </div>
      )}
    </SubPageShell>
  );
};

export const WishlistPage: React.FC = () => {
  const { currentUser, wishlistIds, publishedProducts, toggleWishlist, navigate } = useStore();

  const savedProducts = publishedProducts.filter((p) => wishlistIds.includes(p.id));

  return (
    <SubPageShell title="Wishlist">
      {!currentUser ? (
        <div className="store-card-shadow rounded-[24px] bg-white p-12 text-center dark:bg-[#1C1C1E]">
          <span className="store-icon-shadow mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FF6B4A] to-[#E83B5E] text-white">
            <Bookmark className="h-6 w-6" strokeWidth={2} />
          </span>
          <h2 className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Sign in to sync your Wishlist
          </h2>
          <p className="mt-1.5 text-[14px] text-[#6E6E73] dark:text-[#98989D]">
            Save apps, games, books, and assets to access later across your account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="mt-6 inline-flex h-[42px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[14px] font-semibold text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
          >
            Sign In
          </button>
        </div>
      ) : savedProducts.length === 0 ? (
        <div className="store-card-shadow rounded-[24px] bg-white p-12 text-center dark:bg-[#1C1C1E]">
          <span className="store-icon-shadow mx-auto flex h-14 w-14 items-center justify-center rounded-[18px] bg-gradient-to-br from-[#FF6B4A] to-[#E83B5E] text-white">
            <Bookmark className="h-6 w-6" strokeWidth={2} />
          </span>
          <h2 className="mt-4 font-display text-[19px] font-bold tracking-[-0.02em] text-[#1D1D1F] dark:text-[#F5F5F7]">
            Your wishlist is empty
          </h2>
          <p className="mt-1.5 text-[14px] text-[#6E6E73] dark:text-[#98989D]">
            Save products from any details page to keep track of releases.
          </p>
          <button
            type="button"
            onClick={() => navigate('/apps')}
            className="mt-6 inline-flex h-[42px] items-center justify-center rounded-full bg-[#0071E3] px-6 text-[14px] font-semibold text-white shadow-sm hover:bg-[#0077ED] dark:bg-[#0A84FF] dark:hover:bg-[#2D95FF]"
          >
            Browse Store
          </button>
        </div>
      ) : (
        <div className="store-card-shadow divide-y divide-black/[0.06] overflow-hidden rounded-[22px] bg-white dark:divide-white/[0.08] dark:bg-[#1C1C1E]">
          {savedProducts.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 p-4 sm:px-6">
              <button
                type="button"
                onClick={() => navigate(getProductPath(item))}
                className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
              >
                <div className="store-icon-shadow h-12 w-12 shrink-0 overflow-hidden rounded-[12px]">
                  <ProductArtwork product={item} aspect="square" compact className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-[15px] font-semibold text-[#1D1D1F] dark:text-[#F5F5F7]">
                    {item.name}
                  </p>
                  <p className="text-[12.5px] capitalize text-[#6E6E73] dark:text-[#98989D]">
                    {item.category}
                    {item.priceCents > 0 ? ` · ${formatPrice(item.priceCents)}` : ''}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(item.id)}
                className="inline-flex h-[34px] shrink-0 items-center rounded-full bg-[#F2F2F7] px-4 text-[12.5px] font-semibold text-[#DC2626] transition-colors hover:bg-[#FEE2E2] dark:bg-[#2C2C2E] dark:text-[#FF6B6B] dark:hover:bg-[#3A2224]"
              >
                Remove
              </button>
            </div>
          ))}
        </div>
      )}
    </SubPageShell>
  );
};
