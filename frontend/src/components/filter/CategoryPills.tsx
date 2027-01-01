import React, { useEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import type { CategoryNode } from '../../utils/categoryTree';

interface CategoryPillsProps {
  label: string;
  allLabel: string;
  allTo: string;
  items: CategoryNode[];
  /** Slug of the chosen item; empty when "all" is chosen. */
  activeSlug: string;
  linkFor: (slug: string) => string;
  showCounts: boolean;
  small?: boolean;
}

/** One row of category links. Scrolls sideways on phones, wraps on larger screens. */
export const CategoryPills: React.FC<CategoryPillsProps> = ({
  label,
  allLabel,
  allTo,
  items,
  activeSlug,
  linkFor,
  showCounts,
  small = false,
}) => {
  const rowRef = useRef<HTMLElement>(null);

  // Keep the chosen pill in view on phones, without moving the page itself.
  useEffect(() => {
    const row = rowRef.current;
    const active = row?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!row || !active) return;
    const offset = active.getBoundingClientRect().left - row.getBoundingClientRect().left;
    row.scrollLeft += offset - (row.clientWidth - active.offsetWidth) / 2;
  }, [activeSlug, items]);

  const pillClass = (isActive: boolean) => {
    const size = small ? 'px-3 py-1.5 rounded-lg border' : 'px-4 py-2 rounded-xl border';
    if (!isActive) return `${size} border-transparent bg-slate-100 text-slate-700 hover:bg-slate-200`;
    return small
      ? `${size} border-[#F5A623] bg-amber-50 text-[#B45309]`
      : `${size} border-[#F5A623] bg-[#F5A623] text-white shadow-md shadow-amber-500/20`;
  };

  const pill = (name: string, to: string, isActive: boolean, count?: number) => (
    <Link
      key={to}
      to={to}
      aria-current={isActive ? 'page' : undefined}
      className={`shrink-0 whitespace-nowrap text-xs font-bold transition-colors ${pillClass(isActive)}`}
    >
      {name}
      {showCounts && count !== undefined && <span className="ml-1.5 font-semibold opacity-75">{count}</span>}
    </Link>
  );

  return (
    <nav
      ref={rowRef}
      aria-label={label}
      className="no-scrollbar flex items-center gap-2 overflow-x-auto px-4 py-3 lg:flex-wrap"
    >
      {pill(allLabel, allTo, !activeSlug)}
      {items.map((item) => pill(item.name, linkFor(item.slug), item.slug === activeSlug, item.count))}
    </nav>
  );
};

export default CategoryPills;
