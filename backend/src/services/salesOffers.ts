import { randomInt } from 'node:crypto';
import { config } from '../config/index.js';
import Coupon, { type CouponSource, type ICoupon } from '../models/Coupon.js';
import Order, { type IOrder } from '../models/Order.js';
import Referral, { type IReferral } from '../models/Referral.js';
import SalesOfferSettings from '../models/SalesOfferSettings.js';
import { sendReferralRewardEmail } from './emailService.js';
import type { OrderEmailOffers } from './emailTemplates.js';

const DAY_MS = 24 * 60 * 60 * 1000;
/** Friends' purchases are not predictable, so these last longer than the next-order coupon. */
export const REWARD_DAYS = 90;

/** Used until an admin saves the page for the first time. */
export const FIRST_SETTINGS = {
  addOnActive: true,
  addOnProductId: '',
  nextOrderActive: true,
  nextOrderPercent: 10,
  nextOrderDays: 30,
  referralActive: true,
  friendPercent: 10,
  rewardPercent: 10,
};
export type OfferSettings = typeof FIRST_SETTINGS;

export const readOfferSettings = async (): Promise<OfferSettings> => {
  const saved = await SalesOfferSettings.findOne({});
  if (!saved) return FIRST_SETTINGS;
  return Object.fromEntries(
    Object.keys(FIRST_SETTINGS).map((key) => [key, saved[key as keyof OfferSettings]]),
  ) as OfferSettings;
};

/** No 0/O or 1/I, so a code can be read aloud or typed from a phone. */
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = (prefix: string): string =>
  `${prefix}-${Array.from({ length: 8 }, () => LETTERS[randomInt(LETTERS.length)]).join('')}`;

const isDuplicate = (error: unknown): boolean => (error as { code?: number })?.code === 11000;

/* --------------------------------------------------------- personal coupons */

/** One use, for the buyer named in `ownerEmail`. Asking again for the same order returns the same coupon. */
const couponForOrder = async (
  source: Exclude<CouponSource, ''>,
  orderId: string,
  ownerEmail: string,
  percent: number,
  days: number,
): Promise<ICoupon> => {
  const existing = await Coupon.findOne({ source, orderRef: orderId });
  if (existing) return existing;
  const now = new Date();
  return Coupon.create({
    code: newCode(source === 'next-order' ? 'NEXT' : 'THANKS'),
    name: source === 'next-order' ? 'Next order coupon' : 'Refer a friend reward',
    discountType: 'percentage',
    discountValue: percent,
    validFrom: now,
    validTo: new Date(now.getTime() + days * DAY_MS),
    usageLimit: 1,
    source,
    orderRef: orderId,
    ownerEmail,
  });
};

/** Coupons earned by an order stop working when it is cancelled, and work again when it is reopened. */
export const syncOrderCoupons = async (order: Pick<IOrder, 'orderId' | 'status'>): Promise<void> => {
  await Coupon.updateMany(
    { orderRef: order.orderId, usageCount: 0 },
    { $set: { status: order.status === 'Cancelled' ? 'inactive' : 'active' } },
  );
};

/* ------------------------------------------------------------ refer a friend */

export const referralUrl = (code: string): string =>
  `${config.frontendUrl.replace(/\/$/, '')}/?ref=${encodeURIComponent(code)}`;

/** The customer's own code, made the first time it is needed. */
export const referralFor = async (rawEmail: string, name: string): Promise<IReferral> => {
  const email = rawEmail.trim().toLowerCase();
  for (let attempt = 0; ; attempt += 1) {
    const existing = await Referral.findOne({ email });
    if (existing) return existing;
    try {
      return await Referral.create({ code: newCode('FRIEND'), email, name });
    } catch (error) {
      // Made by another request at the same moment, or the code is taken: look again.
      if (!isDuplicate(error) || attempt >= 3) throw error;
    }
  }
};

export interface Buyer {
  email?: string | undefined;
  userId?: string | undefined;
  phone?: string | undefined;
}

/** Null when `code` is not a friend's code. What is not known about the buyer yet is checked at payment. */
export const quoteReferral = async (code: string, buyer: Buyer): Promise<{ percent: number } | { error: string } | null> => {
  const referral = await Referral.findOne({ code: code.trim().toUpperCase() });
  if (!referral) return null;
  const settings = await readOfferSettings();
  if (!settings.referralActive) return { error: 'This friend discount is no longer available.' };
  const email = buyer.email?.trim().toLowerCase();
  if (email && email === referral.email) return { error: 'You cannot use your own friend link.' };
  const sameBuyer = [
    ...(email ? [{ customerEmail: email }] : []),
    ...(buyer.userId ? [{ userId: buyer.userId }] : []),
    ...(buyer.phone ? [{ customerPhone: buyer.phone }] : []),
  ];
  if (sameBuyer.length && (await Order.exists({ paymentStatus: 'Paid', totalAmount: { $gt: 0 }, $or: sameBuyer }))) {
    return { error: 'The friend discount is for first orders only, so it was not used.' };
  }
  return { percent: settings.friendPercent };
};

/** Thanks the customer whose friend paid for a first order. */
const rewardReferrer = async (order: IOrder, settings: OfferSettings): Promise<void> => {
  if (!order.couponCode || !(order.totalAmount > 0)) return;
  const referral = await Referral.findOne({ code: order.couponCode });
  if (!referral || referral.email === order.customerEmail) return;
  // Two unpaid orders opened with the same link and then both paid are still one friend.
  const earlier = await Order.exists({
    orderId: { $ne: order.orderId },
    customerEmail: order.customerEmail,
    couponCode: referral.code,
    paymentStatus: 'Paid',
  });
  if (earlier) return;
  const coupon = await couponForOrder('referral', order.orderId, referral.email, settings.rewardPercent, REWARD_DAYS);
  if (coupon.emailedAt) return;
  const sent = await sendReferralRewardEmail({
    email: referral.email,
    name: referral.name,
    code: coupon.code,
    percent: coupon.discountValue,
    validTo: coupon.validTo,
  });
  if (sent) await Coupon.updateOne({ _id: coupon._id }, { $set: { emailedAt: new Date() } });
};

/** Runs for every paid order. Returns what the buyer's confirmation email offers. Never throws. */
export const offersForPaidOrder = async (order: IOrder): Promise<OrderEmailOffers> => {
  const offers: OrderEmailOffers = {};
  try {
    const settings = await readOfferSettings();
    if (order.totalAmount > 0) {
      if (settings.nextOrderActive) {
        const coupon = await couponForOrder(
          'next-order', order.orderId, order.customerEmail, settings.nextOrderPercent, settings.nextOrderDays,
        );
        offers.nextOrder = { code: coupon.code, percent: coupon.discountValue, validTo: coupon.validTo };
      }
      if (settings.referralActive) {
        const referral = await referralFor(order.customerEmail, order.customerName);
        offers.referral = {
          url: referralUrl(referral.code),
          friendPercent: settings.friendPercent,
          rewardPercent: settings.rewardPercent,
        };
      }
    }
    await rewardReferrer(order, settings);
  } catch (error) {
    console.error('[offers] could not prepare offers:', error instanceof Error ? error.message : error);
  }
  return offers;
};
