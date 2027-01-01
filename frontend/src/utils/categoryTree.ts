import type { BrandRecord } from '../services/brandApi';
import type { Product } from '../types/product';
import { slugify } from './slugify';

export interface CategoryNode {
  name: string;
  slug: string;
  count: number;
}

export interface BrandNode extends CategoryNode {
  categories: CategoryNode[];
}

/** Listing for products that have no brand or no category set in admin. */
export const OTHER_GROUP = { name: 'Other', slug: 'other' };

const brandNameOf = (product: Product) => (product.brand || product.software || product.company || '').trim();

export const isUngrouped = (product: Product): boolean =>
  !brandNameOf(product) || !(product.category || '').trim();

/** The admin's brands and categories that have products on sale, in the admin's order, with product counts.
 * Products without a brand or category also get a group of their own at the end. */
export const buildCategoryTree = (products: Product[], brands: BrandRecord[]): BrandNode[] => {
  const onSale = products.filter((product) => product.status !== 'inactive' && product.status !== 'draft');

  const tree = brands
    .map((brand) => {
      const brandName = brand.name.trim().toLowerCase();
      const brandSlug = brand.slug.toLowerCase();
      const brandProducts = onSale.filter((product) => {
        const name = brandNameOf(product);
        return name.toLowerCase() === brandName || slugify(name) === brandSlug;
      });

      const categories = new Map<string, CategoryNode>(
        brand.categories.map((item) => [item.slug.toLowerCase(), { name: item.name, slug: item.slug.toLowerCase(), count: 0 }]),
      );
      for (const product of brandProducts) {
        const name = (product.category || '').trim();
        const slug = (product.categorySlug || slugify(name)).toLowerCase();
        if (!name || !slug) continue;
        // A product can still use a category that was removed from the brand list.
        const node = categories.get(slug) ?? { name, slug, count: 0 };
        node.count += 1;
        categories.set(slug, node);
      }

      return {
        name: brand.name,
        slug: brandSlug,
        count: brandProducts.length,
        categories: [...categories.values()].filter((item) => item.count > 0),
      };
    })
    .filter((brand) => brand.count > 0);

  const otherCount = onSale.filter(isUngrouped).length;
  return otherCount > 0 ? [...tree, { ...OTHER_GROUP, count: otherCount, categories: [] }] : tree;
};
