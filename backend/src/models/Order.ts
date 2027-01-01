import { model, type Document, type ObjectId } from '../db/odm.js';

export type OrderStatus = 'Pending' | 'Processing' | 'Completed' | 'Cancelled';
export type PaymentStatus = 'Paid' | 'Pending' | 'Failed';

export interface IOrderItem {
  _id?: ObjectId;
  id?: string;
  productId: string;
  title: string;
  price: number;
  quantity: number;
  image?: string;
  fileFormat?: string;
  driveLink?: string; // Private link stored internally
}

export interface IOrder extends Document {
  orderId: string;
  userId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  shippingAddress?: string;
  items: IOrderItem[];
  subtotal: number;
  gst: number;
  totalAmount: number;
  status: OrderStatus;
  paymentMethod: string;
  paymentStatus: PaymentStatus;
  downloadCount: number;
  couponCode?: string;
  couponDiscount?: number;
  amountPaise?: number;
  phonepeOrderId?: string;
  confirmationEmailSent?: boolean;
  paidAt?: Date;
  /** Placed through guest checkout (no signed-in user). Kept even after the order is linked to an account. */
  isGuest?: boolean;
  /** SHA-256 hashes of the secret guest access tokens (raw tokens are only sent to the browser / email). */
  guestAccessTokenHashes?: string[];
  /** When the buyer was emailed to ask for a review. */
  reviewRequestSentAt?: Date | null;
  /** The buyer asked for no more review emails. */
  reviewEmailsOff?: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export const Order = model<IOrder>({
  name: 'Order',
  table: 'orders',
  timestamps: true,
  fields: {
    orderId: { type: 'string', required: true, unique: true },
    userId: { type: 'string', default: 'guest_user', index: true },
    customerName: { type: 'string', required: true, trim: true },
    customerEmail: { type: 'string', required: true, trim: true, lowercase: true, index: true },
    customerPhone: { type: 'string', default: '', trim: true },
    shippingAddress: { type: 'string', default: '' },
    items: {
      type: 'subdocs',
      subId: true,
      default: () => [],
      fields: {
        productId: { type: 'string', required: true },
        title: { type: 'string', required: true },
        price: { type: 'number', required: true, default: 0 },
        quantity: { type: 'number', required: true, default: 1 },
        image: { type: 'string', default: '' },
        fileFormat: { type: 'string', default: 'ZIP Download' },
        driveLink: { type: 'string', default: '' },
      },
    },
    subtotal: { type: 'number', required: true, default: 0 },
    gst: { type: 'number', required: true, default: 0 },
    totalAmount: { type: 'number', required: true, default: 0 },
    status: { type: 'string', enum: ['Pending', 'Processing', 'Completed', 'Cancelled'], default: 'Completed', index: true },
    paymentMethod: { type: 'string', default: 'UPI / QR Code' },
    paymentStatus: { type: 'string', enum: ['Paid', 'Pending', 'Failed'], default: 'Paid', index: true },
    downloadCount: { type: 'number', default: 0 },
    couponCode: { type: 'string', default: '' },
    couponDiscount: { type: 'number', default: 0 },
    amountPaise: { type: 'number', default: 0 },
    phonepeOrderId: { type: 'string', default: '' },
    confirmationEmailSent: { type: 'boolean', default: false },
    paidAt: { type: 'date' },
    isGuest: { type: 'boolean', default: false, index: true },
    guestAccessTokenHashes: { type: 'array', of: 'string', select: false },
    reviewRequestSentAt: { type: 'date' },
    reviewEmailsOff: { type: 'boolean', default: false },
  },
});

export default Order;
