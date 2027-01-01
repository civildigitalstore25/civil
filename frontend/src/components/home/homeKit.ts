import type { Product } from '../../types/product';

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

/** The estimating sheets offered together, in the order a building goes up. */
export const KIT_SHEETS = [
  { slug: 'footing-steel-quantity-calculation-excel-sheet', label: 'Footing steel' },
  { slug: 'steel-quantity-calculation-of-column-excel-sheet', label: 'Column steel' },
  { slug: 'one-way-slab-steel-quantity-calculation-excel-sheet-bbs', label: 'One-way slab steel' },
  { slug: 'two-way-slab-steel-quantity-calculation-excel-sheet-bbs', label: 'Two-way slab steel' },
  { slug: 'rcc-rate-analysis-excel-sheet-beam-slab-quantity-calculator', label: 'RCC rates, beam and slab' },
  { slug: 'rate-analysis-excel-sheet-material-quantity-calculator', label: 'Rates and material quantities' },
] as const;

/** Pairs each entry with its product, dropping any the shop no longer sells. */
export const withProducts = <T extends { slug: string }>(entries: readonly T[], products: Product[]) =>
  entries.flatMap((entry) => {
    const product = products.find(
      (item) =>
        item.slug === entry.slug && item.status !== 'inactive' && item.status !== 'draft' && !item.isOutOfStock,
    );
    return product ? [{ ...entry, product }] : [];
  });

export const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

const CUBIC_FEET_PER_CUBIC_METRE = 35.315;
const CEMENT_BAG_CUBIC_METRES = 0.0347;
const DRY_VOLUME_FACTOR = 1.54;
/** M20 nominal mix, cement : sand : aggregate. */
const MIX = { cement: 1, sand: 1.5, aggregate: 3 };

export const slabConcrete = (lengthM: number, widthM: number, thicknessMm: number) => {
  const volume = (lengthM * widthM * thicknessMm) / 1000;
  const part = (volume * DRY_VOLUME_FACTOR) / (MIX.cement + MIX.sand + MIX.aggregate);
  return {
    volume,
    cementBags: Math.ceil((part * MIX.cement) / CEMENT_BAG_CUBIC_METRES),
    sandCft: Math.round(part * MIX.sand * CUBIC_FEET_PER_CUBIC_METRE),
    aggregateCft: Math.round(part * MIX.aggregate * CUBIC_FEET_PER_CUBIC_METRE),
  };
};
