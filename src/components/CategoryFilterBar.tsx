import React, { useEffect, useRef } from 'react';
import { motion } from 'motion/react';

export interface CategoryFilterOption {
  id: string;
  label: string;
}

interface CategoryFilterBarProps {
  options: Array<string | CategoryFilterOption>;
  activeFilter: string;
  onSelect: (filterId: string) => void;
  getHref?: (filterId: string) => string;
  ariaLabel: string;
  wrapOnDesktop?: boolean;
  layoutId?: string;
}

export const CategoryFilterBar: React.FC<CategoryFilterBarProps> = ({
  options,
  activeFilter,
  onSelect,
  getHref,
  ariaLabel,
  wrapOnDesktop = false,
  layoutId = 'category-filter-indicator',
}) => {
  const itemRefs = useRef<Record<string, HTMLElement | null>>({});

  useEffect(() => {
    const activeEl = itemRefs.current[activeFilter];
    if (activeEl && typeof activeEl.scrollIntoView === 'function') {
      activeEl.scrollIntoView({
        inline: 'nearest',
        block: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [activeFilter]);

  if (options.length === 0) return null;

  return (
    <div className="py-1">
      <div
        role={getHref ? undefined : 'tablist'}
        aria-label={ariaLabel}
        className={`flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar ${
          wrapOnDesktop ? 'md:flex-wrap md:overflow-visible' : ''
        }`}
      >
        {options.map((opt) => {
          const id = typeof opt === 'string' ? opt : opt.id;
          const label = typeof opt === 'string' ? opt : opt.label;
          const isSelected = activeFilter === id;
          const className = `relative inline-flex h-[34px] shrink-0 items-center justify-center rounded-full px-4 text-[13.5px] leading-none tracking-[-0.01em] whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0071E3] dark:focus-visible:outline-[#0A84FF] ${
            isSelected
              ? 'font-semibold text-white'
              : 'font-medium text-[#515154] hover:bg-black/[0.05] hover:text-[#1D1D1F] dark:text-[#A1A1A6] dark:hover:bg-white/[0.08] dark:hover:text-[#F5F5F7]'
          }`;

          const content = (
            <>
              {isSelected && (
                <motion.span
                  layoutId={layoutId}
                  transition={{ type: 'spring', stiffness: 500, damping: 38 }}
                  className="absolute inset-0 rounded-full bg-[#0071E3] shadow-sm dark:bg-[#0A84FF]"
                  aria-hidden="true"
                />
              )}
              <span className="relative z-10">{label}</span>
            </>
          );

          if (getHref) {
            const href = getHref(id);
            return (
              <a
                key={id}
                ref={(node) => {
                  itemRefs.current[id] = node;
                }}
                href={href}
                aria-current={isSelected ? 'page' : undefined}
                onClick={(e) => {
                  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
                  e.preventDefault();
                  onSelect(id);
                }}
                className={className}
              >
                {content}
              </a>
            );
          }

          return (
            <button
              key={id}
              ref={(node) => {
                itemRefs.current[id] = node;
              }}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onSelect(id)}
              className={className}
            >
              {content}
            </button>
          );
        })}
      </div>
    </div>
  );
};
