import type { IOrderItem } from '../models/Order.js';
import Product from '../models/Product.js';
import googleDriveService from './googleDriveService.js';

/** The product's file link today: the one saved with the order, else the one on the product now. */
export const findItemDriveLink = async (item: Pick<IOrderItem, 'driveLink' | 'productId' | 'title'>): Promise<string> => {
  if (item.driveLink) return item.driveLink;
  let prod: any = null;
  if (/^[0-9a-fA-F]{24}$/.test(item.productId)) {
    prod = await Product.findById(item.productId).select('driveLink');
  }
  if (!prod) prod = await Product.findOne({ slug: item.productId }).select('driveLink');
  if (!prod && item.title) prod = await Product.findOne({ name: item.title }).select('driveLink');
  return prod?.driveLink || '';
};

/** True when a download of this item can start, by the same lookup the download itself uses. */
export const itemHasFile = async (item: Pick<IOrderItem, 'driveLink' | 'productId' | 'title'>): Promise<boolean> =>
  Boolean(googleDriveService.extractFileId(await findItemDriveLink(item)));
