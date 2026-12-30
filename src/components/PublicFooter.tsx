import React from 'react';
import { useStore } from '../context/StoreContext';
import { shouldShowBottomNav } from '../utils/navigation';

const CATALOG_LINKS = [
  { label: 'Home', href: '/' },
  { label: 'Apps', href: '/apps' },
  { label: 'Games', href: '/games' },
  { label: 'eBooks', href: '/books' },
  { label: 'Digital Assets', href: '/assets' },
] as const;

const COMPANY_LINKS = [
  { label: 'About HEAVEN', href: '/about' },
  { label: 'Contact', href: '/contact' },
  { label: 'Support', href: '/support' },
  { label: 'FAQ', href: '/faq' },
] as const;

const LEGAL_LINKS = [
  { label: 'Privacy Policy', href: '/privacy-policy' },
  { label: 'Terms of Service', href: '/terms-service' },
  { label: 'Refund Policy', href: '/refunds' },
  { label: 'Licensing', href: '/licensing' },
  { label: 'Copyright Takedown', href: '/copyright-takedown' },
] as const;

interface PublicFooterProps {
  className?: string;
}

export const PublicFooter: React.FC<PublicFooterProps> = ({ className = '' }) => {
  const { navigate, storeConfig, pathname, isExpandedSearch, isFullscreenViewer } = useStore();
  const hasBottomNav = shouldShowBottomNav(pathname, isExpandedSearch, isFullscreenViewer);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(href);
  };

  return (
    <footer
      className={`mt-14 border-t border-black/[0.07] bg-white pt-10 text-[#515154] dark:border-white/[0.09] dark:bg-black dark:text-[#98989D] ${
        hasBottomNav ? 'pb-28 sm:pb-28' : 'pb-12'
      } ${className}`}
    >
      <div className="mx-auto max-w-[1200px] px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 sm:grid-cols-4">
          <div className="col-span-2 sm:col-span-1">
            <a
              href="/"
              onClick={(e) => handleLinkClick(e, '/')}
              className="font-display text-[16px] font-bold tracking-[-0.025em] text-[#1D1D1F] dark:text-[#F5F5F7]"
            >
              {storeConfig.storeName}
            </a>
            <p className="mt-2 max-w-[26ch] text-[12.5px] leading-relaxed text-[#6E6E73] dark:text-[#8E8E93]">
              A digital download store by HEAVEN for apps, games, eBooks, and creative assets — not
              a cloud storage service.
            </p>
          </div>

          <nav aria-label="Catalog links">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              Catalog
            </h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              {CATALOG_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Company and support links">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              HEAVEN
            </h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              {COMPANY_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          <nav aria-label="Legal and policy links">
            <h2 className="text-[11.5px] font-semibold uppercase tracking-[0.06em] text-[#1D1D1F] dark:text-[#F5F5F7]">
              Policies
            </h2>
            <ul className="mt-3 space-y-2 text-[13px]">
              {LEGAL_LINKS.map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => handleLinkClick(e, link.href)}
                    className="transition-colors hover:text-[#0071E3] dark:hover:text-[#0A84FF]"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>

        <div className="mt-8 flex flex-col items-start justify-between gap-2 border-t border-black/[0.06] pt-6 text-[12px] text-[#6E6E73] dark:border-white/[0.08] dark:text-[#8E8E93] sm:flex-row sm:items-center">
          <p>&copy; {new Date().getFullYear()} HEAVEN. All rights reserved.</p>
          <p>Android · Windows · macOS</p>
        </div>
      </div>
    </footer>
  );
};
