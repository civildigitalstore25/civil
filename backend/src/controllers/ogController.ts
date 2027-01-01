import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Request, Response } from 'express';
import Product from '../models/Product.js';

/**
 * Social crawlers (WhatsApp/Facebook/etc.) do not run React. For product URLs, nginx sends crawler
 * requests for /<slug> here, and we answer with per-product Open Graph tags so share previews show
 * the right title, description and image. Anything that is not a product gets the normal app page.
 * (On Vercel this was frontend/middleware.ts.)
 */
const SKIP =
  /^(api|assets|admin|blog$|reviews$|login|register|cart|checkout|account|auth|products|contact|payment|forgot-password|reset-password|change-password|static)/i;

const escapeHtml = (value: string): string =>
  value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const absoluteUrl = (src: string, origin: string): string => {
  const value = (src || '').trim();
  if (!value) return `${origin}/favicon.png`;
  if (/^https?:\/\//i.test(value)) return value;
  return `${origin}${value.startsWith('/') ? value : `/${value}`}`;
};

const stripHtml = (value: string): string => value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

// Release layout on the VPS: <release>/backend/dist/controllers → <release>/frontend/index.html
const indexHtmlPath = (): string =>
  process.env.FRONTEND_INDEX_HTML ||
  path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../frontend/index.html');

const sendAppShell = (res: Response): void => {
  try {
    res.setHeader('Cache-Control', 'no-cache');
    res.type('html').send(fs.readFileSync(indexHtmlPath(), 'utf8'));
  } catch {
    res.status(404).type('text').send('Not found');
  }
};

export const productOpenGraph = async (req: Request, res: Response): Promise<void> => {
  const slug = String(req.params.slug || '');
  if (!slug || SKIP.test(slug)) return sendAppShell(res);
  try {
    const product = await Product.findOne({ slug: slug.toLowerCase() });
    if (!product?.name || product.status === 'trash') return sendAppShell(res);

    const host = req.get('host') || 'civildigitalstore.com';
    const origin = `${req.protocol}://${host}`;
    const title = escapeHtml((product.seoTitle || '').trim() || `${product.name} | Civil DigitalStore`);
    const rawDesc =
      (product.seoDescription || '').trim() ||
      stripHtml(product.shortDescription || '') ||
      `Buy ${product.name} from Civil DigitalStore with instant digital delivery.`;
    const description = escapeHtml(rawDesc.slice(0, 300));
    const image = escapeHtml(absoluteUrl(product.images?.[0] || product.imageUrl || '', origin));
    const pageUrl = escapeHtml(`${origin}/${slug}`);

    res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=86400');
    res.type('html').send(`<!doctype html>
<html lang="en"><head>
<meta charset="utf-8"/>
<title>${title}</title>
<meta name="description" content="${description}"/>
<meta property="og:type" content="product"/>
<meta property="og:site_name" content="Civil DigitalStore"/>
<meta property="og:title" content="${title}"/>
<meta property="og:description" content="${description}"/>
<meta property="og:url" content="${pageUrl}"/>
<meta property="og:image" content="${image}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${title}"/>
<meta name="twitter:description" content="${description}"/>
<meta name="twitter:image" content="${image}"/>
<link rel="canonical" href="${pageUrl}"/>
</head><body>
<p>${title}</p>
<p>${description}</p>
<p><a href="${pageUrl}">View product</a></p>
</body></html>`);
  } catch {
    sendAppShell(res);
  }
};
