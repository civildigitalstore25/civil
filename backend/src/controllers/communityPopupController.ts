import type { Request, Response } from 'express';
import Coupon from '../models/Coupon.js';
import CommunityPopup from '../models/CommunityPopup.js';

/** Group and community invites (chat.whatsapp.com/CODE) or channels (whatsapp.com/channel/CODE), nothing else. */
const cleanInviteUrl = (value: unknown): string | null => {
  const text = String(value ?? '').trim();
  if (!text) return '';
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname.replace(/\/+$/, '');
    if (host === 'chat.whatsapp.com' && /^\/(invite\/)?[\w-]{10,}$/.test(path)) return `https://chat.whatsapp.com${path}`;
    if (host === 'whatsapp.com' && /^\/channel\/[\w-]{10,}$/.test(path)) return `https://whatsapp.com${path}`;
  } catch {
    // Not a web address.
  }
  return null;
};

/** Used until an admin saves the popup for the first time. */
const FIRST_SETTINGS = {
  inviteUrl: 'https://chat.whatsapp.com/JFuaceE7Zev5nowtMoGkkj',
  couponCode: '2027',
  isActive: true,
};

const readSettings = async () => (await CommunityPopup.findOne({})) ?? FIRST_SETTINGS;

/** The coupon's discount, only while the checkout would accept it. */
const readOffer = async (code: string) => {
  if (!code) return null;
  const coupon = await Coupon.findOne({ code });
  const now = new Date();
  if (
    !coupon ||
    coupon.status !== 'active' ||
    now < new Date(coupon.validFrom) ||
    now > new Date(coupon.validTo) ||
    coupon.usageCount >= coupon.usageLimit
  ) {
    return null;
  }
  return {
    code: coupon.code,
    discount: coupon.discountType === 'percentage' ? `${coupon.discountValue}%` : `₹${coupon.discountValue}`,
    selectedProductsOnly: coupon.applicableProducts.length > 0,
  };
};

export const getCommunityPopup = async (_req: Request, res: Response): Promise<void> => {
  const popup = await readSettings();
  if (!popup.isActive || !popup.inviteUrl) {
    res.json({ success: true, inviteUrl: '', offer: null });
    return;
  }
  res.json({ success: true, inviteUrl: popup.inviteUrl, offer: await readOffer(popup.couponCode) });
};

export const getCommunityPopupSettings = async (_req: Request, res: Response): Promise<void> => {
  const { inviteUrl, couponCode, isActive } = await readSettings();
  res.json({ success: true, inviteUrl, couponCode, isActive, offer: await readOffer(couponCode) });
};

export const updateCommunityPopup = async (req: Request, res: Response): Promise<void> => {
  const inviteUrl = cleanInviteUrl(req.body?.inviteUrl);
  const couponCode = String(req.body?.couponCode ?? '').trim().toUpperCase();
  const isActive = req.body?.isActive === true;
  if (inviteUrl === null) {
    res.status(400).json({
      success: false,
      message: 'Enter a WhatsApp invite link, such as https://chat.whatsapp.com/... or https://whatsapp.com/channel/...',
    });
    return;
  }
  if (isActive && !inviteUrl) {
    res.status(400).json({ success: false, message: 'Add your invite link before you turn the popup on.' });
    return;
  }
  if (couponCode && !(await Coupon.findOne({ code: couponCode }))) {
    res.status(400).json({
      success: false,
      message: `There is no coupon "${couponCode}". Add it in Coupon Management first.`,
    });
    return;
  }
  const popup = await CommunityPopup.findOne({});
  if (popup) {
    popup.inviteUrl = inviteUrl;
    popup.couponCode = couponCode;
    popup.isActive = isActive;
    await popup.save();
  } else {
    await CommunityPopup.create({ inviteUrl, couponCode, isActive });
  }
  res.json({ success: true, inviteUrl, couponCode, isActive, offer: await readOffer(couponCode) });
};
