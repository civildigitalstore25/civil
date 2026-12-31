import type { Product } from '../types/product';
import { slugify } from './slugify';

/** Category pages live under /category/ because some category slugs are also product slugs (e.g. microsoft-365). */
export const categoryPath = (slug: string): string => `/category/${encodeURIComponent(slug)}`;

/** The listing a product belongs to: its category, else its brand, else the full catalogue. */
export const getProductListingLink = (
  product: Pick<Product, 'category' | 'categorySlug' | 'brand'>,
): { label: string; to: string } => {
  const category = (product.category || '').trim();
  if (category) return { label: category, to: categoryPath(product.categorySlug || slugify(category)) };
  const brand = (product.brand || '').trim();
  if (brand) return { label: brand, to: categoryPath(slugify(brand)) };
  return { label: 'All Products', to: '/products' };
};
