/**
 * Social crawlers (WhatsApp/Facebook/etc.) do not run React. For product URLs,
 * serve HTML with per-product Open Graph tags so share previews show the right
 * title, description, and image.
 */
const BOT_UA =
  /facebookexternalhit|Facebot|WhatsApp|Twitterbot|LinkedInBot|Slackbot|Discordbot|TelegramBot|Pinterest|Googlebot/i;

const SKIP =
  /^(api|assets|admin|login|register|cart|checkout|account|auth|products|contact|payment|forgot-password|reset-password|change-password|static)/i;

const API_BASE =
  process.env.API_BASE_URL?.replace(/\/$/, '') ||
  process.env.VITE_API_BASE_URL?.replace(/\/$/, '') ||
  'https://civildigitalstore-backend.vercel.app/api';

type ProductPayload = {
  name?: string;
  seoTitle?: string;
  seoDescription?: string;
  shortDescription?: string;
  images?: string[];
  imageUrl?: string;
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function absoluteUrl(src: string, origin: string): string {
  const value = (src || '').trim();
  if (!value) return `${origin}/favicon.png`;
  if (/^https?:\/\//i.test(value)) return value;
  return `${origin}${value.startsWith('/') ? value : `/${value}`}`;
}

function stripHtml(value: string): string {
  return value.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
}

export default async function middleware(request: Request): Promise<Response | undefined> {
  const ua = request.headers.get('user-agent') || '';
  if (!BOT_UA.test(ua)) return undefined;

  const url = new URL(request.url);
  const parts = url.pathname.replace(/^\/+|\/+$/g, '').split('/').filter(Boolean);
  if (parts.length !== 1) return undefined;
  const slug = parts[0];
  if (!slug || SKIP.test(slug)) return undefined;

  try {
    const res = await fetch(`${API_BASE}/products/slug/${encodeURIComponent(slug)}`, {
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return undefined;
    const data = (await res.json()) as { product?: ProductPayload };
    const product = data.product;
    if (!product?.name) return undefined;

    const origin = url.origin;
    const title = escapeHtml((product.seoTitle || '').trim() || `${product.name} | Civil DigitalStore`);
    const rawDesc =
      (product.seoDescription || '').trim() ||
      stripHtml(product.shortDescription || '') ||
      `Buy ${product.name} from Civil DigitalStore with instant digital delivery.`;
    const description = escapeHtml(rawDesc.slice(0, 300));
    const image = escapeHtml(absoluteUrl(product.images?.[0] || product.imageUrl || '', origin));
    const pageUrl = escapeHtml(`${origin}/${slug}`);

    const html = `<!doctype html>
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
</body></html>`;

    return new Response(html, {
      status: 200,
      headers: {
        'content-type': 'text/html; charset=utf-8',
        'cache-control': 'public, s-maxage=600, stale-while-revalidate=86400',
      },
    });
  } catch {
    return undefined;
  }
}

export const config = {
  matcher: ['/((?!api/|assets/|.*\\..*).*)'],
};
