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
      } border-t border-[#EAEAEA] text-[12px] text-[#666666] dark:border-[#1E1E1E] dark:text-[#999999]`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <span className="font-semibold text-[#090909] dark:text-white">
            {SITE_SEO_CONFIG.websiteName}
          </span>
          <span aria-hidden="true">·</span>
          <span>Digital Product Marketplace</span>
        </div>

        <nav aria-label="Footer links" className="flex flex-wrap items-center gap-x-5 gap-y-2">
          {links.map((item) => {
            const isActive = pathname === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => handleLinkClick(e, item.path)}
                aria-current={isActive ? 'page' : undefined}
                className={`min-h-[32px] inline-flex items-center transition-colors hover:text-[#090909] dark:hover:text-white ${
                  isActive
                    ? 'font-semibold text-[#090909] underline underline-offset-4 dark:text-white'
                    : ''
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
