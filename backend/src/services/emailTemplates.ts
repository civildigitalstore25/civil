import { config } from '../config/index.js';

export const escapeHtml = (value: unknown): string =>
  String(value ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' })[c] ?? c,
  );

const BRAND = '#F5A623';
const siteUrl = () => config.frontendUrl.replace(/\/$/, '');
export type StatusEmailKind = 'Processing' | 'Completed' | 'Cancelled' | 'PaymentFailed';

/** Copy per meaningful status. Pending (and any no-op change) never sends an email. */
export const STATUS_EMAIL_COPY: Record<StatusEmailKind, { subject: string; title: string; intro: string; cta: string }> = {
  Processing: { subject: 'Your order is being processed', title: 'We are working on your order', intro: 'Good news! Your order {id} is now being processed. We will email you again as soon as it is completed.', cta: 'Track my order' },
  Completed: { subject: 'Your order is complete', title: 'Your order is complete', intro: 'Your order {id} has been completed. Your files are ready to download from your account.', cta: 'Go to my downloads' },
  Cancelled: { subject: 'Your order has been cancelled', title: 'Order cancelled', intro: 'Your order {id} has been cancelled. If you were charged, any eligible refund will be processed to your original payment method. If this was unexpected, please contact us.', cta: 'View my orders' },
  PaymentFailed: { subject: 'Your payment did not go through', title: 'Payment failed', intro: 'We could not confirm the payment for your order {id}, so no download has been unlocked. If money was deducted it is usually reversed automatically by your bank. You can place the order again any time.', cta: 'View my orders' },
};

export const inr = (n: number) => `&#8377;${Number(n || 0).toLocaleString('en-IN')}`;

/** Shared header (logo) + footer wrapper for every outgoing email. */
export const renderLayout = (opts: { title: string; preheader?: string; bodyHtml: string }): string => {
  const logo = config.emailLogoUrl || `${config.emailAssetBaseUrl || siteUrl()}/logo.png`;
  const year = new Date().getFullYear();
  return `<!doctype html>
<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(opts.title)}</title></head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Arial,Helvetica,sans-serif;color:#0f172a;">
<span style="display:none;max-height:0;overflow:hidden;">${escapeHtml(opts.preheader || opts.title)}</span>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 0;">
<tr><td align="center">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="max-width:600px;width:100%;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0;">
<tr><td style="background:#0f172a;padding:20px 24px;text-align:center;border-bottom:4px solid ${BRAND};">
<a href="${escapeHtml(siteUrl())}"><img src="${escapeHtml(logo)}" alt="${escapeHtml(config.brevoSenderName)}" height="48" style="display:inline-block;height:48px;max-width:220px;border:0;color:#ffffff;font-size:20px;font-weight:bold;text-decoration:none;"></a>
</td></tr>
<tr><td style="padding:28px 24px;font-size:14px;line-height:1.6;">
<h1 style="margin:0 0 16px;font-size:20px;color:#0f172a;">${escapeHtml(opts.title)}</h1>
${opts.bodyHtml}
</td></tr>
<tr><td style="background:#f8fafc;padding:18px 24px;text-align:center;font-size:12px;color:#64748b;border-top:1px solid #e2e8f0;">
<p style="margin:0 0 6px;"><strong>${escapeHtml(config.brevoSenderName)}</strong></p>
<p style="margin:0 0 6px;"><a href="${escapeHtml(siteUrl())}" style="color:${BRAND};text-decoration:none;">${escapeHtml(siteUrl().replace(/^https?:\/\//, ''))}</a> &middot; <a href="${escapeHtml(siteUrl())}/contact-us" style="color:${BRAND};text-decoration:none;">Contact us</a></p>
<p style="margin:0;">&copy; ${year} ${escapeHtml(config.brevoSenderName)}. All rights reserved.</p>
</td></tr>
</table></td></tr></table></body></html>`;
};

export const button = (href: string, label: string) =>
  `<p style="margin:24px 0;text-align:center;"><a href="${escapeHtml(href)}" style="background:${BRAND};color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 24px;border-radius:10px;display:inline-block;">${escapeHtml(label)}</a></p>`;

/** Extras at the end of the confirmation email. */
export interface OrderEmailOffers {
  nextOrder?: { code: string; percent: number; validTo: Date };
  referral?: { url: string; friendPercent: number; rewardPercent: number };
}

export interface ReferralRewardEmail {
  name: string;
  code: string;
  percent: number;
  validTo: Date;
}

export interface EmailOrder {
  orderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  items: Array<{ title: string; quantity: number; price: number }>;
  subtotal: number;
  gst: number;
  couponCode?: string;
  couponDiscount?: number;
  totalAmount: number;
  status: string;
  paymentStatus: string;
  paymentMethod?: string;
  createdAt?: Date | string;
  /** Where the customer views / downloads the order. Guest orders get a secret no-login link. */
  orderUrl?: string;
  offers?: OrderEmailOffers;
}

export interface SuggestedProduct {
  name: string;
  url: string;
  image: string;
  /** Lowest price, before GST. 0 leaves the price out. */
  price: number;
  /** The product has plans with different prices. */
  priceVaries: boolean;
}

export interface ReviewRequestEmail {
  name: string;
  products: Array<{ id: string; name: string }>;
  /** Other products to buy, shown below the stars. May be empty. */
  suggestions: SuggestedProduct[];
  /** Private link to the review page, no login needed. */
  reviewUrl: string;
}

/** Mail apps such as Outlook cannot show WebP, so Cloudinary pictures are asked for as small JPEGs. */
const emailImage = (src: string): string => {
  const url = /^https?:\/\//i.test(src) ? src : `${siteUrl()}/${src.replace(/^\//, '')}`;
  return url.replace(/^(https:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(?=v\d+\/)/, '$1c_pad,b_white,w_240,h_240,f_jpg/');
};

/** Four columns are narrow on a phone, so a long name ends at a whole word. */
const shortName = (name: string): string =>
  name.length <= 44 ? name : `${name.slice(0, 43).replace(/[\s\p{P}]+\S*$/u, '')}\u2026`;

const suggestionCell = (content: string): string =>
  `<td width="25%" valign="top" align="center" style="padding:0 4px 4px;font-size:12px;line-height:1.4;">${content}</td>`;

const suggestionLink = (product: SuggestedProduct, style: string, content: string): string =>
  `<a href="${escapeHtml(product.url)}" style="text-decoration:none;${style}">${content}</a>`;

const suggestionTitle = (product: SuggestedProduct): string => {
  const image = product.image
    ? suggestionLink(
        product,
        '',
        `<img src="${escapeHtml(emailImage(product.image))}" alt="" width="120" style="display:block;width:100%;max-width:120px;height:auto;margin:0 auto 8px;border:0;">`,
      )
    : '';
  return image + suggestionLink(product, 'color:#0f172a;font-weight:bold;', escapeHtml(shortName(product.name)));
};

const suggestionPrice = (product: SuggestedProduct): string => {
  const price =
    product.price > 0
      ? `${product.priceVaries ? 'From ' : ''}${inr(product.price)}<br><span style="color:#64748b;">+ GST</span><br>`
      : '';
  return price + suggestionLink(product, 'color:#b45309;font-weight:bold;line-height:28px;', 'View');
};

/** One row of up to four products, side by side on phones too. Prices line up under names of any length. */
const suggestionList = (products: SuggestedProduct[]): string => {
  if (!products.length) return '';
  const row = (content: (product: SuggestedProduct) => string) =>
    `<tr>${products.map((product) => suggestionCell(content(product))).join('')}</tr>`;
  return `<h2 style="margin:28px 0 14px;font-size:16px;color:#0f172a;">You may also like</h2><table role="presentation" width="${products.length * 25}%" cellpadding="0" cellspacing="0" style="table-layout:fixed;margin:0 0 20px;">${row(suggestionTitle)}${row(suggestionPrice)}</table>`;
};

/** One product with five stars. Each star opens the review page with that rating chosen. */
const reviewRow = (product: { id: string; name: string }, reviewUrl: string): string => {
  const stars = [1, 2, 3, 4, 5]
    .map(
      (rating) =>
        `<a href="${escapeHtml(`${reviewUrl}&product=${product.id}&rating=${rating}`)}" title="${rating} out of 5" style="color:${BRAND};text-decoration:none;font-size:34px;line-height:44px;padding:0 5px;">&#9734;</a>`,
    )
    .join('');
  return `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:0 0 12px;text-align:center;"><p style="margin:0 0 4px;font-weight:bold;">${escapeHtml(product.name)}</p><div>${stars}</div><p style="margin:0;font-size:12px;color:#64748b;">1 star is poor, 5 stars is excellent</p></div>`;
};

const longDate = (date: Date) =>
  new Date(date).toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'Asia/Kolkata' });

const couponBox = (title: string, code: string, note: string) =>
  `<div style="border:2px dashed ${BRAND};border-radius:10px;padding:16px;margin:0 0 16px;text-align:center;"><p style="margin:0 0 8px;font-weight:bold;">${escapeHtml(title)}</p><p style="margin:0 0 8px;font-size:22px;font-weight:bold;letter-spacing:1px;font-family:Consolas,Menlo,monospace;">${escapeHtml(code)}</p><p style="margin:0;font-size:12px;color:#64748b;">${escapeHtml(note)}</p></div>`;

const offersHtml = ({ nextOrder, referral }: OrderEmailOffers = {}): string =>
  [
    nextOrder &&
      couponBox(
        `${nextOrder.percent}% off your next order`,
        nextOrder.code,
        `Enter this code at checkout. One use, until ${longDate(nextOrder.validTo)}.`,
      ),
    referral &&
      `<div style="border:1px solid #e2e8f0;border-radius:10px;padding:16px;margin:0 0 16px;text-align:center;"><p style="margin:0 0 8px;font-weight:bold;">Know someone who needs our files?</p><p style="margin:0 0 8px;">Share your link. They get ${referral.friendPercent}% off their first order, and you get a ${referral.rewardPercent}% coupon when they buy.</p><p style="margin:0;word-break:break-all;"><a href="${escapeHtml(referral.url)}" style="color:#B45309;font-weight:bold;">${escapeHtml(referral.url)}</a></p></div>`,
  ]
    .filter(Boolean)
    .join('');

const orderLink = (o: EmailOrder) => o.orderUrl || `${siteUrl()}/account/orders`;

export const orderTable = (order: EmailOrder): string => {
  const rows = order.items
    .map(
      (it) =>
        `<tr><td style="padding:8px;border-bottom:1px solid #e2e8f0;">${escapeHtml(it.title)} &times; ${it.quantity}</td><td style="padding:8px;border-bottom:1px solid #e2e8f0;text-align:right;">${inr(it.price * it.quantity)}</td></tr>`,
    )
    .join('');
  const discount = order.couponDiscount
    ? `<tr><td style="padding:6px 8px;color:#059669;">Coupon ${escapeHtml(order.couponCode || '')}</td><td style="padding:6px 8px;text-align:right;color:#059669;">-${inr(order.couponDiscount)}</td></tr>`
    : '';
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border:1px solid #e2e8f0;border-radius:10px;font-size:13px;">
<tr style="background:#f8fafc;"><th align="left" style="padding:8px;">Item</th><th align="right" style="padding:8px;">Amount</th></tr>
${rows}
<tr><td style="padding:6px 8px;">Subtotal</td><td style="padding:6px 8px;text-align:right;">${inr(order.subtotal)}</td></tr>
${discount}
<tr><td style="padding:6px 8px;">GST (18%)</td><td style="padding:6px 8px;text-align:right;">${inr(order.gst)}</td></tr>
<tr><td style="padding:8px;font-weight:bold;border-top:1px solid #e2e8f0;">Total</td><td style="padding:8px;text-align:right;font-weight:bold;border-top:1px solid #e2e8f0;color:${BRAND};">${inr(order.totalAmount)}</td></tr>
</table>`;
};

/** The store's support number, as in the site's footer and contact page. */
const WHATSAPP_HELP_URL = `https://wa.me/918807423228?text=${encodeURIComponent('Hi, I need help with my order.')}`;

export const templates = {
  passwordReset: (name: string, resetUrl: string) => ({
    subject: `Reset your ${config.brevoSenderName} password`,
    html: renderLayout({
      title: 'Reset your password',
      bodyHtml: `<p>Hello ${escapeHtml(name)},</p><p>Use the secure button below to reset your password. The link expires in 30 minutes.</p>${button(resetUrl, 'Reset password')}<p style="font-size:12px;color:#64748b;">If the button does not work, paste this link into your browser:<br>${escapeHtml(resetUrl)}</p><p>If you did not request this change, you can ignore this email.</p>`,
    }),
  }),

  contactForm: (c: { name: string; email: string; phone?: string; subject?: string; message: string }) => ({
    subject: `New contact form message${c.subject ? `: ${c.subject}` : ''}`,
    html: renderLayout({
      title: 'New contact form message',
      bodyHtml: `<table role="presentation" cellpadding="6" style="font-size:13px;">
<tr><td><strong>Name</strong></td><td>${escapeHtml(c.name)}</td></tr>
<tr><td><strong>Email</strong></td><td><a href="mailto:${escapeHtml(c.email)}">${escapeHtml(c.email)}</a></td></tr>
<tr><td><strong>Phone</strong></td><td>${escapeHtml(c.phone || '-')}</td></tr>
<tr><td><strong>Subject</strong></td><td>${escapeHtml(c.subject || '-')}</td></tr></table>
<p style="margin-top:16px;"><strong>Message</strong></p><div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px;padding:12px;white-space:pre-wrap;">${escapeHtml(c.message)}</div>`,
    }),
  }),

  orderConfirmation: (o: EmailOrder) => ({
    subject: `Order confirmed - #${o.orderId}`,
    html: renderLayout({
      title: 'Thank you for your order!',
      preheader: `Your order #${o.orderId} is confirmed.`,
      bodyHtml: `<p>Hi ${escapeHtml(o.customerName)},</p><p>We have received your payment. Your order <strong>#${escapeHtml(o.orderId)}</strong> is confirmed and your downloads are ready.</p>${orderTable(o)}${button(orderLink(o), 'View my order & download files')}${o.orderUrl && !o.orderUrl.endsWith('/account/orders') ? `<p style="font-size:12px;color:#64748b;">This is your private download link - keep this email safe and do not share it. You can download your files any time with it, no login needed.</p>` : ''}${offersHtml(o.offers)}<p>Need help? Just reply to this email or contact us from our website.</p>`,
    }),
  }),

  adminOrderAlert: (o: EmailOrder) => ({
    subject: `New order received - #${o.orderId} (${inr(o.totalAmount).replace('&#8377;', 'Rs. ')})`,
    html: renderLayout({
      title: 'New order received',
      bodyHtml: `<p><strong>Order:</strong> #${escapeHtml(o.orderId)}<br><strong>Customer:</strong> ${escapeHtml(o.customerName)} (${escapeHtml(o.customerEmail)}${o.customerPhone ? `, ${escapeHtml(o.customerPhone)}` : ''})<br><strong>Payment:</strong> ${escapeHtml(o.paymentMethod || '-')} - ${escapeHtml(o.paymentStatus)}</p>${orderTable(o)}${button(`${siteUrl()}/admin/orders`, 'Open in admin panel')}`,
    }),
  }),

  /** Customer-facing status update. Only called for meaningful transitions (see STATUS_EMAIL_COPY). */
  orderStatusChanged: (o: EmailOrder, kind: StatusEmailKind) => {
    const c = STATUS_EMAIL_COPY[kind];
    return {
      subject: `${c.subject} - order #${o.orderId}`,
      html: renderLayout({
        title: c.title,
        preheader: c.subject,
        bodyHtml: `<p>Hi ${escapeHtml(o.customerName)},</p><p>${c.intro.replace('{id}', `<strong>#${escapeHtml(o.orderId)}</strong>`)}</p>${orderTable(o)}${button(orderLink(o), c.cta)}<p>Questions? Just reply to this email or <a href="${escapeHtml(siteUrl())}/contact-us" style="color:${BRAND};">contact us</a>.</p>`,
      }),
    };
  },

  /** Admin "resend download link" for an order. */
  orderAccessLink: (o: EmailOrder) => ({
    subject: `Your download link - order #${o.orderId}`,
    html: renderLayout({
      title: 'Your download link',
      preheader: `Download the files for order #${o.orderId}`,
      bodyHtml: `<p>Hi ${escapeHtml(o.customerName)},</p><p>Here is the link to view and download the files for your order <strong>#${escapeHtml(o.orderId)}</strong>.</p>${orderTable(o)}${button(orderLink(o), 'View my order & download files')}<p style="font-size:12px;color:#64748b;">Keep this link private - anyone with it can download your files.</p>`,
    }),
  }),

  /** Sent once per order, a few days after delivery. */
  reviewRequest: ({ name, products, suggestions, reviewUrl }: ReviewRequestEmail) => ({
    subject: products.length === 1 ? `How is ${products[0]!.name} working for you?` : 'How are your purchases working for you?',
    html: renderLayout({
      title: 'How did we do?',
      preheader: 'Tap a star to leave a short review.',
      bodyHtml: `<p>Hi ${escapeHtml(name)},</p><p>Thank you for buying from ${escapeHtml(config.brevoSenderName)}. Your honest review helps other engineers and architects choose. Tap a star to start. It takes about a minute, and you do not need to log in.</p>${products.map((product) => reviewRow(product, reviewUrl)).join('')}<p>Is something not working? Message us on <a href="${WHATSAPP_HELP_URL}" style="color:#15803d;font-weight:bold;">WhatsApp&nbsp;+91&nbsp;88074&nbsp;23228</a> or <a href="${escapeHtml(siteUrl())}/contact-us" style="color:${BRAND};">contact us</a>, and we will help you.</p>${suggestionList(suggestions)}<p style="font-size:12px;color:#64748b;">We send this once for each order. <a href="${escapeHtml(`${reviewUrl}&stop=1`)}" style="color:#64748b;">Stop review emails</a></p>`,
    }),
  }),

  /** Sent to a customer after a friend pays for a first order through their link. */
  referralReward: ({ name, code, percent, validTo }: ReferralRewardEmail) => ({
    subject: `Your friend ordered, so here is ${percent}% off for you`,
    html: renderLayout({
      title: 'Thank you for sharing our store',
      preheader: `${percent}% off your next order.`,
      bodyHtml: `<p>Hi ${escapeHtml(name)},</p><p>A friend used your link and placed their first order. Here is your thank-you coupon.</p>${couponBox(`${percent}% off your next order`, code, `Enter this code at checkout. One use, until ${longDate(validTo)}.`)}${button(`${siteUrl()}/products`, 'Browse products')}<p>Your link keeps working, so you get a coupon for each new friend who buys.</p>`,
    }),
  }),

  /** Signed-in user asks to attach their past guest orders (same email) to their account. */
  claimOrders: (name: string, claimUrl: string) => ({
    subject: `Add your past orders to your ${config.brevoSenderName} account`,
    html: renderLayout({
      title: 'Add your past orders to your account',
      bodyHtml: `<p>Hi ${escapeHtml(name)},</p><p>Click the button below to add the orders you placed as a guest with this email address to your account. After that they will appear in <strong>My Orders</strong>.</p>${button(claimUrl, 'Add orders to my account')}<p style="font-size:12px;color:#64748b;">The link expires in 24 hours. If you did not ask for this, you can ignore this email.</p>`,
    }),
  }),
};