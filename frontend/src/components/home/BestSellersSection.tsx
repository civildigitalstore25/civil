import React from 'react';
import ProductCard from '../common/ProductCard';
import HomeSectionHeading from './HomeSectionHeading';
import { useProducts } from '../../context/ProductContext';
import { getBestSellerProducts } from '../../utils/productSelectors';

export const BestSellersSection: React.FC = () => {
  const { products } = useProducts();
  const bestSellers = getBestSellerProducts(products);

  if (bestSellers.length === 0) return null;

  return (
    <section className="w-full bg-[#EDF1F7] text-slate-900 py-8 sm:py-12 md:py-16">
      <div className="w-[92%] max-w-[1320px] mx-auto space-y-5 sm:space-y-8">
        
        <HomeSectionHeading
          title="Best sellers"
          link={{ to: '/products?filter=best-seller', label: 'See all best sellers' }}
        />

        {/* Product Cards Grid - Fully Responsive */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
          {bestSellers.slice(0, 4).map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>

      </div>
    </section>
  );
};

export default BestSellersSection;
