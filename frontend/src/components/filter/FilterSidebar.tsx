import React from 'react';
import { Link } from 'react-router-dom';
import type { FilterState } from '../../types/product';
import type { BrandNode } from '../../utils/categoryTree';

/** The store's categories and which one is open. */
export interface CategoryNavProps {
  categoryTree: BrandNode[];
  activeBrandSlug: string;
  activeCategorySlug: string;
  /** Address of a brand or category listing; an empty slug is the full catalogue. */
  listingLink: (slug: string) => string;
  showCounts: boolean;
}

interface FilterSidebarProps extends CategoryNavProps {
  filters: FilterState;
  onFilterChange: (updated: Partial<FilterState>) => void;
  onClearFilters: () => void;
}

const categoryLinkClass = (isActive: boolean) =>
  `flex items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-xs transition-colors ${
    isActive ? 'bg-amber-50 font-bold text-[#B45309]' : 'font-medium text-slate-700 hover:bg-slate-50 hover:text-slate-900'
  }`;

export const FilterSidebar: React.FC<FilterSidebarProps> = ({
  filters,
  onFilterChange,
  onClearFilters,
  categoryTree,
  activeBrandSlug,
  activeCategorySlug,
  listingLink,
  showCounts
}) => {
  const categoryLink = (name: string, slug: string, count: number | undefined, isActive: boolean) => (
    <Link to={listingLink(slug)} aria-current={isActive ? 'page' : undefined} className={categoryLinkClass(isActive)}>
      <span>{name}</span>
      {showCounts && count !== undefined && <span className="font-semibold text-slate-500">{count}</span>}
    </Link>
  );

  return (
    <aside className="w-full bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-6">
      {/* Header & Clear Filters Button */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-4">
        <h3 className="text-base font-extrabold text-slate-900 uppercase tracking-wider flex items-center gap-2">
          <svg className="w-4 h-4 text-[#F5A623]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
          </svg>
          Filter Products
        </h3>
        <button
          type="button"
          onClick={onClearFilters}
          className="text-xs font-bold text-[#F5A623] hover:underline cursor-pointer"
        >
          Clear Filters
        </button>
      </div>

      {/* Brands, with the categories of the open brand */}
      <nav aria-label="Product categories" className="space-y-3">
        <h4 className="text-xs font-extrabold uppercase text-slate-400 tracking-wider">Category</h4>
        <ul className="space-y-0.5">
          <li>{categoryLink('All Categories', '', undefined, !activeBrandSlug && !activeCategorySlug)}</li>
          {categoryTree.map((brand) => (
            <li key={brand.slug}>
              {categoryLink(brand.name, brand.slug, brand.count, brand.slug === activeBrandSlug && !activeCategorySlug)}
              {brand.slug === activeBrandSlug && brand.categories.length > 0 && (
                <ul className="my-1 ml-3 space-y-0.5 border-l border-slate-200 pl-2">
                  {brand.categories.map((category) => (
                    <li key={category.slug}>
                      {categoryLink(category.name, category.slug, category.count, category.slug === activeCategorySlug)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ul>
      </nav>

      {/* Price Range Filter */}
      <div className="space-y-3 pt-4 border-t border-slate-200">
        <div className="flex items-center justify-between text-xs font-extrabold text-slate-400 uppercase tracking-wider">
          <span>Price Range</span>
          <span className="text-[#D97706]">Up to ₹{filters.maxPrice.toLocaleString()}</span>
        </div>
        <input
          type="range"
          min="0"
          max="20000"
          step="500"
          value={filters.maxPrice}
          onChange={(e) => onFilterChange({ maxPrice: Number(e.target.value) })}
          className="w-full accent-[#F5A623] cursor-pointer"
        />
        <div className="flex justify-between text-[11px] text-slate-500 font-semibold">
          <span>₹0</span>
          <span>₹20,000</span>
        </div>
      </div>

      {/* Customer Rating Filter */}
      <div className="space-y-3 pt-4 border-t border-slate-200">
        <h4 className="text-xs font-extrabold uppercase text-slate-400 tracking-wider">Customer Rating</h4>
        <div className="space-y-2">
          <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium cursor-pointer hover:text-slate-900">
            <input
              type="checkbox"
              checked={filters.minRating === 4}
              onChange={() => onFilterChange({ minRating: filters.minRating === 4 ? 0 : 4 })}
              className="accent-[#F5A623] rounded w-4 h-4"
            />
            <span className="flex items-center gap-1">
              <span className="text-amber-500 font-bold">4★ & above</span>
            </span>
          </label>
          <label className="flex items-center gap-2.5 text-xs text-slate-700 font-medium cursor-pointer hover:text-slate-900">
            <input
              type="checkbox"
              checked={filters.minRating === 3}
              onChange={() => onFilterChange({ minRating: filters.minRating === 3 ? 0 : 3 })}
              className="accent-[#F5A623] rounded w-4 h-4"
            />
            <span className="flex items-center gap-1">
              <span className="text-amber-500 font-bold">3★ & above</span>
            </span>
          </label>
        </div>
      </div>
    </aside>
  );
};

export default FilterSidebar;
