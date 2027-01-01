import Order, { type IOrder } from '../models/Order.js';
import Review from '../models/Review.js';
import User, { type IUser } from '../models/User.js';
import { userOrdersFilter } from './orderAccess.js';

/**
 * Verified purchase = the customer has a paid, non-cancelled order (matched by account id or email,
 * the same way "My Orders" matches) that contains this product. Returns the merchant order id or ''.
 */
export const findPurchaseOrderId = async (user: IUser, productId: string): Promise<string> => {
  const order = await Order.findOne({
    ...userOrdersFilter(user),
    paymentStatus: 'Paid',
    status: { $ne: 'Cancelled' },
    'items.productId': productId,
  })
    .sort({ createdAt: -1 })
    .select('orderId')
    .lean();
  return order?.orderId ? String(order.orderId) : '';
};

const recheckReviews = async (buyer: IUser, extraFilter: Record<string, unknown> = {}): Promise<void> => {
  const reviews = await Review.find({ user: buyer._id, isAdminCreated: false, ...extraFilter });
  for (const review of reviews) {
    const orderRef = await findPurchaseOrderId(buyer, String(review.product));
    if (review.verifiedPurchase === Boolean(orderRef) && (review.orderRef || '') === orderRef) continue;
    await Review.updateOne({ _id: review._id }, { $set: { verifiedPurchase: Boolean(orderRef), orderRef } });
  }
};

/**
 * Re-checks the badge on customer reviews of the products in an order, after that order was paid,
 * cancelled or reopened. Best effort: errors are logged and never reach the order flow.
 */
export const refreshVerifiedPurchases = async (order: Pick<IOrder, 'orderId' | 'items' | 'userId' | 'customerEmail' | 'paymentStatus' | 'status'>): Promise<void> => {
  try {
    // Guest reviews (from the review email) have no account, so they follow their own order.
    await Review.updateMany(
      { user: null, isAdminCreated: false, orderRef: order.orderId },
      { $set: { verifiedPurchase: order.paymentStatus === 'Paid' && order.status !== 'Cancelled' } },
    );
    const productIds = [...new Set(order.items.map((item) => String(item.productId)))].filter((id) =>
      /^[0-9a-fA-F]{24}$/.test(id),
    );
    if (!productIds.length) return;
    const ownerId = String(order.userId || '');
    const buyers = await User.find({
      $or: [
        { email: order.customerEmail.toLowerCase() },
        ...(/^[0-9a-fA-F]{24}$/.test(ownerId) ? [{ _id: ownerId }] : []),
      ],
    });
    for (const buyer of buyers) await recheckReviews(buyer, { product: { $in: productIds } });
  } catch (error) {
    console.error('Verified-purchase refresh failed:', error);
  }
};

/** Gives reviews written as a guest to the account that now owns the order, unless it already reviewed the product. */
const adoptGuestReviews = async (buyer: IUser): Promise<void> => {
  const orders = await Order.find({ userId: buyer._id.toString(), isGuest: true }).select('orderId').lean();
  if (!orders.length) return;
  const reviews = await Review.find({
    user: null,
    isAdminCreated: false,
    orderRef: { $in: orders.map((order) => order.orderId) },
  });
  for (const review of reviews) {
    if (await Review.exists({ user: buyer._id, product: review.product })) continue;
    await Review.updateOne({ _id: review._id }, { $set: { user: buyer._id } });
  }
};

/** Re-checks every review of a customer, after guest orders were linked to their account. Best effort. */
export const refreshVerifiedPurchasesForUser = async (userId: string): Promise<void> => {
  try {
    const buyer = await User.findById(userId);
    if (!buyer) return;
    await adoptGuestReviews(buyer);
    await recheckReviews(buyer);
  } catch (error) {
    console.error('Verified-purchase refresh failed:', error);
  }
};
