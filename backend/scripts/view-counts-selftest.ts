/**
 * End-to-end check of dated product views. Needs an EMPTY throwaway database in DATABASE_URL:
 *   npx tsx scripts/view-counts-selftest.ts
 */
import type { AddressInfo } from 'node:net';

const { default: app } = await import('../src/app.js');
const { ensureDbReady } = await import('../src/config/db.js');
const { disconnect } = await import('../src/db/odm.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: ViewCount } = await import('../src/models/ViewCount.js');
const { getViewStats, indiaHour, recordView } = await import('../src/services/viewCounts.js');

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

const product = await Product.create({ name: 'Sheet', slug: 'sheet', price: 99, status: 'active', viewCount: 40 } as any);
const view = (id: string) => fetch(`${base}/products/${id}/increment-view`, { method: 'POST' });

const replies = await Promise.all(Array.from({ length: 12 }, () => view(String(product._id))));
check('every view is accepted', replies.every((reply) => reply.status === 200), replies.map((reply) => reply.status));
const today = indiaHour(new Date()).slice(0, 10);
let stats = await getViewStats(today);
check('views at the same moment are all dated', stats.days.length === 1 && stats.days[0]!.views === 12, stats);
check('hours add up to the day', stats.hours.reduce((sum, hour) => sum + hour.views, 0) === 12, stats.hours);
check('the total keeps the earlier views', stats.total === 52, stats.total);

check('an unknown product is not counted', (await view('0123456789abcdef01234567')).status === 404);
check('still 12 views', (await getViewStats()).days[0]!.views === 12);

// 18:29 and 18:31 UTC are 23:59 and 00:01 in India.
await recordView(new Date('2026-03-10T18:29:00Z'));
await recordView(new Date('2026-03-10T18:31:00Z'));
stats = await getViewStats('2026-03-11');
check('the day changes at midnight in India', stats.days[0]!.at.startsWith('2026-03-10') && stats.days[1]!.at.startsWith('2026-03-11'), stats.days);
check('only the hours of the asked day', stats.hours.length === 1 && stats.hours[0]!.at === '2026-03-11T00:30:00+05:30', stats.hours);
check('no hours unless asked', (await getViewStats()).hours.length === 0);
check('one row per day and hour', (await ViewCount.countDocuments({})) >= 6);
check('customers cannot read the numbers', (await fetch(`${base}/products/view-stats`)).status === 401);

server.close();
await disconnect();
console.log(fails ? `${fails} failed` : 'All passed');
process.exit(fails ? 1 : 0);
