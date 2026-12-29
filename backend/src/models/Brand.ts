import { model, type Document } from '../db/odm.js';

export interface IBrandCategory {
  name: string;
  slug: string;
}

export interface IBrand extends Document {
  name: string;
  slug: string;
  categories: IBrandCategory[];
}

export const Brand = model<IBrand>({
  name: 'Brand',
  table: 'brands',
  timestamps: true,
  fields: {
    name: { type: 'string', required: true, trim: true },
    slug: { type: 'string', required: true, unique: true, lowercase: true, trim: true },
    categories: {
      type: 'subdocs',
      default: () => [],
      fields: {
        name: { type: 'string', required: true, trim: true },
        slug: { type: 'string', required: true, trim: true },
      },
    },
  },
});

export default Brand;
