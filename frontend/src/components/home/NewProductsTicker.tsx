import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../context/ProductContext';
import { getLatestProducts } from '../../utils/productSelectors';

const MAX_ITEMS = 12;
/** Items per half of the track, so a short list still fills wide screens. */
const MIN_ITEMS_PER_HALF = 12;

/** One-line moving list of the most recently added products; each name links to its product page. */
export const NewProductsTicker: React.FC = () => {
  const { products, loading } = useProducts();
  const latest = useMemo(() => getLatestProducts(products, MAX_ITEMS), [products]);

  // Two identical halves, so moving the track by -50% loops seamlessly.
  // Only the first run of the list is exposed to keyboards and screen readers.
  const items = useMemo(() => {
    if (latest.length === 0) return [];
    const copies = Math.ceil(MIN_ITEMS_PER_HALF / latest.length) * 2;
    return Array.from({ length: copies }, (_, copy) => latest.map((product) => ({ product, copy }))).flat();
  }, [latest]);

  if (!loading && latest.length === 0) return null;

  const characters = items.reduce((total, { product }) => total + product.name.length + 10, 0) / 2;

  return (
    <section
      aria-label="New products"
      className="flex h-10 w-full items-stretch overflow-hidden border-b border-amber-200 bg-[#FFF8EE] sm:h-12"
    >
      <span className="z-10 flex shrink-0 items-center gap-2 bg-[#F5A623] px-3 text-[11px] font-extrabold uppercase tracking-wide text-[#0D1B2A] sm:px-5 sm:text-sm">
        New products
      </span>
      <div
        className="new-products-ticker min-w-0 flex-1 overflow-hidden"
        onBlur={(e) => {
          e.currentTarget.scrollLeft = 0;
        }}
      >
        <ul
          className="new-products-ticker__track"
          style={{ ['--ticker-duration' as string]: `${Math.max(20, Math.round(characters * 0.14))}s` }}
        >
          {items.map(({ product, copy }) => (
            <li
              key={`${copy}-${product.id}`}
              aria-hidden={copy > 0 || undefined}
              className={`flex shrink-0 items-center ${copy > 0 ? 'new-products-ticker__copy' : ''}`}
            >
              <Link
                to={`/${product.slug}/`}
                tabIndex={copy > 0 ? -1 : undefined}
                className="flex h-full items-center gap-2 whitespace-nowrap px-4 text-xs font-bold text-slate-900 transition-colors hover:text-[#B45309] hover:underline focus-visible:text-[#B45309] focus-visible:underline sm:px-6 sm:text-sm"
              >
                {product.images[0] && (
                  <img src={product.images[0]} alt="" className="h-6 w-6 shrink-0 rounded object-contain sm:h-8 sm:w-8" />
                )}
                {product.name}
              </Link>
              <span aria-hidden="true" className="h-1.5 w-1.5 rounded-full bg-[#F5A623]" />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default NewProductsTicker;
