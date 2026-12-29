import { model, type Document, type ObjectId } from '../db/odm.js';

export type ReviewStatus = 'pending' | 'approved' | 'rejected';

export const REVIEW_LIMITS = {
  ratingMin: 1,
  ratingMax: 5,
  titleMax: 100,
  commentMin: 10,
  commentMax: 2000,
  nameMin: 2,
  nameMax: 60,
  rejectionReasonMax: 300,
} as const;

export interface IReview extends Document {
  product: ObjectId;
  /** Customer who owns the review. Null for admin-created reviews posted under a custom name. */
  user: ObjectId | null;
  /** Admin who created an admin review. */
  createdBy: ObjectId | null;
  displayName: string;
  rating: number;
  title: string;
  comment: string;
  status: ReviewStatus;
  rejectionReason: string;
  isAdminCreated: boolean;
  verifiedPurchase: boolean;
  /** Merchant order id (Order.orderId) that proved the purchase, if any. */
  orderRef: string;
  approvedAt: Date | null;
  approvedBy: ObjectId | null;
  createdAt: Date;
  updatedAt: Date;
}

export const Review = model<IReview>({
  name: 'Review',
  table: 'reviews',
  timestamps: true,
  fields: {
    product: { type: 'objectId', ref: 'Product', required: true, index: true },
    user: { type: 'objectId', ref: 'User', default: null },
    createdBy: { type: 'objectId', ref: 'User', default: null },
    displayName: {
      type: 'string',
      required: true,
      trim: true,
      // Admin custom names are checked for nameMin in the controller; customer names come from the account.
      minlength: 1,
      maxlength: REVIEW_LIMITS.nameMax,
    },
    rating: {
      type: 'number',
      required: true,
      min: REVIEW_LIMITS.ratingMin,
      max: REVIEW_LIMITS.ratingMax,
      validate: { validator: Number.isInteger, message: 'Rating must be a whole number between 1 and 5' },
    },
    title: { type: 'string', trim: true, default: '', maxlength: REVIEW_LIMITS.titleMax },
    comment: {
      type: 'string',
      required: true,
      trim: true,
      minlength: REVIEW_LIMITS.commentMin,
      maxlength: REVIEW_LIMITS.commentMax,
    },
    status: { type: 'string', enum: ['pending', 'approved', 'rejected'], default: 'pending', index: true },
    rejectionReason: { type: 'string', trim: true, default: '', maxlength: REVIEW_LIMITS.rejectionReasonMax },
    isAdminCreated: { type: 'boolean', default: false },
    verifiedPurchase: { type: 'boolean', default: false },
    orderRef: { type: 'string', default: '' },
    approvedAt: { type: 'date', default: null },
    approvedBy: { type: 'objectId', ref: 'User', default: null },
  },
  indexes: [
    // One review per customer per product. Admin reviews have user = NULL, and MySQL unique keys
    // allow any number of NULLs, so admins can post several reviews (same as the partial index).
    { columns: ['product', 'user'], unique: true },
    { columns: ['product', 'status', 'createdAt'] },
    { columns: ['status', 'createdAt'] },
  ],
});

export default Review;
