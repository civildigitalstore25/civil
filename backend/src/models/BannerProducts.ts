import { model, type Document } from '../db/odm.js';

export interface IBannerPick {
  productId: string;
  /** Text on the product's button. Empty shows the product name. */
  label: string;
}

/** Products an admin chose for the yellow home page banner. The store keeps a single row. */
export interface IBannerProducts extends Document {
  /** In the order shown. Empty lets the banner follow the best sellers. */
  picks: IBannerPick[];
}

export const BannerProducts = model<IBannerProducts>({
  name: 'BannerProducts',
  table: 'banner_products',
  timestamps: true,
  fields: {
    picks: {
      type: 'subdocs',
      default: () => [],
      fields: {
        productId: { type: 'string', required: true },
        label: { type: 'string', default: '', trim: true },
      },
    },
  },
});

export default BannerProducts;
