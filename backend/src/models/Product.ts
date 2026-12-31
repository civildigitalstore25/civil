import { model, type Document, type FieldDef } from '../db/odm.js';
import { productCatalogFields } from './productCatalogFields.js';

export interface IKeyFeature {
  icon: string;
  title: string;
  description: string;
}

export interface IProduct extends Document {
  name: string;
  version?: string;
  slug: string;
  category: string;
  categorySlug: string;
  software: string;
  brand?: string;
  company?: string;
  format: string;
  fileSize: string;
  price: number;
  oldPrice: number;
  discountPercent: number;
  rating: number;
  reviewCount: number;
  downloadsCount: number;
  /** Total product-detail page views (session-deduped on the client). */
  viewCount: number;
  badge?: 'Bestseller' | 'New' | 'Popular' | 'Hot' | '';
  isBestSeller: boolean;
  isNewArrival: boolean;
  isOutOfStock: boolean;
  status: 'active' | 'inactive' | 'draft' | 'trash';
  /** Status to go back to when the product is restored from the trash. */
  statusBeforeTrash?: string;
  trashedAt?: Date | null;
  shortDescription: string;
  longDescription: string;
  detailsDescription: string;
  description: string[];
  includedFiles: string[];
  images: string[];
  imageUrl?: string;
  additionalImages?: string[];
  videoUrl?: string;
  activationVideoUrl?: string;
  instagramReels?: string[];
  driveLink?: string;
  faqs?: any[];
  systemRequirements?: any[];
  reviews?: any[];
  specifications: {
    format: string;
    fileSize: string;
    software: string;
    version: string;
    compatibility: string;
    delivery: string;
    access: string;
  };
  compatibility: {
    supportedSoftware: string;
    compatibleVersions: string;
    os: string;
    fileTypes: string;
    requirements: string;
  };
  seoTitle?: string;
  seoDescription?: string;
  seoKeywords?: string[];
  keyFeatures?: IKeyFeature[];
  createdAt: Date;
  updatedAt: Date;
  [key: string]: any;
}

const str: FieldDef = { type: 'string', default: '' };

export const Product = model<IProduct>({
  name: 'Product',
  table: 'products',
  timestamps: true,
  fields: {
    name: { type: 'string', required: true, trim: true },
    version: { type: 'string', trim: true, default: '' },
    slug: { type: 'string', required: true, unique: true, lowercase: true, trim: true },
    category: { type: 'string', default: '' },
    categorySlug: str,
    software: { type: 'string', default: '' },
    format: str,
    fileSize: str,
    price: { type: 'number', required: true, default: 0 },
    oldPrice: { type: 'number', default: 0 },
    discountPercent: { type: 'number', default: 0 },
    rating: { type: 'number', default: 0 },
    reviewCount: { type: 'number', default: 0 },
    downloadsCount: { type: 'number', default: 0 },
    viewCount: { type: 'number', default: 0 },
    badge: str,
    isBestSeller: { type: 'boolean', default: false },
    isNewArrival: { type: 'boolean', default: false },
    isOutOfStock: { type: 'boolean', default: false },
    status: { type: 'string', enum: ['active', 'inactive', 'draft', 'trash'], default: 'active', index: true },
    statusBeforeTrash: str,
    trashedAt: { type: 'date' },
    shortDescription: { type: 'string', default: '', long: true },
    longDescription: { type: 'string', default: '', long: true },
    detailsDescription: { type: 'string', default: '', long: true },
    description: { type: 'array', of: 'string', default: () => [] },
    includedFiles: { type: 'array', of: 'string', default: () => [] },
    images: { type: 'array', of: 'string', default: () => [] },
    specifications: {
      type: 'object',
      default: () => ({ format: '', fileSize: '', software: '', version: '', compatibility: '', delivery: '', access: '' }),
      fields: {
        format: str,
        fileSize: str,
        software: str,
        version: str,
        compatibility: str,
        delivery: str,
        access: str,
      },
    },
    compatibility: {
      type: 'object',
      default: () => ({ supportedSoftware: '', compatibleVersions: '', os: '', fileTypes: '', requirements: '' }),
      fields: {
        supportedSoftware: str,
        compatibleVersions: str,
        os: str,
        fileTypes: str,
        requirements: str,
      },
    },
    seoTitle: str,
    seoDescription: { type: 'string', default: '', long: true },
    seoKeywords: { type: 'array', of: 'string', default: () => [] },
    keyFeatures: {
      type: 'subdocs',
      default: () => [],
      fields: {
        icon: { type: 'string', default: 'CheckCircle' },
        title: str,
        description: str,
      },
    },
    ...productCatalogFields,
  },
});

export default Product;
