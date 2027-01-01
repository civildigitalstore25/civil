import type { Request, Response } from 'express';
import BannerProducts, { type IBannerPick } from '../models/BannerProducts.js';
import Product from '../models/Product.js';

const MAX_PICKS = 6;
const MAX_LABEL_LENGTH = 40;

const present = (picks: IBannerPick[]) => picks.map(({ productId, label }) => ({ productId, label: label || '' }));

/** GET /api/banners/products - the admin's picks in order; an empty list means "follow the best sellers". */
export const getBannerProducts = async (_req: Request, res: Response): Promise<void> => {
  const row = await BannerProducts.findOne({});
  res.json({ success: true, picks: present(row?.picks ?? []) });
};

/** PUT /api/banners/products { picks } - replaces the whole list. */
export const updateBannerProducts = async (req: Request, res: Response): Promise<void> => {
  const reject = (message: string) => {
    res.status(400).json({ success: false, message });
  };
  if (!Array.isArray(req.body?.picks)) return reject('Send the list of products.');
  const picks: IBannerPick[] = req.body.picks.map((pick: Partial<IBannerPick> | null) => ({
    productId: String(pick?.productId ?? '').trim(),
    label: String(pick?.label ?? '').trim(),
  }));
  const ids = picks.map((pick) => pick.productId);
  if (picks.length > MAX_PICKS) return reject(`Choose up to ${MAX_PICKS} products.`);
  if (new Set(ids).size !== ids.length) return reject('Each product can be added only once.');
  if (picks.some((pick) => pick.label.length > MAX_LABEL_LENGTH)) {
    return reject(`Keep the button text under ${MAX_LABEL_LENGTH + 1} letters.`);
  }
  if (ids.some((id) => !/^[0-9a-fA-F]{24}$/.test(id))) return reject('One of these products was not found.');
  if (ids.length > 0) {
    const found = await Product.find({ _id: { $in: ids } }).select('slug').lean();
    if (found.length !== ids.length) return reject('One of these products was not found.');
  }

  const row = await BannerProducts.findOne({});
  if (row) {
    row.picks = picks;
    await row.save();
  } else {
    await BannerProducts.create({ picks });
  }
  res.json({ success: true, picks });
};
