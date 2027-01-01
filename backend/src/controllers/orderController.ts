import type { Response } from 'express';
import { type AuthRequest } from '../middlewares/authMiddleware.js';
import Order, { type OrderStatus } from '../models/Order.js';
import Product from '../models/Product.js';
import jwt from 'jsonwebtoken';
import { config } from '../config/index.js';
import User from '../models/User.js';
import { refreshVerifiedPurchases, refreshVerifiedPurchasesForUser } from '../services/verifiedPurchase.js';
import {
  sendClaimOrdersEmail,
  sendOrderAccessLinkEmail,
  sendOrderStatusEmail,
  statusEmailKind,
} from '../services/emailService.js';
import { syncOrderCoupons } from '../services/salesOffers.js';
import {
  emailOrderFor,
  guestTokenMatches,
  isAdminUser,
  userOrdersFilter,
  userOwnsOrder,
} from '../services/orderAccess.js';

const CLAIM_PURPOSE = 'claim-orders';
const ORDER_ID_PATTERN = /^[A-Za-z0-9_-]{3,63}$/;

const sanitizeOrderItem = (item: any, isAdmin: boolean) => {
  const obj = typeof item.toObject === 'function' ? item.toObject() : { ...item };
  if (!isAdmin) {
    delete obj.driveLink;
  }
  obj.hasDownload = Boolean(item.driveLink);
  return obj;
};

const sanitizeOrder = (order: any, isAdmin = false) => {
  if (!order) return null;
  const obj = typeof order.toObject === 'function' ? order.toObject() : { ...order };
  delete obj.guestAccessTokenHashes;
  obj.items = (obj.items || []).map((item: any) => sanitizeOrderItem(item, isAdmin));
  return obj;
};

export const createOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const {
      id: customId,
      orderId: incomingOrderId,
      customerName,
      customerEmail,
      customerPhone,
      shippingAddress,
      items,
      subtotal,
      gst,
      totalAmount,
      paymentMethod,
    } = req.body;

    if (!customerEmail || !customerName) {
      res.status(400).json({ success: false, message: 'Customer name and email are required' });
      return;
    }

    if (!Array.isArray(items) || items.length === 0) {
      res.status(400).json({ success: false, message: 'Order must contain at least one item' });
      return;
    }

    const orderId =
      String(incomingOrderId || customId || '').trim() ||
      `ORD-${Date.now().toString(36).toUpperCase()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Check if order already exists in database
    const existing = await Order.findOne({ orderId });
    if (existing) {
      res.status(200).json({
        success: true,
        order: sanitizeOrder(existing, false),
      });
      return;
    }

    // Attach driveLink securely from the product catalogue to each ordered item snapshot
    const enrichedItems = await Promise.all(
      items.map(async (item: any) => {
        let driveLink = item.driveLink || '';
        let foundProductId = String(item.productId || item.id || '');

        if (!driveLink && foundProductId) {
          let product: any = null;
          if (/^[0-9a-fA-F]{24}$/.test(foundProductId)) {
            product = await Product.findById(foundProductId).select('driveLink');
          }
          if (!product) {
            product = await Product.findOne({ slug: foundProductId }).select('driveLink');
          }
          if (!product && item.title) {
            product = await Product.findOne({ name: item.title }).select('driveLink');
          }
          if (product?.driveLink) {
            driveLink = product.driveLink;
          }
          if (product?._id) {
            foundProductId = product._id.toString();
          }
        }

        return {
          productId: foundProductId,
          title: String(item.title || item.name || 'Digital Product'),
          price: Number(item.price) || 0,
          quantity: Number(item.quantity) || 1,
          image: item.image || item.imageUrl || '',
          fileFormat: item.fileFormat || item.format || 'ZIP Download',
          driveLink,
        };
      })
    );

    const userId = req.user?._id?.toString() || req.body.userId || 'guest_user';

    const newOrder = await Order.create({
      orderId,
      userId,
      customerName: customerName.trim(),
      customerEmail: customerEmail.trim().toLowerCase(),
      customerPhone: (customerPhone || '').trim(),
      shippingAddress: (shippingAddress || '').trim(),
      items: enrichedItems,
      subtotal: Number(subtotal) || 0,
      gst: Number(gst) || 0,
      totalAmount: Number(totalAmount) || 0,
      // Admin-only manual entry. Never trust client input for payment state: real paid orders
      // are only created by the PhonePe flow (/api/payments). Admin can move it on via PATCH /:id/status.
      status: 'Pending',
      paymentMethod: paymentMethod || 'Manual (admin)',
      paymentStatus: 'Pending',
    });

    res.status(201).json({
      success: true,
      order: sanitizeOrder(newOrder, false),
    });
  } catch (error: any) {
    console.error('Error creating order:', error);
    res.status(500).json({
      success: false,
      message: error.message || 'Failed to create order',
      error,
    });
  }
};

export const getMyOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }

    const orders = await Order.find(userOrdersFilter(user)).sort({ createdAt: -1 });

    res.json({
      success: true,
      orders: orders.map((o) => sanitizeOrder(o, false)),
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user orders',
      error: error.message,
    });
  }
};

export const getOrderById = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const idOrOrderId = String(req.params.id || '').trim();
    if (!idOrOrderId) {
      res.status(400).json({ success: false, message: 'Order ID is required' });
      return;
    }

    const isMongoId = /^[0-9a-fA-F]{24}$/.test(idOrOrderId);
    const filter: Record<string, any> = isMongoId
      ? { $or: [{ orderId: idOrOrderId }, { _id: idOrOrderId }] }
      : { orderId: idOrOrderId };

    const order = await Order.findOne(filter);

    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }

    const isAdmin = isAdminUser(req.user);
    const isOwner = userOwnsOrder(req.user, order);

    if (!isAdmin && !isOwner) {
      res.status(403).json({ success: false, message: 'Access denied to this order' });
      return;
    }

    res.json({
      success: true,
      order: sanitizeOrder(order, isAdmin),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to fetch order', error: error.message });
  }
};

export const getAdminOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const { search, status, page = 1, limit = 100 } = req.query;
    const filter: Record<string, any> = {};

    if (search) {
      const searchRegex = new RegExp(String(search), 'i');
      filter.$or = [
        { orderId: searchRegex },
        { customerName: searchRegex },
        { customerEmail: searchRegex },
        { customerPhone: searchRegex },
      ];
    }

    if (status && status !== 'All') {
      filter.status = status;
    }

    const skip = (Number(page) - 1) * Number(limit);
    const total = await Order.countDocuments(filter);
    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(Number(limit) || 100);

    res.json({
      success: true,
      total,
      page: Number(page),
      limit: Number(limit),
      orders: orders.map((o) => sanitizeOrder(o, true)),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to fetch admin orders', error: error.message });
  }
};

export const updateOrderStatus = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const idOrOrderId = String(req.params.id || '').trim();
    const { status } = req.body;

    const validStatuses: OrderStatus[] = ['Pending', 'Processing', 'Completed', 'Cancelled'];
    if (!validStatuses.includes(status)) {
      res.status(400).json({ success: false, message: 'Invalid order status' });
      return;
    }

    const isMongoId = /^[0-9a-fA-F]{24}$/.test(idOrOrderId);
    const filter: Record<string, any> = isMongoId
      ? { $or: [{ orderId: idOrOrderId }, { _id: idOrOrderId }] }
      : { orderId: idOrOrderId };

    const previous = await Order.findOne(filter).select('status');
    const order = await Order.findOneAndUpdate(
      filter,
      { status },
      { returnDocument: 'after' }
    );

    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }

    // A cancelled order no longer proves a purchase; a reopened one does again.
    if (previous?.status !== order.status) {
      await refreshVerifiedPurchases(order);
      await syncOrderCoupons(order);
    }

    // Notify the customer only when the status really changed. Email errors are logged, never fatal.
    const kind = previous ? statusEmailKind(previous.status, order.status) : null;
    if (kind) {
      void emailOrderFor(order)
        .then((data) => sendOrderStatusEmail(data, kind))
        .catch((error) => console.error('[email] status email failed:', error));
    }

    res.json({
      success: true,
      message: 'Order status updated successfully',
      order: sanitizeOrder(order, true),
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to update order status', error: error.message });
  }
};

/** Public social-proof feed: first name + first line item only (no PII / drive links). */
export const getRecentPurchases = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const rawLimit = Number(req.query.limit);
    const limit = Number.isFinite(rawLimit) ? Math.min(Math.max(Math.floor(rawLimit), 1), 24) : 12;

    const orders = await Order.find({
      paymentStatus: 'Paid',
      status: { $ne: 'Cancelled' },
      'items.0': { $exists: true },
    })
      .sort({ paidAt: -1, createdAt: -1 })
      .limit(limit)
      .select('customerName items paidAt createdAt')
      .lean();

    // Older orders can hold "productId::plan". Only products still on sale get a slug to link to.
    const baseProductId = (value: unknown) => String(value || '').split('::')[0] || '';
    const productIds = [...new Set(orders.map((order) => baseProductId(order.items?.[0]?.productId)))].filter((id) =>
      /^[0-9a-fA-F]{24}$/.test(id),
    );
    const products = productIds.length
      ? await Product.find({ _id: { $in: productIds }, status: 'active' }).select('slug').lean()
      : [];
    const slugById = new Map(products.map((product) => [String(product._id), String(product.slug || '')]));

    const purchases = orders
      .map((order) => {
        const item = order.items?.[0];
        if (!item?.title) return null;
        const firstName = String(order.customerName || '')
          .trim()
          .split(/\s+/)[0];
        if (!firstName) return null;
        return {
          buyerName: firstName,
          productTitle: String(item.title),
          productImage: String(item.image || ''),
          productId: String(item.productId || ''),
          productSlug: slugById.get(baseProductId(item.productId)) || '',
          purchasedAt: (order.paidAt || order.createdAt)?.toISOString?.() || order.createdAt,
        };
      })
      .filter(Boolean);

    res.json({ success: true, purchases });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to load recent purchases', error: error.message });
  }
};

const TOP_PRODUCTS_TTL_MS = 10 * 60 * 1000;
let topProductsCache: { slugs: string[]; loadedAt: number } | null = null;

/**
 * GET /api/orders/top-products - slugs of products on sale, highest paid sales value first.
 * Only the order is public: no amounts or counts. Free orders and cancelled orders do not count.
 */
export const getTopProducts = async (_req: AuthRequest, res: Response): Promise<void> => {
  try {
    if (!topProductsCache || Date.now() - topProductsCache.loadedAt > TOP_PRODUCTS_TTL_MS) {
      const orders = await Order.find({ paymentStatus: 'Paid', status: { $ne: 'Cancelled' } })
        .select('items')
        .lean();
      const salesById = new Map<string, number>();
      for (const order of orders) {
        for (const item of order.items ?? []) {
          // Order lines can hold "productId::plan".
          const id = String(item.productId || '').split('::')[0] || '';
          const sales = Number(item.price) * Number(item.quantity);
          if (/^[0-9a-fA-F]{24}$/.test(id) && sales > 0) salesById.set(id, (salesById.get(id) ?? 0) + sales);
        }
      }
      const products = salesById.size
        ? await Product.find({ _id: { $in: [...salesById.keys()] }, status: 'active' }).select('slug').lean()
        : [];
      const slugs = products
        .sort((a, b) => (salesById.get(String(b._id)) ?? 0) - (salesById.get(String(a._id)) ?? 0))
        .map((product) => String(product.slug || ''))
        .filter(Boolean);
      topProductsCache = { slugs, loadedAt: Date.now() };
    }
    res.json({ success: true, slugs: topProductsCache.slugs });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to load top products', error: error.message });
  }
};

/** GET /api/orders/guest/:orderId?token=... - a guest views their order with the secret link (no login). */
export const getGuestOrder = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const orderId = String(req.params.orderId || '').trim();
    if (!ORDER_ID_PATTERN.test(orderId) || !(await guestTokenMatches(orderId, req.query.token))) {
      res.status(404).json({ success: false, message: 'This order link is invalid. Please use the link from your order email.' });
      return;
    }
    const order = await Order.findOne({ orderId });
    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }
    res.json({ success: true, order: sanitizeOrder(order, false) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to fetch order', error: error.message });
  }
};

/**
 * POST /api/orders/claim/request - signed-in user asks to add guest orders placed with their email.
 * We email a signed link to that address, so only the real owner of the inbox can claim them.
 */
export const requestClaimOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const user = req.user;
    if (!user) {
      res.status(401).json({ success: false, message: 'Authentication required' });
      return;
    }
    const email = user.email.toLowerCase();
    const generic = `If there are guest orders placed with ${email}, we have emailed you a link to add them to your account.`;
    const pending = await Order.countDocuments({ customerEmail: email, isGuest: true, userId: { $ne: user._id.toString() } });
    if (pending === 0) {
      res.json({ success: true, message: generic });
      return;
    }
    const token = jwt.sign({ purpose: CLAIM_PURPOSE, uid: user._id.toString(), email }, config.jwtSecret, {
      expiresIn: '24h',
    });
    const claimUrl = `${config.frontendUrl.replace(/\/$/, '')}/claim-orders?token=${encodeURIComponent(token)}`;
    await sendClaimOrdersEmail({ email, name: user.name }, claimUrl);
    res.json({ success: true, message: generic });
  } catch (error: any) {
    console.error('Claim orders request failed:', error);
    res.status(500).json({ success: false, message: 'Could not send the email right now. Please try again later.' });
  }
};

/** POST /api/orders/claim/confirm { token } - link from the claim email; attaches the guest orders. */
export const confirmClaimOrders = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    let payload: { purpose?: string; uid?: string; email?: string };
    try {
      payload = jwt.verify(String(req.body?.token || ''), config.jwtSecret) as typeof payload;
    } catch {
      res.status(400).json({ success: false, message: 'This link has expired or is invalid. Please request a new one from My Orders.' });
      return;
    }
    if (payload.purpose !== CLAIM_PURPOSE || !payload.uid || !payload.email) {
      res.status(400).json({ success: false, message: 'This link is invalid.' });
      return;
    }
    const user = await User.findById(payload.uid).select('_id email');
    if (!user || user.email.toLowerCase() !== payload.email) {
      res.status(400).json({ success: false, message: 'This link is no longer valid for your account.' });
      return;
    }
    const result = await Order.updateMany(
      { customerEmail: payload.email, isGuest: true, userId: { $ne: user._id.toString() } },
      { $set: { userId: user._id.toString() } }
    );
    if (result.modifiedCount) await refreshVerifiedPurchasesForUser(user._id.toString());
    res.json({ success: true, linked: result.modifiedCount });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to link orders', error: error.message });
  }
};

/** POST /api/orders/:id/resend-access - admin re-sends the customer a working view / download link. */
export const resendOrderAccess = async (req: AuthRequest, res: Response): Promise<void> => {
  try {
    const idOrOrderId = String(req.params.id || '').trim();
    const isMongoId = /^[0-9a-fA-F]{24}$/.test(idOrOrderId);
    const order = await Order.findOne(
      isMongoId ? { $or: [{ orderId: idOrOrderId }, { _id: idOrOrderId }] } : { orderId: idOrOrderId }
    );
    if (!order) {
      res.status(404).json({ success: false, message: 'Order not found' });
      return;
    }
    if (order.paymentStatus !== 'Paid' || order.status === 'Cancelled') {
      res.status(400).json({ success: false, message: 'Only paid, active orders have downloads to send.' });
      return;
    }
    const sent = await sendOrderAccessLinkEmail(await emailOrderFor(order));
    if (!sent) {
      res.status(502).json({ success: false, message: 'The email could not be sent. Check the email (Brevo) settings.' });
      return;
    }
    res.json({ success: true, message: `Download link sent to ${order.customerEmail}` });
  } catch (error: any) {
    res.status(500).json({ success: false, message: 'Failed to resend link', error: error.message });
  }
};
