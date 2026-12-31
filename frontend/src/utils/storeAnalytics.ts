/**
 * Shop events for Meta Pixel and GA4 (both tags load in index.html).
 * No customer details are sent, only products and amounts. Tracking never breaks the shop:
 * a blocked or missing tag is ignored.
 */
const CURRENCY = 'INR';

export interface TrackedItem {
  /** Product id, with or without the "::plan" suffix used in the cart. */
  id: string;
  name: string;
  price: number;
  quantity: number;
  category?: string;
  brand?: string;
}

interface PurchaseOrder {
  orderId: string;
  paymentStatus: string;
  totalAmount?: number;
  gst?: number;
  couponCode?: string;
  items: Array<{ productId: string; title: string; quantity: number; price: number }>;
}

const send = (metaEvent: string, ga4Event: string, value: number, items: TrackedItem[], order?: PurchaseOrder) => {
  // The same base id everywhere, so views, carts and orders of one product line up in reports.
  const rows = items.map((item) => ({ ...item, id: item.id.split('::')[0] }));
  try {
    const params = {
      content_type: 'product',
      content_ids: Array.from(new Set(rows.map((row) => row.id))),
      content_name: rows.map((row) => row.name).join(', '),
      contents: rows.map((row) => ({ id: row.id, quantity: row.quantity, item_price: row.price })),
      num_items: rows.reduce((sum, row) => sum + row.quantity, 0),
      value,
      currency: CURRENCY,
    };
    // eventID lets Meta drop a repeat of the same order.
    if (order) window.fbq?.('track', metaEvent, params, { eventID: order.orderId });
    else window.fbq?.('track', metaEvent, params);
  } catch {
    // ignore
  }
  try {
    window.gtag?.('event', ga4Event, {
      currency: CURRENCY,
      value,
      ...(order
        ? {
            transaction_id: order.orderId,
            tax: order.gst ?? 0,
            ...(order.couponCode ? { coupon: order.couponCode } : {}),
          }
        : {}),
      items: rows.map((row) => ({
        item_id: row.id,
        item_name: row.name,
        price: row.price,
        quantity: row.quantity,
        ...(row.category ? { item_category: row.category } : {}),
        ...(row.brand ? { item_brand: row.brand } : {}),
      })),
    });
  } catch {
    // ignore
  }
};

export const trackViewContent = (item: TrackedItem) => send('ViewContent', 'view_item', item.price, [item]);

export const trackAddToCart = (item: TrackedItem) =>
  send('AddToCart', 'add_to_cart', item.price * item.quantity, [item]);

export const trackInitiateCheckout = (items: TrackedItem[], total: number) =>
  send('InitiateCheckout', 'begin_checkout', total, items);

/**
 * Sends the sale once per order, with the amount the customer paid (GST included).
 * Skips unpaid orders, free (₹0) orders, and the limited response that has no amount.
 */
export const trackPurchase = (order: PurchaseOrder) => {
  if (order.paymentStatus !== 'Paid' || !order.totalAmount || order.totalAmount <= 0) return;
  const key = `purchase_tracked_${order.orderId}`;
  try {
    if (localStorage.getItem(key)) return;
    localStorage.setItem(key, '1');
  } catch {
    // Without storage, eventID / transaction_id still let Meta and GA4 drop repeats.
  }
  send(
    'Purchase',
    'purchase',
    order.totalAmount,
    order.items.map((item) => ({ id: item.productId, name: item.title, price: item.price, quantity: item.quantity })),
    order,
  );
};
