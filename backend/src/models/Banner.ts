import { model, type Document } from '../db/odm.js';

export type BannerSlot = 'left' | 'right';

export interface IBanner extends Document {
  slot: BannerSlot;
  imageUrl: string;
  linkUrl: string;
  headline: string;
  subheadline: string;
  ctaLabel: string;
  altText: string;
  isActive: boolean;
  sortOrder: number;
}

export const Banner = model<IBanner>({
  name: 'Banner',
  table: 'banners',
  timestamps: true,
  fields: {
    slot: { type: 'string', enum: ['left', 'right'], required: true, index: true },
    imageUrl: { type: 'string', required: true, trim: true },
    linkUrl: { type: 'string', default: '', trim: true },
    headline: { type: 'string', default: '', trim: true },
    subheadline: { type: 'string', default: '', trim: true },
    ctaLabel: { type: 'string', default: '', trim: true },
    altText: { type: 'string', default: '', trim: true },
    isActive: { type: 'boolean', default: true },
    sortOrder: { type: 'number', default: 0 },
  },
});

export default Banner;
