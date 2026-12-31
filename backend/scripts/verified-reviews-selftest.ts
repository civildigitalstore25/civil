/**
 * End-to-end check of the Verified Buyer badge. Needs an EMPTY throwaway database in DATABASE_URL:
 *   npx tsx scripts/verified-reviews-selftest.ts
 * PhonePe calls are answered locally; nothing leaves the machine.
 */
import jwt from 'jsonwebtoken';
import type { AddressInfo } from 'node:net';
const { default: app } = await import('../src/app.js');
const { ensureDbReady } = await import('../src/config/db.js');
const { config } = await import('../src/config/index.js');
const { disconnect } = await import('../src/db/odm.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: Review } = await import('../src/models/Review.js');
const { signSessionToken } = await import('../src/services/authTokenService.js');

await ensureDbReady();
if (await Order.countDocuments({})) throw new Error('Refusing to run: this database already has orders.');

let fails = 0;
const check = (name: string, ok: boolean, extra?: unknown) => {
  if (!ok) fails++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(extra));
};

const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: any, init?: any) => {
  const target = String(url);
  if (target.startsWith('http://127.0.0.1')) return realFetch(url, init);
  if (target.includes('oauth/token')) return Response.json({ access_token: 't', expires_at: Date.now() / 1000 + 3600 });
  if (target.endsWith('/status')) return Response.json({ state: 'COMPLETED', orderId: 'PP' });
  throw new Error(`Unexpected outside call: ${target}`);
}) as typeof fetch;

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
const call = async (method: string, path: string, user?: any, body?: unknown): Promise<any> => {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${signSessionToken(user)}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, ...((await response.json()) as object) };
};

const id = Date.now();
const user = (name: string, role = 'user') => User.create({ name, email: `${name}${id}@example.com`, password: 'Throwaway-1!', role });
const [admin, buyer, stranger, unpaid, guest, late] = await Promise.all([
  user('admin', 'admin'), user('buyer'), user('stranger'), user('unpaid'), user('guest'), user('late'),
]);
const product = await Product.create({ name: 'P', slug: `p-${id}`, price: 100 });
const other = await Product.create({ name: 'Q', slug: `q-${id}`, price: 100 });
const pid = String(product._id);
let n = 0;
const order = (u: any, extra: object = {}, productId = pid) =>
  Order.create({
    orderId: `CDS-TEST${id}${n++}`, userId: String(u._id), customerName: 'x', customerEmail: u.email,
    items: [{ productId, title: 'P', price: 100, quantity: 1 }], totalAmount: 100, amountPaise: 10000,
    status: 'Completed', paymentStatus: 'Paid', ...extra,
  });
const text = { rating: 5, title: '', comment: 'Test review text for the selftest.' };
const write = async (u: any, rating = 5) => (await call('POST', `/reviews/product/${pid}`, u, { ...text, rating })).review;
const approve = (r: any) => call('PUT', `/reviews/admin/${r.id}/approve`, admin, {});
const badge = async (r: any) => (await Review.findById(r.id))!.verifiedPurchase;

const paid = await order(buyer);
await order(stranger, {}, String(other._id));
const pending = await order(unpaid, { status: 'Pending', paymentStatus: 'Pending' });
const guestOrder = await order(guest, { userId: 'guest_user', isGuest: true });

const rBuyer = await write(buyer);
const rStranger = await write(stranger, 3);
const rUnpaid = await write(unpaid, 4);
const rGuest = await write(guest);
const rLate = await write(late);
check('paid order for this product: verified', rBuyer.verifiedPurchase === true, rBuyer);
check('paid order for another product only: not verified', rStranger.verifiedPurchase === false);
check('unpaid order: not verified', rUnpaid.verifiedPurchase === false);
check('unclaimed guest order: not verified', rGuest.verifiedPurchase === false);
const forged = await call('POST', `/reviews/product/${pid}`, stranger, { ...text, rating: 2, verifiedPurchase: true, orderRef: paid.orderId });
check('sending verifiedPurchase in the request is ignored', forged.review.verifiedPurchase === false);
const store = await call('POST', '/reviews/admin', admin, { ...text, productId: pid, displayName: 'Store', verifiedPurchase: true });
check('admin-written review can not be verified', store.review.verifiedPurchase === false, store);

for (const r of [rBuyer, rStranger, rUnpaid, rGuest, rLate]) await approve(r);
let pub = await call('GET', `/reviews/product/${pid}`);
check('summary counts', pub.summary.totalReviews === 6 && pub.summary.verifiedReviews === 1 && pub.summary.distribution['5'] === 4, pub.summary);
pub = await call('GET', `/reviews/product/${pid}?verified=1`);
check('verified filter', pub.reviews.length === 1 && pub.reviews[0].id === rBuyer.id && pub.pagination.total === 1, pub.pagination);

await call('PATCH', `/orders/${paid.orderId}/status`, admin, { status: 'Cancelled' });
check('order cancelled: badge removed', (await badge(rBuyer)) === false);
await call('PATCH', `/orders/${paid.orderId}/status`, admin, { status: 'Completed' });
check('order reopened: badge back', (await badge(rBuyer)) === true);

const payment = await call('GET', `/payments/phonepe/status/${pending.orderId}`, unpaid);
check('payment confirmed after approval: badge added', (await badge(rUnpaid)) === true, payment);

const token = jwt.sign({ purpose: 'claim-orders', uid: String(guest._id), email: guest.email }, config.jwtSecret);
const claim = await call('POST', '/orders/claim/confirm', undefined, { token });
check('guest order claimed: badge added', claim.linked === 1 && (await badge(rGuest)) === true, { claim, guestOrder: guestOrder.orderId });
check('buyer without any order stays unverified', (await badge(rLate)) === false);

server.close();
await disconnect();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
