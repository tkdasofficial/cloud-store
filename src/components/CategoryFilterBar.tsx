import React, { useEffect, useRef } from 'react';
import { Check } from 'lucide-react';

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
    <div className="pb-2 pt-1">
      <div
        role="tablist"
        aria-label={ariaLabel}
        className={`flex flex-nowrap items-center gap-2 overflow-x-auto no-scrollbar ${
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
              className={`inline-flex h-[34px] shrink-0 items-center justify-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium leading-none tracking-[-0.005em] whitespace-nowrap transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#090909] dark:focus-visible:outline-white ${
                isSelected
                  ? 'bg-[#090909] text-white font-semibold dark:bg-white dark:text-[#090909]'
                  : 'border border-[#E5E5E5] bg-white text-[#525252] hover:bg-[#F5F5F5] hover:text-[#090909] dark:border-[#242424] dark:bg-[#141414] dark:text-[#B3B3B3] dark:hover:bg-[#1E1E1E] dark:hover:text-white'
              }`}
            >
              {isSelected && <Check className="h-3.5 w-3.5 shrink-0" strokeWidth={2.25} />}
              <span>{label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
};
