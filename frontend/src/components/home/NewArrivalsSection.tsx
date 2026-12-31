import React, { useMemo } from 'react';
import { Link } from 'react-router-dom';
import ProductCard from '../common/ProductCard';
import ProductStrip from '../common/ProductStrip';
import { useProducts } from '../../context/ProductContext';
import { getNewArrivalProducts } from '../../utils/productSelectors';

/** With fewer products than this, a plain grid shows them all, so nothing needs to scroll. */
const MIN_ITEMS_TO_SCROLL = 5;

export const NewArrivalsSection: React.FC = () => {
  const { products } = useProducts();
  const newArrivals = useMemo(() => getNewArrivalProducts(products).slice(0, 12), [products]);

  if (newArrivals.length === 0) return null;

  return (
    <section className="w-full bg-white text-slate-900 py-8 sm:py-12 md:py-20 border-b border-slate-200">
      <div className="w-[94%] sm:w-[90%] max-w-[1540px] mx-auto space-y-5 sm:space-y-8">
        
        {/* Section Header */}
        <div className="flex items-end justify-between gap-3 border-b border-slate-200 pb-3 sm:pb-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-blue-600 text-[10px] sm:text-xs font-extrabold uppercase tracking-wider mb-1">
              <span>✨</span>
              <span>LATEST CATALOGUE RELEASES</span>
            </div>
            <h2 className="text-xl sm:text-3xl md:text-4xl font-extrabold text-slate-900 tracking-tight">
              New Products
            </h2>
            <p className="text-[11px] sm:text-sm text-slate-500 font-medium mt-1 line-clamp-2">
              Explore our latest civil digital packages and CAD/BIM additions
            </p>
          </div>

          <Link
            to="/products?filter=new-arrivals"
            className="group bg-slate-100 hover:bg-blue-600 hover:text-white text-slate-800 text-xs sm:text-sm font-bold px-3 sm:px-4 py-2 sm:py-2.5 rounded-xl border border-slate-200 hover:border-blue-500 transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
          >
            <span>View All</span>
            <span className="group-hover:translate-x-1 transition-transform">→</span>
          </Link>
        </div>

        {newArrivals.length >= MIN_ITEMS_TO_SCROLL ? (
          <ProductStrip products={newArrivals} />
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            {newArrivals.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

      </div>
    </section>
  );
};

export default NewArrivalsSection;
