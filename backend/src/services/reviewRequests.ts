import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import Order, { type IOrder } from '../models/Order.js';
import Product, { type IProduct } from '../models/Product.js';
import Review from '../models/Review.js';
import ReviewRequestSettings from '../models/ReviewRequestSettings.js';
import { sendReviewRequestEmail } from './emailService.js';
import type { SuggestedProduct } from './emailTemplates.js';

const PURPOSE = 'order-review';
const DAY_MS = 24 * 60 * 60 * 1000;
const CHECK_EVERY_MS = 60 * 60 * 1000;
/** Older orders are left alone, for example after the emails were off for a while. */
const MAX_ORDER_AGE_DAYS = 30;
const MAX_EMAILS_PER_CHECK = 50;
const MAX_FAILURES = 5;
const MAX_SUGGESTIONS = 4;
/** The store's own Excel sheets fill the row when too few products are related. */
const FALLBACK_CATEGORY = 'excel-sheet-files';
/** Brands whose products are all different things. Elsewhere a category is one program in several versions. */
const SINGLE_PRODUCT_BRANDS = ['ebook', 'projects'];
const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

export const DEFAULT_DELAY_DAYS = 3;

/** Files are delivered when the payment is confirmed, so paid + Completed means delivered. */
export const DELIVERED = { paymentStatus: 'Paid', status: 'Completed' } as const;

/* ------------------------------------------------------------- email link */

/** The link only lets the holder review the products of one order. It never opens the order or its files. */
type ReviewLink = { orderId: string } | { preview: true };

export const createReviewToken = (link: ReviewLink): string =>
  jwt.sign({ purpose: PURPOSE, ...link }, config.jwtSecret, { expiresIn: '90d' });

export const readReviewToken = (token: unknown): ReviewLink | null => {
  try {
    const payload = jwt.verify(String(token || ''), config.jwtSecret) as Record<string, unknown>;
    if (payload.purpose !== PURPOSE) return null;
    if (payload.preview === true) return { preview: true };
    return typeof payload.orderId === 'string' ? { orderId: payload.orderId } : null;
  } catch {
    return null;
  }
};

export const reviewPageUrl = (token: string): string =>
  `${config.frontendUrl.replace(/\/$/, '')}/review-order?token=${encodeURIComponent(token)}`;

/* ------------------------------------------------------ order's products */

export interface ReviewableProduct {
  id: string;
  name: string;
  image: string;
  reviewed: boolean;
}

export const productImage = (product: { images?: string[]; imageUrl?: string }): string =>
  product.images?.[0] || product.imageUrl || '';

/** The customer account an order belongs to, or null for a guest order. */
export const orderAccountId = (order: Pick<IOrder, 'userId'>): string | null =>
  OBJECT_ID.test(String(order.userId || '')) ? String(order.userId) : null;

/** Older orders can hold "productId::plan". */
const orderedProductIds = (orders: Array<Pick<IOrder, 'items'>>): string[] => [
  ...new Set(orders.flatMap((order) => order.items.map((item) => String(item.productId || '').split('::')[0] || ''))),
];

const brandOf = (product: IProduct): string => String(product.brand || product.company || '').toLowerCase();

/** The same for every version of a program, so a buyer of AutoCAD 2026 is not offered AutoCAD 2025, LT or Mac. */
const programOf = (product: IProduct): string =>
  SINGLE_PRODUCT_BRANDS.includes(brandOf(product)) || !product.categorySlug
    ? String(product._id)
    : product.categorySlug.replace(/^autocad-(lt|mac)$/, 'autocad');

const hasSeveralPrices = (product: IProduct): boolean => {
  const prices = [
    product.ebookPriceINR,
    product.hasLifetime && product.lifetimePriceINR,
    product.hasMembership && product.membershipPriceINR,
    ...(product.subscriptionDurations || []).map((row: { priceINR?: string; price?: string }) => row.priceINR || row.price),
  ];
  return new Set(prices.map(Number).filter((price) => price > 0)).size > 1;
};

/**
 * Most viewed products of the brands in `orderedIds`, then Excel sheets. Leaves out everything in `ownedIds`,
 * and shows each program once.
 */
export const suggestProducts = async (orderedIds: string[], ownedIds = orderedIds): Promise<SuggestedProduct[]> => {
  const products = await Product.find({}).sort({ viewCount: -1 });
  const owned = new Set(ownedIds);
  const brands = new Set(
    products.filter((product) => orderedIds.includes(String(product._id))).map(brandOf).filter(Boolean),
  );
  const seen = new Set(products.filter((product) => owned.has(String(product._id))).map(programOf));
  const onSale = products.filter((product) => product.status === 'active' && !product.isOutOfStock);
  const ranked = [
    ...onSale.filter((product) => brands.has(brandOf(product))),
    ...onSale.filter((product) => product.categorySlug === FALLBACK_CATEGORY),
  ];
  const chosen: IProduct[] = [];
  for (const product of ranked) {
    if (chosen.length === MAX_SUGGESTIONS) break;
    if (seen.has(programOf(product))) continue;
    seen.add(programOf(product));
    chosen.push(product);
  }
  return chosen.map((product) => ({
    name: product.name,
    url: `${config.frontendUrl.replace(/\/$/, '')}/${product.slug}?utm_source=review-email&utm_medium=email&utm_campaign=suggested-products`,
    image: productImage(product),
    // A deal or free offer can end before the email is opened.
    price: product.isDeal || product.isFreeProduct ? 0 : product.price,
    priceVaries: hasSeveralPrices(product),
  }));
};

const suggestionsFor = async (order: IOrder): Promise<SuggestedProduct[]> => {
  const accountId = orderAccountId(order);
  const paidOrders = await Order.find({
    paymentStatus: 'Paid',
    status: { $ne: 'Cancelled' },
    $or: [{ customerEmail: order.customerEmail }, ...(accountId ? [{ userId: accountId }] : [])],
  });
  return suggestProducts(orderedProductIds([order]), orderedProductIds(paidOrders));
};

/** Products of the order that are still on sale, and whether this buyer has reviewed each one. */
export const reviewableProducts = async (order: IOrder): Promise<ReviewableProduct[]> => {
  const ids = orderedProductIds([order]).filter((id) => OBJECT_ID.test(id));
  if (!ids.length) return [];
  const accountId = orderAccountId(order);
  const [products, reviews] = await Promise.all([
    Product.find({ _id: { $in: ids }, status: 'active' }),
    Review.find({
      product: { $in: ids },
      isAdminCreated: false,
      $or: [{ orderRef: order.orderId }, ...(accountId ? [{ user: accountId }] : [])],
    }),
  ]);
  const reviewed = new Set(reviews.map((review) => String(review.product)));
  return products.map((product) => ({
    id: String(product._id),
    name: String(product.name),
    image: productImage(product),
    reviewed: reviewed.has(String(product._id)),
  }));
};

/* ----------------------------------------------------------------- sending */

const unsentOrders = (paidAt: Record<string, Date>) => ({
  ...DELIVERED,
  reviewRequestSentAt: null,
  paidAt,
});

/** Orders that will be asked later. */
export const countWaitingOrders = async (): Promise<number> => {
  const settings = await ReviewRequestSettings.findOne({});
  if (!settings?.isActive || !settings.startedAt) return 0;
  const oldest = new Date(Math.max(settings.startedAt.getTime(), Date.now() - MAX_ORDER_AGE_DAYS * DAY_MS));
  return Order.countDocuments(unsentOrders({ $gte: oldest }));
};

const failures = new Map<string, number>();

const askBuyer = async (order: IOrder): Promise<boolean> => {
  if ((failures.get(order.orderId) ?? 0) >= MAX_FAILURES) return false;
  if (await Order.exists({ customerEmail: order.customerEmail, reviewEmailsOff: true })) return false;
  const products = (await reviewableProducts(order)).filter((product) => !product.reviewed);
  if (!products.length) return false;
  const suggestions = await suggestionsFor(order);

  // Claimed first, so two running servers (during a deploy) can never email the same buyer twice.
  const claimed = await Order.findOneAndUpdate(
    { _id: order._id, ...DELIVERED, reviewRequestSentAt: null },
    { $set: { reviewRequestSentAt: new Date() } },
    { returnDocument: 'after' },
  );
  if (!claimed) return false;
  const sent = await sendReviewRequestEmail({
    email: order.customerEmail,
    name: order.customerName,
    products,
    suggestions,
    reviewUrl: reviewPageUrl(createReviewToken({ orderId: order.orderId })),
  });
  if (!sent) {
    failures.set(order.orderId, (failures.get(order.orderId) ?? 0) + 1);
    await Order.updateOne({ _id: order._id }, { $set: { reviewRequestSentAt: null } });
  }
  return sent;
};

/** Emails every buyer whose order is due. Returns how many emails went out. */
export const sendDueReviewRequests = async (now = new Date()): Promise<number> => {
  const settings = await ReviewRequestSettings.findOne({});
  if (!settings?.isActive || !settings.startedAt) return 0;
  const due = new Date(now.getTime() - settings.delayDays * DAY_MS);
  const oldest = new Date(Math.max(settings.startedAt.getTime(), now.getTime() - MAX_ORDER_AGE_DAYS * DAY_MS));
  if (due < oldest) return 0;
  const orders = await Order.find(unsentOrders({ $gte: oldest, $lte: due })).sort({ paidAt: 1 });
  let sent = 0;
  for (const order of orders) {
    if (sent >= MAX_EMAILS_PER_CHECK) break;
    if (await askBuyer(order)) sent += 1;
  }
  return sent;
};

/** 9 am to 8 pm in India, so nobody gets the email at night. */
export const isSendingHour = (now: Date): boolean => {
  const hour = new Date(now.getTime() + 5.5 * 60 * 60 * 1000).getUTCHours();
  return hour >= 9 && hour < 20;
};

/** On from the first release, for orders paid from then on. After that the admin's saved choice stands. */
const turnOnFirstTime = async (): Promise<void> => {
  if (await ReviewRequestSettings.findOne({})) return;
  await ReviewRequestSettings.create({ isActive: true, delayDays: DEFAULT_DELAY_DAYS, startedAt: new Date() });
};

export const startReviewRequests = (): void => {
  let running = false;
  const check = async () => {
    if (running || !isSendingHour(new Date())) return;
    running = true;
    try {
      const sent = await sendDueReviewRequests();
      if (sent) console.log(`[reviews] asked ${sent} buyer(s) for a review`);
    } catch (error) {
      console.error('[reviews] review requests failed:', error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };
  void turnOnFirstTime().catch((error) => console.error('[reviews] could not turn on review requests:', error));
  setInterval(() => void check(), CHECK_EVERY_MS).unref();
  setTimeout(() => void check(), 60_000).unref();
};
