/**
 * End-to-end check of the next-order coupon and refer a friend. Needs an EMPTY throwaway database in DATABASE_URL:
 *   npx tsx scripts/sales-offers-selftest.ts
 * PhonePe and the email service are answered locally; nothing leaves the machine.
 */
import type { AddressInfo } from 'node:net';

Object.assign(process.env, {
  PHONEPE_ENV: 'SANDBOX', PHONEPE_CLIENT_ID: 'x', PHONEPE_CLIENT_SECRET: 'x', PHONEPE_CLIENT_VERSION: '1',
  BREVO_API_KEY: 'x', BREVO_SENDER_EMAIL: 'store@example.com', ADMIN_EMAIL: 'boss@example.com',
});

const amounts = new Map<string, number>();
const mails: { to: string; subject: string; html: string }[] = [];
let mailWorks = true;
const realFetch = globalThis.fetch;
globalThis.fetch = (async (url: any, init?: any) => {
  const target = String(url);
  if (target.startsWith('http://127.0.0.1')) return realFetch(url, init);
  const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
  if (target.includes('brevo')) {
    if (!mailWorks) return json({ message: 'down' }, 500);
    const body = JSON.parse(init.body);
    mails.push({ to: body.to[0].email, subject: body.subject, html: body.htmlContent });
    return json({});
  }
  if (target.includes('/oauth/token')) return json({ access_token: 't', expires_at: Date.now() / 1000 + 3600 });
  if (target.includes('/pay')) {
    const body = JSON.parse(init.body);
    amounts.set(body.merchantOrderId, body.amount);
    return json({ orderId: `P-${body.merchantOrderId}`, state: 'PENDING', redirectUrl: 'https://pay.example.com' });
  }
  const id = /order\/([^/]+)\/status/.exec(target)?.[1] ?? '';
  return json({ orderId: `P-${id}`, state: 'COMPLETED', amount: amounts.get(id) });
}) as typeof fetch;

const { default: app } = await import('../src/app.js');
const { ensureDbReady } = await import('../src/config/db.js');
const { disconnect } = await import('../src/db/odm.js');
const { default: Coupon } = await import('../src/models/Coupon.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: SalesOfferSettings } = await import('../src/models/SalesOfferSettings.js');

await ensureDbReady();
if (await Product.countDocuments({})) throw new Error('Refusing to run: this database already has products.');

let fails = 0;
const check = (name: string, ok: boolean, extra?: unknown) => {
  if (!ok) fails++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(extra));
};
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api`;
let cookie = '';
const call = async (path: string, method = 'GET', body?: unknown, withCookie = false): Promise<any> => {
  const response = await fetch(base + path, {
    method,
    headers: { 'content-type': 'application/json', origin: process.env.FRONTEND_URL!, ...(withCookie ? { cookie } : {}) },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const set = response.headers.get('set-cookie');
  if (path === '/auth/login' && set) cookie = set.split(';')[0]!;
  return { status: response.status, ...((await response.json()) as object) };
};
const wait = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));

const sheet = await Product.create({ name: 'Sheet', slug: 'sheet', price: 1000, status: 'active' } as any);
const order = (email: string, phone: string, couponCode?: string) =>
  call('/payments/phonepe/initiate', 'POST', {
    customerName: 'Test Buyer', customerEmail: email, customerPhone: phone, couponCode,
    items: [{ productId: String(sheet._id), price: 1000, quantity: 1 }],
  });
const pay = async (id: string) => {
  const reply = await call(`/payments/phonepe/status/${id}`);
  await wait();
  return reply;
};

// First buyer: a next-order coupon and a friend link in the confirmation email.
const a = await order('anu@example.com', '+91 9000000001');
check('no coupon before payment', (await Coupon.countDocuments({})) === 0);
await pay(a.merchantOrderId);
const confirm = mails.find((mail) => mail.to === 'anu@example.com');
const next = /NEXT-[A-Z0-9]{8}/.exec(confirm?.html ?? '')?.[0] ?? '';
const friend = /ref=(FRIEND-[A-Z0-9]{8})/.exec(confirm?.html ?? '')?.[1] ?? '';
check('confirmation email has the coupon and the link', Boolean(next && friend), confirm?.subject);
check('the admin alert has no coupon', !mails.find((mail) => mail.to === 'boss@example.com')?.html.includes('NEXT-'));
await pay(a.merchantOrderId);
check('checking the payment again gives no second coupon or email', (await Coupon.countDocuments({})) === 1 && mails.length === 2, mails.length);

// The coupon takes 10% off once.
const b = await order('anu@example.com', '+91 9000000001', next);
check('coupon takes 10% off, then GST', b.amount === 1062, b);
await pay(b.merchantOrderId);
const again = await order('anu@example.com', '+91 9000000001', next);
check('coupon works only once', again.status === 400, again);

// Friend link.
check('friend link is recognised', (await call(`/sales-offers/friend/${friend}`)).percent === 10);
check('a made-up link is not', (await call('/sales-offers/friend/FRIEND-AAAAAAAA')).percent === null);
const validate = await call('/coupons/validate', 'POST', { code: friend.toLowerCase(), subtotal: 1000, items: [] });
check('the cart accepts it', validate.valid && validate.coupon.discountAmount === 100, validate);
check('not for your own order', (await order('anu@example.com', '+91 9000000009', friend)).status === 400);
check('not with your own phone', (await order('other@example.com', '+91 9000000001', friend)).status === 400);
const c = await order('bala@example.com', '+91 9000000002', friend);
const c2 = await order('bala@example.com', '+91 9000000002', friend);
check('friend pays 10% less', c.amount === 1062, c);
mails.length = 0;
await pay(c.merchantOrderId);
const reward = mails.find((mail) => mail.to === 'anu@example.com');
const thanks = /THANKS-[A-Z0-9]{8}/.exec(reward?.html ?? '')?.[0] ?? '';
check('the customer is emailed a coupon', Boolean(thanks), mails.map((mail) => mail.subject));
check('the email does not name the friend', !/bala/i.test(reward?.html ?? ''));
await pay(c2.merchantOrderId);
check('one friend gives one coupon', (await Coupon.countDocuments({ source: 'referral' })) === 1);
check('a second order gets no friend discount', (await order('bala@example.com', '+91 9000000002', friend)).status === 400);

// Email service down: same coupon when it is sent later.
mailWorks = false;
const d = await order('chitra@example.com', '+91 9000000003');
await pay(d.merchantOrderId);
mailWorks = true;
mails.length = 0;
await pay(d.merchantOrderId);
const own = await Coupon.find({ orderRef: d.merchantOrderId });
check('a failed email is sent later with the same coupon', own.length === 1 && Boolean(mails.find((mail) => mail.html.includes(own[0]!.code))), own.length);

// Admin.
check('customers cannot open the settings', (await call('/sales-offers/manage')).status === 401);
const login = await call('/auth/login', 'POST', { email: process.env.SUPERADMIN_EMAIL, identifier: process.env.SUPERADMIN_EMAIL, password: process.env.SUPERADMIN_PASSWORD });
check('admin signs in', login.status === 200, login);
const manage = await call('/sales-offers/manage', 'GET', undefined, true);
check('results are counted', manage.results?.nextUsed === 1 && manage.results.friendOrders === 2 && manage.results.rewardsGiven === 1, manage);
const list = await call('/coupons', 'GET', undefined, true);
check('personal coupons stay out of Coupon Management', Object.keys(list).length === 1, list);
check('a wrong discount is refused', (await call('/sales-offers', 'PUT', { ...manage.settings, friendPercent: 150 }, true)).status === 400);
const mine = await call('/sales-offers/mine', 'GET', undefined, true);
check('a signed-in customer gets a link', mine.url?.includes('?ref=FRIEND-'), mine);

await call(`/orders/${d.merchantOrderId}/status`, 'PATCH', { status: 'Cancelled' }, true);
check('cancelling the order stops its coupon', (await order('chitra@example.com', '+91 9000000003', own[0]!.code)).status === 400);

const off = { ...manage.settings, addOnActive: false, nextOrderActive: false, referralActive: false };
await call('/sales-offers', 'PUT', off, true);
const shown = await call('/sales-offers');
check('everything can be switched off', shown.addOn === null && shown.referral === null, shown);
mails.length = 0;
const e = await order('devi@example.com', '+91 9000000004');
await pay(e.merchantOrderId);
check('no offers in the email when off', mails.length === 2 && !mails.some((mail) => /NEXT-|FRIEND-/.test(mail.html)), mails.length);
check('the friend link stops', (await order('esha@example.com', '+91 9000000005', friend)).status === 400);
check('one settings row', (await SalesOfferSettings.countDocuments({})) === 1);

// Free orders earn nothing.
await call('/sales-offers', 'PUT', manage.settings, true);
const gift = await Product.create({ name: 'Free', slug: 'free', price: 50, status: 'active', isFreeProduct: true } as any);
const before = await Coupon.countDocuments({});
await call('/payments/phonepe/initiate', 'POST', { customerName: 'Free Buyer', customerEmail: 'free@example.com', customerPhone: '+91 9000000006', items: [{ productId: String(gift._id), price: 0, quantity: 1 }] });
await wait();
check('free orders earn no coupon', (await Coupon.countDocuments({})) === before);
check('a free order does not use up the first-order discount', (await order('free@example.com', '+91 9000000006', friend)).amount === 1062);
check('every order is as expected', (await Order.countDocuments({ paymentStatus: 'Paid' })) === 7, await Order.countDocuments({ paymentStatus: 'Paid' }));

server.close();
await disconnect();
console.log(fails ? `${fails} failed` : 'All passed');
process.exit(fails ? 1 : 0);
