import { model, type Document } from '../db/odm.js';

/** An email address left in the signup box at the bottom of a product page. */
export interface ISubscriber extends Document {
  email: string;
  /** The product page the address was left on, as it was named then. */
  productName: string;
  productSlug: string;
  createdAt: Date;
}

export const Subscriber = model<ISubscriber>({
  name: 'Subscriber',
  table: 'subscribers',
  timestamps: true,
  fields: {
    email: { type: 'string', required: true, unique: true, trim: true, lowercase: true, maxlength: 150 },
    productName: { type: 'string', default: '' },
    productSlug: { type: 'string', default: '' },
  },
});

export default Subscriber;
