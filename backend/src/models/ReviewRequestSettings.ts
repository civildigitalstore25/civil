import { model, type Document } from '../db/odm.js';

/** "Please review your purchase" emails. The store keeps a single row; no row means off. */
export interface IReviewRequestSettings extends Document {
  isActive: boolean;
  /** Days between payment (files are delivered at once) and the email. */
  delayDays: number;
  /** When the emails were first turned on. Orders paid earlier are never asked. */
  startedAt: Date | null;
}

export const ReviewRequestSettings = model<IReviewRequestSettings>({
  name: 'ReviewRequestSettings',
  table: 'review_request_settings',
  timestamps: true,
  fields: {
    isActive: { type: 'boolean', default: false },
    delayDays: { type: 'number', default: 3 },
    startedAt: { type: 'date', default: null },
  },
});

export default ReviewRequestSettings;
