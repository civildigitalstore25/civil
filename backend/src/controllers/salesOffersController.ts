import type { Request, Response } from 'express';
import type { AuthRequest } from '../middlewares/authMiddleware.js';
import Coupon from '../models/Coupon.js';
import Order from '../models/Order.js';
import Product from '../models/Product.js';
import Referral from '../models/Referral.js';
import SalesOfferSettings from '../models/SalesOfferSettings.js';
import { quoteReferral, readOfferSettings, referralFor, referralUrl, type OfferSettings } from '../services/salesOffers.js';

/** GET /api/sales-offers - what shoppers may know. */
export const getSalesOffers = async (_req: Request, res: Response): Promise<void> => {
  const settings = await readOfferSettings();
  res.json({
    success: true,
    addOn: settings.addOnActive ? { productId: settings.addOnProductId } : null,
    referral: settings.referralActive
      ? { friendPercent: settings.friendPercent, rewardPercent: settings.rewardPercent }
      : null,
  });
};

/** GET /api/sales-offers/friend/:code - is this friend link real, and what does it give? */
export const checkFriendCode = async (req: Request, res: Response): Promise<void> => {
  const quote = await quoteReferral(String(req.params.code || ''), {});
  res.json({ success: true, percent: quote && 'percent' in quote ? quote.percent : null });
};

/** GET /api/sales-offers/mine - the signed-in customer's link and the coupons they have earned. */
export const getMyReferral = async (req: AuthRequest, res: Response): Promise<void> => {
  const user = req.user!;
  const settings = await readOfferSettings();
  const referral = await referralFor(user.email, user.name);
  // Anyone can sign up with any email, so coupons are listed only once the address is proven.
  const proven = user.authProvider === 'google';
  const rewards = proven ? await Coupon.find({ source: 'referral', ownerEmail: referral.email }).sort({ createdAt: -1 }) : [];
  const friends = await Order.countDocuments({
    couponCode: referral.code, paymentStatus: 'Paid', status: { $ne: 'Cancelled' }, totalAmount: { $gt: 0 },
  });
  const now = new Date();
  res.json({
    success: true,
    active: settings.referralActive,
    url: referralUrl(referral.code),
    friendPercent: settings.friendPercent,
    rewardPercent: settings.rewardPercent,
    friends,
    rewards: rewards.map((coupon) => ({
      code: coupon.code,
      percent: coupon.discountValue,
      validTo: coupon.validTo,
      state: coupon.usageCount >= coupon.usageLimit ? 'used' : coupon.status !== 'active' || coupon.validTo < now ? 'expired' : 'ready',
    })),
  });
};

const settingsReply = async () => {
  const [settings, nextGiven, nextUsed, links, friendOrders, rewardsGiven, rewardsUsed] = await Promise.all([
    readOfferSettings(),
    Coupon.countDocuments({ source: 'next-order' }),
    Coupon.countDocuments({ source: 'next-order', usageCount: { $gte: 1 } }),
    Referral.countDocuments({}),
    Order.countDocuments({ couponCode: { $regex: '^FRIEND-' }, paymentStatus: 'Paid', status: { $ne: 'Cancelled' } }),
    Coupon.countDocuments({ source: 'referral' }),
    Coupon.countDocuments({ source: 'referral', usageCount: { $gte: 1 } }),
  ]);
  return { success: true, settings, results: { nextGiven, nextUsed, links, friendOrders, rewardsGiven, rewardsUsed } };
};

/** GET /api/sales-offers/manage */
export const getSalesOfferSettings = async (_req: Request, res: Response): Promise<void> => {
  res.json(await settingsReply());
};

/** PUT /api/sales-offers */
export const updateSalesOfferSettings = async (req: Request, res: Response): Promise<void> => {
  const body = req.body ?? {};
  const limits: Array<[keyof OfferSettings, string, number]> = [
    ['nextOrderPercent', 'The next order discount', 90],
    ['friendPercent', 'The discount for the friend', 90],
    ['rewardPercent', 'The discount for your customer', 90],
    ['nextOrderDays', 'The number of days', 365],
  ];
  for (const [key, label, max] of limits) {
    if (!Number.isInteger(body[key]) || body[key] < 1 || body[key] > max) {
      res.status(400).json({ success: false, message: `${label} must be a whole number from 1 to ${max}.` });
      return;
    }
  }
  const addOnProductId = String(body.addOnProductId ?? '').trim();
  if (addOnProductId) {
    const product = /^[0-9a-fA-F]{24}$/.test(addOnProductId) ? await Product.findById(addOnProductId) : null;
    if (!product || product.status !== 'active') {
      res.status(400).json({ success: false, message: 'Choose a product that is on sale.' });
      return;
    }
  }
  const settings: OfferSettings = {
    addOnActive: body.addOnActive === true,
    addOnProductId,
    nextOrderActive: body.nextOrderActive === true,
    nextOrderPercent: body.nextOrderPercent,
    nextOrderDays: body.nextOrderDays,
    referralActive: body.referralActive === true,
    friendPercent: body.friendPercent,
    rewardPercent: body.rewardPercent,
  };
  const saved = await SalesOfferSettings.findOne({});
  if (saved) await SalesOfferSettings.updateOne({ _id: saved._id }, { $set: settings });
  else await SalesOfferSettings.create(settings);
  res.json(await settingsReply());
};
