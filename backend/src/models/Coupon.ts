import { model, type Document } from '../db/odm.js';

export type DiscountType = 'percentage' | 'fixed';
export type CouponStatus = 'active' | 'inactive';

export interface ICoupon extends Document {
  code: string;
  name: string;
  description?: string;
  discountType: DiscountType;
  discountValue: number;
  validFrom: Date;
  validTo: Date;
  usageLimit: number;
  usageCount: number;
  applicableProducts: string[];
  applicableCategories?: string[];
  status: CouponStatus;
  createdAt: Date;
  updatedAt: Date;
}

export const Coupon = model<ICoupon>({
  name: 'Coupon',
  table: 'coupons',
  timestamps: true,
  fields: {
    code: { type: 'string', required: true, unique: true, uppercase: true, trim: true },
    name: { type: 'string', required: true, trim: true },
    description: { type: 'string', default: '' },
    discountType: { type: 'string', enum: ['percentage', 'fixed'], required: true, default: 'percentage' },
    discountValue: { type: 'number', required: true, min: 0 },
    validFrom: { type: 'date', required: true },
    validTo: { type: 'date', required: true },
    usageLimit: { type: 'number', required: true, min: 1, default: 100 },
    usageCount: { type: 'number', default: 0, min: 0 },
    applicableProducts: { type: 'array', of: 'string', default: () => [] },
    applicableCategories: { type: 'array', of: 'string', default: () => [] },
    status: { type: 'string', enum: ['active', 'inactive'], default: 'active' },
  },
});

export default Coupon;
