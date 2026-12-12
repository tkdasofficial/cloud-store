import React from 'react';
import { useStore } from '../context/StoreContext';
import { SITE_SEO_CONFIG } from '../config/siteSeo';

interface StoreFooterProps {
  compact?: boolean;
}

export const StoreFooter: React.FC<StoreFooterProps> = ({ compact = false }) => {
  const { navigate, pathname } = useStore();

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    navigate(path);
  };

  const links = [
    { label: 'Privacy Policy', path: '/privacy-policy' },
    { label: 'Terms of Service', path: '/terms-of-service' },
    { label: 'Contact', path: '/contact' },
  ];

  return (
    <footer
      aria-label="Legal and support navigation"
      className={`${
        compact ? 'mt-10 pt-5' : 'mt-12 pt-6'
      } border-t border-[#E5E5E5] text-[12px] text-[#737373] dark:border-[#242424] dark:text-[#A3A3A3]`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-display font-bold text-[#090909] dark:text-white">
            {SITE_SEO_CONFIG.websiteName}
          </span>
          <span aria-hidden="true">·</span>
          <span>Digital Product Marketplace</span>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap items-center gap-2">
          {links.map((item) => {
            const isActive = pathname === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLinkClick(e, item.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`inline-flex min-h-[32px] items-center rounded-full px-3 transition-colors ${
                  isActive
                    ? 'bg-[#090909] font-semibold text-white dark:bg-white dark:text-[#090909]'
                    : 'hover:bg-[#F5F5F5] hover:text-[#090909] dark:hover:bg-[#1E1E1E] dark:hover:text-white'
                }`}
              >
                {item.label}
              </a>
            );
          })}
        </nav>
      </div>
    </footer>
  );
};
