import type { Request, Response } from 'express';
import type { AuthRequest } from '../middlewares/authMiddleware.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Review from '../models/Review.js';
import ReviewRequestSettings from '../models/ReviewRequestSettings.js';
import User from '../models/User.js';
import { sendReviewRequestEmail } from '../services/emailService.js';
import { templates } from '../services/emailTemplates.js';
import {
  countWaitingOrders,
  createReviewToken,
  DEFAULT_DELAY_DAYS,
  DELIVERED,
  orderAccountId,
  readReviewToken,
  reviewableProducts,
  productImage,
  reviewPageUrl,
  suggestProducts,
  type ReviewableProduct,
} from '../services/reviewRequests.js';
import { customerName, validateReviewInput } from './reviewController.js';

const MAX_DELAY_DAYS = 14;
const BAD_LINK = 'This review link is invalid or has expired. You can still write a review on the product page.';

const fail = (res: Response, status: number, message: string, field?: string) => {
  res.status(status).json({ success: false, message, ...(field ? { field } : {}) });
};

/** Guests never chose a public name, so only the first name and an initial are shown. */
const guestDisplayName = (fullName: string): string => {
  const [first = '', ...rest] = fullName.trim().split(/\s+/);
  const last = rest.at(-1);
  return `${first}${last ? ` ${[...last][0]?.toUpperCase()}.` : ''}`.slice(0, 60) || 'Customer';
};

const sampleProducts = async (): Promise<ReviewableProduct[]> => {
  const products = await Product.find({ status: 'active' }).sort({ createdAt: -1 }).limit(2);
  return products.map((product) => ({
    id: String(product._id),
    name: String(product.name),
    image: productImage(product),
    reviewed: false,
  }));
};

/** The order a link belongs to, its products and the name shown on reviews. Null when the link is no longer good. */
const openLink = async (token: unknown) => {
  const link = readReviewToken(token);
  if (!link) return null;
  if ('preview' in link) {
    return { order: null, accountId: null, displayName: 'Ravi K.', products: await sampleProducts() };
  }
  const order = await Order.findOne({ orderId: link.orderId, ...DELIVERED });
  if (!order) return null;
  const accountId = orderAccountId(order);
  const account = accountId ? await User.findById(accountId) : null;
  return {
    order,
    accountId: account ? accountId : null,
    displayName: account ? customerName(account) : guestDisplayName(order.customerName),
    products: await reviewableProducts(order),
  };
};

/* ------------------------------------------------------- buyer, no login */

/** GET /api/review-requests/order?token=... */
export const getOrderToReview = async (req: Request, res: Response): Promise<void> => {
  const opened = await openLink(req.query.token);
  if (!opened) return fail(res, 404, BAD_LINK);
  res.json({
    success: true,
    preview: !opened.order,
    displayName: opened.displayName,
    products: opened.products,
  });
};

/** POST /api/review-requests/order { token, productId, rating, title, comment } - waits for admin approval. */
export const submitOrderReview = async (req: Request, res: Response): Promise<void> => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const opened = await openLink(body.token);
  if (!opened) return fail(res, 404, BAD_LINK);
  const product = opened.products.find((item) => item.id === body.productId);
  if (!product) return fail(res, 400, 'This product cannot be reviewed right now.');
  if (product.reviewed) return fail(res, 409, 'You have already reviewed this product. Thank you!');
  const parsed = validateReviewInput(body);
  if (!parsed.ok) return fail(res, 400, parsed.message, parsed.field);

  if (opened.order) {
    try {
      await Review.create({
        product: product.id,
        user: opened.accountId,
        createdBy: null,
        displayName: opened.displayName,
        ...parsed.value,
        status: 'pending',
        isAdminCreated: false,
        verifiedPurchase: true,
        orderRef: opened.order.orderId,
      });
    } catch (error) {
      if ((error as { code?: number }).code === 11000) {
        return fail(res, 409, 'You have already reviewed this product. Thank you!');
      }
      throw error;
    }
  }
  res.status(201).json({ success: true });
};

/** POST /api/review-requests/stop { token } - no more review emails to this buyer. */
export const stopReviewRequests = async (req: Request, res: Response): Promise<void> => {
  const link = readReviewToken(req.body?.token);
  if (!link) return fail(res, 404, 'This link is invalid or has expired.');
  if ('orderId' in link) await Order.updateOne({ orderId: link.orderId }, { $set: { reviewEmailsOff: true } });
  res.json({ success: true });
};

/* ------------------------------------------------------------------ admin */

const sampleEmail = async (name: string) => {
  const products = await sampleProducts();
  return {
    name,
    products,
    suggestions: await suggestProducts(products.map((product) => product.id)),
    reviewUrl: reviewPageUrl(createReviewToken({ preview: true })),
  };
};

const sendSettings = async (res: Response) => {
  const settings = await ReviewRequestSettings.findOne({});
  const [waiting, sent] = await Promise.all([
    countWaitingOrders(),
    Order.countDocuments({ reviewRequestSentAt: { $exists: true } }),
  ]);
  const email = templates.reviewRequest(await sampleEmail('Ravi Kumar'));
  res.json({
    success: true,
    isActive: settings?.isActive ?? false,
    delayDays: settings?.delayDays ?? DEFAULT_DELAY_DAYS,
    waiting,
    sent,
    email,
  });
};

export const getReviewRequestSettings = async (_req: Request, res: Response): Promise<void> => sendSettings(res);

export const updateReviewRequestSettings = async (req: Request, res: Response): Promise<void> => {
  const isActive = req.body?.isActive === true;
  const delayDays = Number(req.body?.delayDays);
  if (!Number.isInteger(delayDays) || delayDays < 1 || delayDays > MAX_DELAY_DAYS) {
    return fail(res, 400, `Choose between 1 and ${MAX_DELAY_DAYS} days.`);
  }
  const settings = (await ReviewRequestSettings.findOne({})) ?? new ReviewRequestSettings({});
  settings.isActive = isActive;
  settings.delayDays = delayDays;
  if (isActive && !settings.startedAt) settings.startedAt = new Date();
  await settings.save();
  await sendSettings(res);
};

/** POST /api/review-requests/test - sends the sample email to the signed-in admin only. */
export const sendTestReviewRequest = async (req: AuthRequest, res: Response): Promise<void> => {
  const admin = req.user!;
  const sent = await sendReviewRequestEmail({ email: admin.email, ...(await sampleEmail(admin.name)) });
  if (!sent) return fail(res, 502, 'The email could not be sent. Check the email (Brevo) settings.');
  res.json({ success: true, message: `Test email sent to ${admin.email}` });
};
