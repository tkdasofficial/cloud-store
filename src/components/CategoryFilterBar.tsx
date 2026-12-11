import React, { useEffect, useRef } from 'react';

export interface CategoryFilterOption {
  id: string;
  label: string;
}

interface CategoryFilterBarProps {
  options: Array<string | CategoryFilterOption>;
  activeFilter: string;
  onSelect: (filterId: string) => void;
  ariaLabel: string;
  wrapOnDesktop?: boolean;
}

export const CategoryFilterBar: React.FC<CategoryFilterBarProps> = ({
  options,
  activeFilter,
  onSelect,
  ariaLabel,
  wrapOnDesktop = true,
}) => {
  const itemRefs = useRef<Record<string, HTMLButtonElement | null>>({});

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

  return (
    <div className="border-b border-[#E5E5E5] pb-3 pt-1 dark:border-[#252525]">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex flex-nowrap items-center gap-1.5 overflow-x-auto no-scrollbar ${
          wrapOnDesktop ? 'md:flex-wrap md:overflow-visible' : ''
        }`}
      >
        {options.map((opt) => {
          const id = typeof opt === 'string' ? opt : opt.id;
          const label = typeof opt === 'string' ? opt : opt.label;
          const isSelected = activeFilter === id;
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
              className={`inline-flex h-[34px] shrink-0 items-center justify-center rounded-full border px-3 text-[13px] font-medium leading-none tracking-[-0.005em] whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white ${
                isSelected
                  ? 'border-[#090909] bg-[#090909] text-white dark:border-white dark:bg-white dark:text-[#090909]'
                  : 'border-[#E5E5E5] bg-[#F5F5F5] text-[#555555] hover:border-[#CCCCCC] hover:text-[#090909] dark:border-[#252525] dark:bg-[#161616] dark:text-[#888888] dark:hover:border-[#3A3A3A] dark:hover:text-white'
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
};
