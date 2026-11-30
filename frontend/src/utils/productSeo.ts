import type { Product } from '../types/product';
import { plainText } from './productDisplay';

export type ProductSeoMeta = {
  title: string;
  description: string;
  keywords: string;
  image: string;
  url: string;
};

const SITE = 'Civil DigitalStore';
const DEFAULT_DESC =
  'Buy genuine civil engineering & architecture software with instant digital delivery.';

/** Absolute image URL for Open Graph (WhatsApp/Facebook require absolute URLs). */
export function absoluteAssetUrl(src: string, origin = typeof window !== 'undefined' ? window.location.origin : ''): string {
  const value = (src || '').trim();
  if (!value) return '';
  if (/^https?:\/\//i.test(value)) return value;
  if (!origin) return value;
  return `${origin.replace(/\/$/, '')}${value.startsWith('/') ? value : `/${value}`}`;
}

export function buildProductSeo(product: Product, pageUrl: string): ProductSeoMeta {
  const title = (product.seoTitle || '').trim() || `${product.name} | ${SITE}`;
  const fromSeo = (product.seoDescription || '').trim();
  const fromShort = plainText(product.shortDescription || '').trim();
  const description = fromSeo || fromShort || `Buy ${product.name} from ${SITE}. ${DEFAULT_DESC}`;
  const keywords = (product.seoKeywords || []).filter(Boolean).join(', ') || `${product.name}, civil software, digital download`;
  const image = absoluteAssetUrl(product.images?.[0] || product.imageUrl || '');
  return { title, description: description.slice(0, 300), keywords, image, url: pageUrl };
}
