import { model, type Document } from '../db/odm.js';

/** One row: the admin's choices for the checkout add-on, the next-order coupon and refer a friend. */
export interface ISalesOfferSettings extends Document {
  addOnActive: boolean;
  /** The product offered at checkout. Empty picks one of the store's Excel sheets. */
  addOnProductId: string;
  nextOrderActive: boolean;
  nextOrderPercent: number;
  nextOrderDays: number;
  referralActive: boolean;
  /** Discount on the friend's first order. */
  friendPercent: number;
  /** Discount for the customer whose friend bought. */
  rewardPercent: number;
}

export const SalesOfferSettings = model<ISalesOfferSettings>({
  name: 'SalesOfferSettings',
  table: 'sales_offer_settings',
  timestamps: true,
  fields: {
    addOnActive: { type: 'boolean', default: true },
    addOnProductId: { type: 'string', default: '' },
    nextOrderActive: { type: 'boolean', default: true },
    nextOrderPercent: { type: 'number', default: 10, min: 1, max: 90 },
    nextOrderDays: { type: 'number', default: 30, min: 1, max: 365 },
    referralActive: { type: 'boolean', default: true },
    friendPercent: { type: 'number', default: 10, min: 1, max: 90 },
    rewardPercent: { type: 'number', default: 10, min: 1, max: 90 },
  },
});

export default SalesOfferSettings;
