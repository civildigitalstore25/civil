import { model, type Document } from '../db/odm.js';

/** The "Join our WhatsApp community" popup. The store keeps a single row. */
export interface ICommunityPopup extends Document {
  inviteUrl: string;
  /** Coupon shown after a visitor taps Join now. Empty shows no discount. */
  couponCode: string;
  isActive: boolean;
}

export const CommunityPopup = model<ICommunityPopup>({
  name: 'CommunityPopup',
  table: 'community_popup',
  timestamps: true,
  fields: {
    inviteUrl: { type: 'string', default: '', trim: true },
    couponCode: { type: 'string', default: '', uppercase: true, trim: true },
    isActive: { type: 'boolean', default: false },
  },
});

export default CommunityPopup;
