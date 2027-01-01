import type { Request, Response } from 'express';
import { isValidObjectId } from '../db/odm.js';
import Product from '../models/Product.js';
import Subscriber from '../models/Subscriber.js';

const EMAIL_PATTERN = /^[^\s@<>"(),;:]+@[^\s@<>"(),;:]+\.[^\s@<>"(),;:]{2,}$/;
const MAX_EMAIL_LENGTH = 150;

/** POST /api/subscribers { email, productId } - the answer never says whether the address was already saved. */
export const subscribe = async (req: Request, res: Response): Promise<void> => {
  const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
  if (email.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(email)) {
    res.status(400).json({ success: false, message: 'Enter a valid email address, such as name@example.com.' });
    return;
  }
  const productId = req.body?.productId;
  const product = isValidObjectId(productId) ? await Product.findById(productId) : null;
  try {
    await Subscriber.create({
      email,
      productName: product ? String(product.name) : '',
      productSlug: product ? String(product.slug ?? '') : '',
    });
  } catch (error) {
    // Already on the list: keep the first signup.
    if ((error as { code?: number }).code !== 11000) throw error;
  }
  res.status(201).json({ success: true });
};

/** GET /api/subscribers - admin list, newest first. */
export const listSubscribers = async (_req: Request, res: Response): Promise<void> => {
  const subscribers = await Subscriber.find({}).sort({ createdAt: -1 });
  res.json({
    success: true,
    subscribers: subscribers.map(({ _id, email, productName, productSlug, createdAt }) => ({
      id: String(_id),
      email,
      productName,
      productSlug,
      createdAt,
    })),
  });
};

/** DELETE /api/subscribers/:id - for people who ask to be taken off the list. */
export const removeSubscriber = async (req: Request, res: Response): Promise<void> => {
  const removed = isValidObjectId(req.params.id) ? await Subscriber.findByIdAndDelete(req.params.id) : null;
  if (!removed) {
    res.status(404).json({ success: false, message: 'This email is no longer on the list.' });
    return;
  }
  res.json({ success: true });
};
