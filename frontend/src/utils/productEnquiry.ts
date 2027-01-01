import type { Product } from '../types/product';
import { buildAccessPlans, displayText, type AccessPlan } from './productDisplay';
import { buildWhatsAppUrl } from './whatsapp';

export const STORE_WHATSAPP = '918807423228';

const rupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;

/** What the shopper has picked on the page. Left out, the plan preselected on the page is used. */
export interface EnquiryChoice {
  plan?: AccessPlan;
  quantity?: number;
}

/** WhatsApp text about one product: name, chosen plan, price as shown on the page, and the page link. */
export const buildProductEnquiry = (product: Product, { plan, quantity = 1 }: EnquiryChoice = {}): string => {
  const plans = buildAccessPlans(product);
  const chosen = plan || plans[0];
  const version = displayText(product.version);
  // The address without its query, so ad tracking codes stay out of the message.
  const path = product.slug ? `/${product.slug}/` : window.location.pathname;

  let price = '';
  if (chosen?.isFree) price = 'Free';
  else if (chosen && chosen.priceINR > 0) {
    price = rupees(chosen.priceINR * quantity);
    if (quantity > 1) price += ` (${quantity} x ${rupees(chosen.priceINR)})`;
  }

  return [
    'Hi, I am interested in this product:\n',
    `*${product.name.trim()}*`,
    version && `Version: ${version}`,
    plans.length > 1 && chosen && `Plan: ${chosen.label}`,
    price && `Price: ${price}`,
    product.isOutOfStock && 'Shown as out of stock',
    `Link: ${window.location.origin}${path}`,
  ]
    .filter(Boolean)
    .join('\n');
};

export const productWhatsAppUrl = (product: Product, choice?: EnquiryChoice) =>
  buildWhatsAppUrl(STORE_WHATSAPP, buildProductEnquiry(product, choice));
