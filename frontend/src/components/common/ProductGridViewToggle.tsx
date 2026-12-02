import React from 'react';

export type ProductGridView = '2' | '3' | '4' | 'list';

export const PRODUCT_GRID_VIEW_STORAGE_KEY = 'civil:product-grid-view';
export const DEFAULT_PRODUCT_GRID_VIEW: ProductGridView = '3';

/** Full class strings so Tailwind can detect them. Mobile always stays at 2 columns. */
export const PRODUCT_GRID_CLASSES: Record<ProductGridView, string> = {
  '2': 'grid-cols-2',
  '3': 'grid-cols-2 lg:grid-cols-3',
  '4': 'grid-cols-2 md:grid-cols-4',
  list: 'grid-cols-2 md:grid-cols-1',
};

export const isProductGridView = (value: unknown): value is ProductGridView =>
  value === '2' || value === '3' || value === '4' || value === 'list';

export const readStoredProductGridView = (): ProductGridView => {
  try {
    const stored = window.localStorage.getItem(PRODUCT_GRID_VIEW_STORAGE_KEY);
    return isProductGridView(stored) ? stored : DEFAULT_PRODUCT_GRID_VIEW;
  } catch {
    return DEFAULT_PRODUCT_GRID_VIEW;
  }
};

const OPTIONS: { value: ProductGridView; label: string; cols: number }[] = [
  { value: '2', label: '2 columns', cols: 2 },
  { value: '3', label: '3 columns', cols: 3 },
  { value: '4', label: '4 columns', cols: 4 },
  { value: 'list', label: 'List view', cols: 1 },
];

const ViewGlyph: React.FC<{ cols: number; list?: boolean }> = ({ cols, list }) => {
  if (list) {
    return (
      <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
        <rect x="3" y="5" width="18" height="3" rx="1" />
        <rect x="3" y="10.5" width="18" height="3" rx="1" />
        <rect x="3" y="16" width="18" height="3" rx="1" />
      </svg>
    );
  }
  const gap = 1.5;
  const size = (18 - gap * (cols - 1)) / cols;
  const cells: React.ReactNode[] = [];
  for (let row = 0; row < 2; row += 1) {
    for (let col = 0; col < cols; col += 1) {
      cells.push(
        <rect
          key={`${row}-${col}`}
          x={3 + col * (size + gap)}
          y={5 + row * 8}
          width={size}
          height={6}
          rx="1"
        />,
      );
    }
  }
  return (
    <svg viewBox="0 0 24 24" className="h-5 w-5 fill-current" aria-hidden="true">
      {cells}
    </svg>
  );
};

interface ProductGridViewToggleProps {
  value: ProductGridView;
  onChange: (view: ProductGridView) => void;
}

/** Layout switcher (2 / 3 / 4 columns / list). Hidden on phones, which always use a 2-column grid. */
export const ProductGridViewToggle: React.FC<ProductGridViewToggleProps> = ({ value, onChange }) => (
  <div
    className="hidden items-center gap-0.5 rounded-xl border border-slate-200 bg-slate-50 p-1 md:flex"
    role="group"
    aria-label="Product layout"
  >
    {OPTIONS.map((option) => {
      const active = option.value === value;
      return (
        <button
          key={option.value}
          type="button"
          title={option.label}
          aria-label={option.label}
          aria-pressed={active}
          onClick={() => onChange(option.value)}
          className={`flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg transition-all ${
            active
              ? 'bg-[#F5A623] text-white shadow-sm shadow-amber-500/30'
              : 'text-slate-400 hover:bg-white hover:text-slate-700'
          }`}
        >
          <ViewGlyph cols={option.cols} list={option.value === 'list'} />
        </button>
      );
    })}
  </div>
);

export default ProductGridViewToggle;
