import React from 'react';
import type { Product } from '../../types/product';
import ProductCard from './ProductCard';
import { useAutoScroll } from '../../hooks/useAutoScroll';

/** Cards per half of the strip, so a short list still fills wide screens. */
const MIN_ITEMS_PER_HALF = 8;

/** Copies exist only for the seamless loop: clickable, but skipped by the keyboard. */
const skipInTabOrder = (node: HTMLElement | null) => {
  node?.querySelectorAll('a, button').forEach((control) => control.setAttribute('tabindex', '-1'));
};

/** One moving row of product cards; the row holds the list in two identical halves. */
export const ProductStrip: React.FC<{ products: Product[] }> = ({ products }) => {
  const stripRef = useAutoScroll<HTMLDivElement>(true);
  const copies = Math.ceil(MIN_ITEMS_PER_HALF / products.length) * 2;

  return (
    <div
      ref={stripRef}
      className="-my-3 overflow-x-auto py-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
    >
      <ul className="flex w-max">
        {Array.from({ length: copies }, (_, copy) =>
          products.map((prod) => (
            <li
              key={`${copy}-${prod.id}`}
              ref={copy > 0 ? skipInTabOrder : undefined}
              aria-hidden={copy > 0 || undefined}
              className="mr-3 w-[160px] shrink-0 sm:mr-4 sm:w-[220px] md:mr-6 lg:w-[270px]"
            >
              <ProductCard product={prod} compact={true} />
            </li>
          )),
        )}
      </ul>
    </div>
  );
};

export default ProductStrip;
