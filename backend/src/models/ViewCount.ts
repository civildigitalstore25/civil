import { model, type Document } from '../db/odm.js';

/** Product page views in one day or one hour, India time. Product.viewCount only keeps the total per product. */
export interface IViewCount extends Document {
  /** "2027-01-02" for a day, "2027-01-02T14" for an hour. */
  period: string;
  unit: 'day' | 'hour';
  views: number;
}

export const ViewCount = model<IViewCount>({
  name: 'ViewCount',
  table: 'view_counts',
  timestamps: true,
  fields: {
    period: { type: 'string', required: true, unique: true, maxlength: 13 },
    unit: { type: 'string', enum: ['day', 'hour'], required: true, index: true },
    views: { type: 'number', default: 0 },
  },
});

export default ViewCount;
