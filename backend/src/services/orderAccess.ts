import { createHash, randomBytes } from 'node:crypto';
import { config } from '../config/index.js';
import Order, { type IOrder } from '../models/Order.js';
import type { IUser } from '../models/User.js';
import type { EmailOrder } from './emailTemplates.js';

/** Keep only the most recent guest tokens per order (browser + each email sent). */
const MAX_GUEST_TOKENS = 25;
const GUEST_TOKEN_PATTERN = /^[A-Za-z0-9_-]{32,128}$/;

const siteUrl = () => config.frontendUrl.replace(/\/$/, '');

export const hashGuestToken = (raw: string): string => createHash('sha256').update(raw).digest('hex');

/** Creates a new random guest access token. Only the hash is ever stored. */
export const createGuestToken = (): { raw: string; hash: string } => {
  const raw = randomBytes(32).toString('base64url');
  return { raw, hash: hashGuestToken(raw) };
};

/** Issues a fresh token for an existing order (stores its hash) and returns the raw token. */
export const issueGuestToken = async (orderObjectId: any): Promise<string> => {
  const { raw, hash } = createGuestToken();
  await Order.updateOne(
    { _id: orderObjectId },
    { $push: { guestAccessTokenHashes: { $each: [hash], $slice: -MAX_GUEST_TOKENS } } }
  );
  return raw;
};

/** True when `raw` is one of this order's guest access tokens. */
export const guestTokenMatches = async (orderId: string, raw: unknown): Promise<boolean> => {
  if (typeof raw !== 'string' || !GUEST_TOKEN_PATTERN.test(raw)) return false;
  const found = await Order.exists({ orderId, guestAccessTokenHashes: hashGuestToken(raw) });
  return Boolean(found);
};

export const isAdminUser = (user?: IUser | null): boolean =>
  user?.role === 'admin' || user?.role === 'superadmin';

/**
 * Orders a signed-in user may see. Orders stored under their id always count. Matching by email only is
 * allowed for non-guest (legacy / admin-entered) orders, or for any order when the email is proven (Google).
 * Guest-checkout orders under an unverified email must be claimed first (see claim-orders flow).
 */
export const userOrdersFilter = (user: IUser): Record<string, unknown> => {
  const email = user.email.toLowerCase();
  const emailVerified = user.authProvider === 'google';
  return {
    $or: [
      { userId: user._id.toString() },
      emailVerified ? { customerEmail: email } : { customerEmail: email, isGuest: { $ne: true } },
    ],
  };
};

export const userOwnsOrder = (user: IUser | undefined | null, order: IOrder): boolean => {
  if (!user) return false;
  if (order.userId === user._id.toString()) return true;
  const emailMatch = order.customerEmail.toLowerCase() === user.email.toLowerCase();
  if (!emailMatch) return false;
  return user.authProvider === 'google' || !order.isGuest;
};

/** Order belongs to no real account (guest checkout or legacy 'guest_user'). */
export const isGuestStyleOrder = (order: Pick<IOrder, 'isGuest' | 'userId'>): boolean =>
  Boolean(order.isGuest) || !/^[0-9a-fA-F]{24}$/.test(String(order.userId || ''));

export const guestOrderUrl = (orderId: string, rawToken: string): string =>
  `${siteUrl()}/order/${encodeURIComponent(orderId)}?token=${encodeURIComponent(rawToken)}`;

/**
 * Email payload for an order, with the right "view / download" link:
 * guest orders get a fresh secret link that works without login, account orders link to My Orders.
 */
export const emailOrderFor = async (order: IOrder): Promise<EmailOrder> => {
  const data = (typeof (order as any).toObject === 'function' ? order.toObject() : order) as any;
  delete data.guestAccessTokenHashes;
  const orderUrl = isGuestStyleOrder(order)
    ? guestOrderUrl(order.orderId, await issueGuestToken(order._id))
    : `${siteUrl()}/account/orders`;
  return { ...data, orderUrl };
};
