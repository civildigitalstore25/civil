import { connect, disconnect, ensureTables, ObjectId } from '../src/db/odm.js';
import { Order } from '../src/models/Order.js';
import { Coupon } from '../src/models/Coupon.js';
import { Product } from '../src/models/Product.js';
import { User } from '../src/models/User.js';

let fails = 0;
const check = (name: string, cond: boolean, extra?: unknown) => {
  if (!cond) { fails++; console.log('FAIL', name, extra === undefined ? '' : JSON.stringify(extra)); }
};

await connect(process.env.DATABASE_URL!);
await ensureTables([Order, Coupon, Product, User]);

// conditional transition happens exactly once under concurrency
const order = await Order.create({ orderId: 'T-' + Date.now(), customerName: 'T', customerEmail: 'T@X.COM', status: 'Pending', paymentStatus: 'Pending', items: [{ productId: 'p', title: 't' }] });
check('email lowercased', order.customerEmail === 't@x.com');
const results = await Promise.all(Array.from({ length: 10 }, () =>
  Order.findOneAndUpdate({ _id: order._id, paymentStatus: 'Pending' }, { $set: { paymentStatus: 'Paid', status: 'Completed', paidAt: new Date() } }, { returnDocument: 'after' })));
check('exactly one winner', results.filter(Boolean).length === 1, results.filter(Boolean).length);

// $inc atomic
const c = await Coupon.create({ code: 'inc' + Date.now(), name: 'x', discountValue: 1, validFrom: new Date(), validTo: new Date() });
await Promise.all(Array.from({ length: 25 }, () => Coupon.updateOne({ code: c.code }, { $inc: { usageCount: 1 } })));
check('25 increments', (await Coupon.findById(c._id))!.usageCount === 25);

// $push with $each/$slice
for (let i = 0; i < 30; i++) await Order.updateOne({ _id: order._id }, { $push: { guestAccessTokenHashes: { $each: ['h' + i], $slice: -25 } } });
const withHashes = await Order.findById(order._id).select('+guestAccessTokenHashes');
check('slice keeps last 25', withHashes!.guestAccessTokenHashes!.length === 25 && withHashes!.guestAccessTokenHashes![24] === 'h29' && withHashes!.guestAccessTokenHashes![0] === 'h5', withHashes!.guestAccessTokenHashes);
check('select:false hidden by default', !('guestAccessTokenHashes' in (await Order.findById(order._id))!.toObject()));
check('exists on array element', Boolean(await Order.exists({ orderId: order.orderId, guestAccessTokenHashes: 'h10' })));
check('exists on array element (pruned)', !(await Order.exists({ orderId: order.orderId, guestAccessTokenHashes: 'h1' })));

// $ne matches missing/null like Mongo
await Order.updateOne({ _id: order._id }, { $set: { isGuest: true } });
check('$ne true excludes', (await Order.countDocuments({ _id: order._id, isGuest: { $ne: true } })) === 0);
const o2 = await Order.create({ orderId: 'T2-' + Date.now(), customerName: 'T', customerEmail: 't@x.com' });
check('$ne true includes false', (await Order.countDocuments({ _id: o2._id, isGuest: { $ne: true } })) === 1);
check("items.0 $exists false", (await Order.countDocuments({ _id: o2._id, 'items.0': { $exists: true } })) === 0);
check('$nin', (await Order.countDocuments({ _id: { $in: [order._id, o2._id] }, status: { $nin: ['Completed'] } })) === 0);
check('$in on subdoc path', (await Order.countDocuments({ 'items.productId': { $in: ['zz', 'p'] } })) >= 1);

// subdoc mutation detected by save()
const loaded = (await Order.findById(order._id))!;
loaded.items[0]!.driveLink = 'https://drive/x';
await loaded.save();
check('subdoc mutation saved', (await Order.findById(order._id))!.items[0]!.driveLink === 'https://drive/x');
check('subdoc _id stable', String((await Order.findById(order._id))!.items[0]!._id) === String(loaded.items[0]!._id));

// save() without changes does not bump updatedAt
const before = (await Order.findById(order._id))!;
const ts = before.updatedAt!.getTime();
await new Promise((r) => setTimeout(r, 20));
await before.save();
check('noop save keeps updatedAt', (await Order.findById(order._id))!.updatedAt!.getTime() === ts);

// set(path, undefined) clears a column
const u = await User.create({ name: 'U', email: 'u' + Date.now() + '@x.com', password: 'longenough1' });
const uu = (await User.findById(u._id).select('+passwordResetTokenHash +password'))!;
uu.passwordResetTokenHash = 'abc';
await uu.save({ validateBeforeSave: false });
uu.set('passwordResetTokenHash', undefined);
await uu.save();
const uuu = (await User.findById(u._id).select('+passwordResetTokenHash +password'))!;
check('unset cleared', uuu.passwordResetTokenHash === undefined, uuu.passwordResetTokenHash);
check('password not rehashed on unrelated save', await uuu.comparePassword('longenough1'));
check('ObjectId equals', uuu._id.equals(u._id) && uuu._id.equals(String(u._id)) && !uuu._id.equals(new ObjectId()));

// dup key → code 11000
try { await User.create({ name: 'D', email: u.email, password: 'longenough1' }); check('dup should throw', false); }
catch (e: any) { check('dup code 11000', e.code === 11000, e.message); }

// projection with save writes only loaded fields
const p = await Product.create({ name: 'Proj', slug: 'proj-' + Date.now(), price: 5, driveLink: 'keep-me' });
const pp = (await Product.findById(p._id).select('viewCount'))!;
pp.viewCount = 7;
await pp.save();
const ppp = (await Product.findById(p._id))!;
check('partial save keeps other fields', ppp.driveLink === 'keep-me' && ppp.viewCount === 7 && ppp.name === 'Proj', ppp.toObject());

await disconnect();
console.log(fails ? `${fails} failed` : 'ODM_OK');
process.exit(fails ? 1 : 0);
