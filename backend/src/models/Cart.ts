import { model, type Document, type ObjectId } from '../db/odm.js';

export interface ICartItem {
  id: string;
  productId: string;
  baseProductId: string;
  name: string;
  brand: string;
  category: string;
  license: string;
  image: string;
  format: string;
  fileSize: string;
  price: number;
  oldPrice: number;
  quantity: number;
  instantDownload: boolean;
}

export interface ICart extends Document {
  user: ObjectId;
  items: ICartItem[];
  createdAt: Date;
  updatedAt: Date;
}

export const Cart = model<ICart>({
  name: 'Cart',
  table: 'carts',
  timestamps: true,
  fields: {
    user: { type: 'objectId', ref: 'User', required: true, unique: true },
    items: {
      type: 'subdocs',
      default: () => [],
      fields: {
        id: { type: 'string', required: true, trim: true },
        productId: { type: 'string', required: true, trim: true },
        baseProductId: { type: 'string', default: '', trim: true },
        name: { type: 'string', required: true, trim: true },
        brand: { type: 'string', default: '', trim: true },
        category: { type: 'string', default: '', trim: true },
        license: { type: 'string', default: '', trim: true },
        image: { type: 'string', default: '' },
        format: { type: 'string', default: '' },
        fileSize: { type: 'string', default: '' },
        price: { type: 'number', required: true, default: 0, min: 0 },
        oldPrice: { type: 'number', default: 0, min: 0 },
        quantity: { type: 'number', required: true, default: 1, min: 1 },
        instantDownload: { type: 'boolean', default: true },
      },
    },
  },
});

export default Cart;
