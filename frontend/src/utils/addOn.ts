import type { Product } from '../types/product';
import { buildAccessPlans, hasLiveWindow } from './productDisplay';

/** One plain price, so a single tick is enough to choose it. */
export const canBeAddOn = (product: Product): boolean => {
  const plans = buildAccessPlans(product);
  return (
    (!product.status || product.status === 'active') &&
    !product.isOutOfStock &&
    !hasLiveWindow(product) &&
    plans.length === 1 &&
    plans[0].priceINR > 0
  );
};

/** What the store offers when the admin has not chosen a product. */
export const isOwnSheet = (product: Product): boolean => product.categorySlug === 'excel-sheet-files';
