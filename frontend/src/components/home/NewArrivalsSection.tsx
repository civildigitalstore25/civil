import React, { useMemo } from 'react';
import ProductCard from '../common/ProductCard';
import HomeSectionHeading from './HomeSectionHeading';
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
    <section className="w-full bg-white text-slate-900 py-8 sm:py-12 md:py-16">
      <div className="w-[92%] max-w-[1320px] mx-auto space-y-5 sm:space-y-8">
        
        <HomeSectionHeading
          title="Just added"
          description="The latest sheets, books and software added to the store."
          link={{ to: '/products?filter=new-arrivals', label: 'See all new' }}
        />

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
