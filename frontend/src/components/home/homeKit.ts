import type { Product } from '../../types/product';
import type { BannerPick } from '../../services/bannerProductsApi';
import { lowestPriceOf } from '../../hooks/useQuickBuy';

export const BANNER_SIZE = 6;

/**
 * Products the home page banner may show, by the job a visitor needs done. The banner picks the
 * best sellers among these. Third-party software and publishers' books stay out until the store
 * confirms it may resell them.
 */
export const BANNER_JOBS = [
  { slug: 'rate-analysis-excel-sheet-material-quantity-calculator', job: 'Work out rates and materials' },
  { slug: 'rcc-rate-analysis-excel-sheet-beam-slab-quantity-calculator', job: 'RCC rates for beam and slab' },
  { slug: 'two-way-slab-steel-quantity-calculation-excel-sheet-bbs', job: 'Bar schedule for a slab' },
  { slug: 'one-way-slab-steel-quantity-calculation-excel-sheet-bbs', job: 'Steel for a one-way slab' },
  { slug: 'steel-quantity-calculation-of-column-excel-sheet', job: 'Count column steel' },
  { slug: 'footing-steel-quantity-calculation-excel-sheet', job: 'Count footing steel' },
  { slug: '500-contracts-and-agreement-templates', job: 'Write a contract' },
  { slug: 'autocad-batch-pdf-publishing-lisp', job: 'Print many drawings to PDF' },
  { slug: 'autocad-house-floor-plan-collection', job: 'Plan a house' },
  { slug: 'bar-bending-schedule-bbs', job: 'Learn bar bending schedules' },
] as const;

/** On sale, in stock and priced, so the banner's Buy now button works. */
export const canShowInBanner = (product: Product) =>
  product.status !== 'inactive' && product.status !== 'draft' && !product.isOutOfStock && lowestPriceOf(product) > 0;

/** Pairs each entry with its product, dropping any the shop no longer sells. */
export const withProducts = <T extends { slug: string }>(entries: readonly T[], products: Product[]) =>
  entries.flatMap((entry) => {
    const product = products.find(
      (item) =>
        item.slug === entry.slug && item.status !== 'inactive' && item.status !== 'draft' && !item.isOutOfStock,
    );
    return product ? [{ ...entry, product }] : [];
  });

export interface BannerEntry {
  slug: string;
  job: string;
  product: Product;
  price: number;
}

/** The best sellers among BANNER_JOBS: highest paid sales value first, then the higher priced product. */
export const bestSellerEntries = (products: Product[], topSlugs: string[]): BannerEntry[] => {
  const rankOf = (slug: string) => {
    const index = topSlugs.indexOf(slug);
    return index === -1 ? topSlugs.length : index;
  };
  return withProducts(BANNER_JOBS, products)
    .filter((entry) => canShowInBanner(entry.product))
    .map((entry) => ({ ...entry, price: lowestPriceOf(entry.product) }))
    .sort((a, b) => rankOf(a.slug) - rankOf(b.slug) || b.price - a.price)
    .slice(0, BANNER_SIZE);
};

/** The products an admin chose, in their order. Ones that can't be bought right now are skipped. */
export const pickedEntries = (products: Product[], picks: BannerPick[]): BannerEntry[] =>
  picks.flatMap(({ productId, label }) => {
    const product = products.find((item) => item.id === productId);
    return product && canShowInBanner(product)
      ? [{ slug: product.slug, job: label || product.name, product, price: lowestPriceOf(product) }]
      : [];
  });

export const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
