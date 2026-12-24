import React from 'react';
import { ArrowLeft, Bookmark, Download, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { formatPrice } from '../utils/catalog';
import { ProductArtwork } from '../components/ProductArtwork';

const SubPageShell: React.FC<{ title: string; children: React.ReactNode }> = ({
  title,
  children,
}) => {
  const { goBack } = useStore();
  return (
    <div className="min-h-screen bg-white pb-16 dark:bg-[#090909]">
      <header className="sticky top-0 z-30 border-b border-[#E5E5E5] bg-white/95 backdrop-blur-md dark:border-[#242424] dark:bg-[#090909]/95 pt-safe">
        <div className="mx-auto flex h-14 max-w-4xl items-center gap-3 px-4 sm:px-6">
          <button
            type="button"
            onClick={goBack}
            aria-label="Back"
            className="flex h-10 w-10 min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-[#F5F5F5] text-[#090909] transition-colors hover:bg-[#EBEBEB] dark:bg-[#141414] dark:text-white dark:hover:bg-[#262626]"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <h1 className="font-display text-[17px] font-bold tracking-[-0.015em] text-[#090909] dark:text-white">
            {title}
          </h1>
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 pt-6 sm:px-6">{children}</main>
    </div>
  );
};

export const DownloadsPage: React.FC = () => {
  const { downloads, retryDownload, navigate, currentUser } = useStore();

  return (
    <SubPageShell title="My Downloads">
      {!currentUser && (
        <div className="mb-6 flex flex-col justify-between gap-3 rounded-[24px] border border-[#E5E5E5] bg-[#F5F5F5] p-4 dark:border-[#242424] dark:bg-[#141414] sm:flex-row sm:items-center">
          <p className="text-xs font-medium text-[#090909] dark:text-white">
            Showing downloads from this browser session. Sign in to sync history across sessions.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="min-h-[38px] shrink-0 rounded-full bg-[#090909] px-5 py-1.5 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Sign In
          </button>
        </div>
      )}

      {downloads.length === 0 ? (
        <div className="rounded-[28px] bg-[#F5F5F5] p-12 text-center dark:bg-[#141414]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#090909] dark:bg-[#262626] dark:text-white">
            <Download className="h-6 w-6" />
          </span>
          <h2 className="mt-3 font-display text-lg font-bold text-[#090909] dark:text-white">
            No downloads yet
          </h2>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#B3B3B3]">
            Packages you download from Cloud Store will appear here with version details.
          </p>
          <button
            type="button"
            onClick={() => navigate('/apps')}
            className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Discover Products
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E5E5] rounded-[28px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
          {downloads.map((rec) => (
            <div
              key={rec.id}
              className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center sm:px-6"
            >
              <button
                type="button"
                onClick={() => navigate(`/product/${rec.productId}`)}
                className="text-left"
              >
                <p className="font-display text-sm font-bold text-[#090909] hover:underline dark:text-white">
                  {rec.productName}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  <span className="font-mono-tabular rounded-full bg-white px-2.5 py-0.5 text-[11px] font-semibold text-[#525252] dark:bg-[#262626] dark:text-[#B3B3B3]">
                    v{rec.version}
                  </span>
                  <span className="font-mono-tabular text-xs text-[#737373] dark:text-[#808080]">
                    {rec.fileSize} · {new Date(rec.downloadedAt).toLocaleDateString()}
                  </span>
                  <span className="rounded-full bg-[#EBEBEB] px-2.5 py-0.5 text-[10px] font-bold uppercase text-[#090909] dark:bg-[#262626] dark:text-white">
                    {rec.status}
                  </span>
                </div>
              </button>
              <button
                type="button"
                onClick={() => retryDownload(rec)}
                aria-label={`Get ${rec.productName}`}
                className="inline-flex min-h-[38px] min-w-[74px] w-fit items-center justify-center rounded-full bg-[#090909] px-5 py-1.5 text-xs font-bold text-white transition-colors hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
              >
                <span>Get</span>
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
        <div className="rounded-[28px] bg-[#F5F5F5] p-12 text-center dark:bg-[#141414]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#090909] dark:bg-[#262626] dark:text-white">
            <ShoppingBag className="h-6 w-6" />
          </span>
          <h2 className="mt-3 font-display text-lg font-bold text-[#090909] dark:text-white">
            Sign in to view purchases
          </h2>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#B3B3B3]">
            Your receipts and paid product access are tied to your HEAVEN account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Sign In
          </button>
        </div>
      ) : purchases.length === 0 ? (
        <div className="rounded-[28px] bg-[#F5F5F5] p-12 text-center dark:bg-[#141414]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#090909] dark:bg-[#262626] dark:text-white">
            <ShoppingBag className="h-6 w-6" />
          </span>
          <h2 className="mt-3 font-display text-lg font-bold text-[#090909] dark:text-white">
            No purchases recorded
          </h2>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#B3B3B3]">
            Paid product purchases will appear here once a payment provider is configured.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E5E5] rounded-[28px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
          {purchases.map((p) => (
            <div key={p.id} className="flex items-center justify-between p-5">
              <div>
                <p className="font-display text-sm font-bold text-[#090909] dark:text-white">
                  {p.productName}
                </p>
                <p className="font-mono-tabular mt-0.5 text-xs text-[#737373] dark:text-[#B3B3B3]">
                  Receipt {p.receiptCode} · {new Date(p.purchasedAt).toLocaleDateString()}
                </p>
              </div>
              <span className="font-mono-tabular rounded-full bg-[#EBEBEB] px-3 py-1 text-xs font-bold text-[#090909] dark:bg-[#262626] dark:text-white">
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
        <div className="rounded-[28px] bg-[#F5F5F5] p-12 text-center dark:bg-[#141414]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#090909] dark:bg-[#262626] dark:text-white">
            <Bookmark className="h-6 w-6" />
          </span>
          <h2 className="mt-3 font-display text-lg font-bold text-[#090909] dark:text-white">
            Sign in to sync your Wishlist
          </h2>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#B3B3B3]">
            Save apps, games, books, and assets to access later across your account.
          </p>
          <button
            type="button"
            onClick={() => navigate('/auth')}
            className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Sign In
          </button>
        </div>
      ) : savedProducts.length === 0 ? (
        <div className="rounded-[28px] bg-[#F5F5F5] p-12 text-center dark:bg-[#141414]">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-white text-[#090909] dark:bg-[#262626] dark:text-white">
            <Bookmark className="h-6 w-6" />
          </span>
          <h2 className="mt-3 font-display text-lg font-bold text-[#090909] dark:text-white">
            Your wishlist is empty
          </h2>
          <p className="mt-1 text-sm text-[#737373] dark:text-[#B3B3B3]">
            Save products from any details page to keep track of releases.
          </p>
          <button
            type="button"
            onClick={() => navigate('/apps')}
            className="mt-5 min-h-[44px] rounded-full bg-[#090909] px-6 py-2 text-xs font-bold text-white hover:bg-[#262626] dark:bg-white dark:text-[#090909] dark:hover:bg-[#E5E5E5]"
          >
            Browse Store
          </button>
        </div>
      ) : (
        <div className="divide-y divide-[#E5E5E5] rounded-[28px] bg-[#F5F5F5] dark:divide-[#242424] dark:bg-[#141414]">
          {savedProducts.map((item) => (
            <div key={item.id} className="flex items-center justify-between gap-4 p-4 sm:px-6">
              <button
                type="button"
                onClick={() => navigate(`/product/${item.id}`)}
                className="flex min-w-0 flex-1 items-center gap-3.5 text-left"
              >
                <div className="h-12 w-12 shrink-0 overflow-hidden rounded-[14px]">
                  <ProductArtwork product={item} aspect="square" className="h-full w-full" />
                </div>
                <div className="min-w-0">
                  <p className="truncate font-display text-sm font-bold text-[#090909] dark:text-white">
                    {item.name}
                  </p>
                  <p className="text-xs text-[#737373] dark:text-[#B3B3B3]">
                    {item.category}
                    {item.priceCents > 0 ? ` · ${formatPrice(item.priceCents)}` : ''}
                  </p>
                </div>
              </button>
              <button
                type="button"
                onClick={() => toggleWishlist(item.id)}
                className="min-h-[38px] rounded-full border border-[#E5E5E5] bg-white px-4 py-1.5 text-xs font-semibold text-[#090909] hover:bg-[#090909] hover:text-white dark:border-[#2E2E2E] dark:bg-[#262626] dark:text-white dark:hover:bg-white dark:hover:text-[#090909]"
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
