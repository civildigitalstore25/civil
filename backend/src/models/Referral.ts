import { model, type Document } from '../db/odm.js';

/** A customer's refer-a-friend code. Friends use it like a coupon on their first order. */
export interface IReferral extends Document {
  code: string;
  email: string;
  name: string;
}

export const Referral = model<IReferral>({
  name: 'Referral',
  table: 'referrals',
  timestamps: true,
  fields: {
    code: { type: 'string', required: true, unique: true, uppercase: true, maxlength: 32 },
    email: { type: 'string', required: true, unique: true, lowercase: true, trim: true },
    name: { type: 'string', default: '', trim: true },
  },
});

export default Referral;
