/**
 * End-to-end check of renaming brands and categories. Needs an EMPTY throwaway database in DATABASE_URL:
 *   npx tsx scripts/brand-rename-selftest.ts
 */
import type { AddressInfo } from 'node:net';
const { default: app } = await import('../src/app.js');
const { ensureDbReady } = await import('../src/config/db.js');
const { disconnect } = await import('../src/db/odm.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { signSessionToken } = await import('../src/services/authTokenService.js');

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
const call = async (method: string, path: string, user?: any, body?: unknown): Promise<any> => {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${signSessionToken(user)}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, ...((await response.json()) as object) };
};

const user = (name: string, role: string) => User.create({ name, email: `${name}${Date.now()}@example.com`, password: 'Throwaway-1!', role } as any);
const admin = await user('admin', 'admin');
const buyer = await user('buyer', 'user');

const { brands } = await call('GET', '/brands');
const autodesk = brands.find((b: any) => b.slug === 'autodesk');
const adobe = brands.find((b: any) => b.slug === 'adobe');
await call('POST', `/brands/${adobe._id}/categories`, admin, { name: 'AutoCAD', slug: 'autocad' });

const make = async (slug: string, brand: string, category: string, categorySlug: string, status = 'active') =>
  String((await Product.create({ name: slug, slug, brand, software: brand, company: brand, category, categorySlug, status, price: 1 } as any))._id);
const ids = {
  cad: await make('cad', 'Autodesk', 'AutoCAD', 'autocad'),
  lower: await make('lower', 'autodesk', 'autocad', ''),
  trashed: await make('trashed', 'Autodesk', 'AutoCAD', 'autocad', 'trash'),
  lt: await make('lt', 'Autodesk', 'AutoCAD LT', 'autocad-lt'),
  other: await make('other', 'Adobe', 'AutoCAD', 'autocad'),
};
const read = async (id: string) => (await Product.findById(id)) as any;

check('visitor cannot rename', (await call('PATCH', `/brands/${autodesk._id}`, undefined, { name: 'X' })).status === 401);
check('customer cannot rename', (await call('PATCH', `/brands/${autodesk._id}`, buyer, { name: 'X' })).status === 403);
check('empty name refused', (await call('PATCH', `/brands/${autodesk._id}`, admin, { name: '  ' })).status === 400);
check('name of another brand refused', (await call('PATCH', `/brands/${autodesk._id}`, admin, { name: 'ADOBE' })).status === 400);
check('name of another category refused', (await call('PATCH', `/brands/${autodesk._id}/categories/autocad`, admin, { name: 'Revit' })).status === 400);
check('unknown category', (await call('PATCH', `/brands/${autodesk._id}/categories/nope`, admin, { name: 'Y' })).status === 404);

const category = await call('PATCH', `/brands/${autodesk._id}/categories/autocad`, admin, { name: 'AutoCAD Software' });
check('category renamed, slug kept', category.brand?.categories.some((c: any) => c.name === 'AutoCAD Software' && c.slug === 'autocad'), category);
check('three products counted', category.updatedProducts === 3, category.updatedProducts);
for (const key of ['cad', 'lower', 'trashed'] as const) {
  const p = await read(ids[key]);
  check(`${key}: category follows`, p.category === 'AutoCAD Software' && p.categorySlug === 'autocad', p);
}
check('similar category untouched', (await read(ids.lt)).category === 'AutoCAD LT');
check("other brand's category untouched", (await read(ids.other)).category === 'AutoCAD');

const brand = await call('PATCH', `/brands/${autodesk._id}`, admin, { name: 'Autodesk India' });
check('brand renamed, slug kept', brand.brand?.name === 'Autodesk India' && brand.brand.slug === 'autodesk', brand);
check('four products counted', brand.updatedProducts === 4, brand.updatedProducts);
const cad = await read(ids.cad);
check('brand, software and company follow', [cad.brand, cad.software, cad.company].every((v) => v === 'Autodesk India'), cad);
check('other brand untouched', (await read(ids.other)).brand === 'Adobe');
check('change of capitals only', (await call('PATCH', `/brands/${autodesk._id}`, admin, { name: 'AUTODESK INDIA' })).brand?.name === 'AUTODESK INDIA');
check('trash status kept', (await read(ids.trashed)).status === 'trash');
check('saved in the list', (await call('GET', '/brands')).brands.some((b: any) => b.name === 'AUTODESK INDIA' && b.slug === 'autodesk'));

server.close();
await disconnect();
console.log(fails ? `${fails} failed` : 'all passed');
process.exit(fails ? 1 : 0);
