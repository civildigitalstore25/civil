/**
 * End-to-end check of blog categories. Needs an EMPTY throwaway database in DATABASE_URL:
 *   npx tsx scripts/blog-category-selftest.ts
 */
import type { AddressInfo } from 'node:net';
const { default: app } = await import('../src/app.js');
const { ensureDbReady } = await import('../src/config/db.js');
const { disconnect } = await import('../src/db/odm.js');
const { default: User } = await import('../src/models/User.js');
const { default: BlogPost } = await import('../src/models/BlogPost.js');
const { signSessionToken } = await import('../src/services/authTokenService.js');

await ensureDbReady();
if (await BlogPost.countDocuments({})) throw new Error('Refusing to run: this database already has posts.');

let fails = 0;
const check = (name: string, ok: boolean, extra?: unknown) => {
  if (!ok) fails++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(extra));
};

const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/blog`;
const call = async (method: string, path: string, user?: any, body?: unknown): Promise<any> => {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${signSessionToken(user)}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, ...((await response.json()) as object) };
};
const user = (name: string, role: string) =>
  User.create({ name, email: `${name}${Date.now()}@example.com`, password: 'Throwaway-1!', role } as any);
const admin = await user('admin', 'admin');
const buyer = await user('buyer', 'user');

check('visitor cannot add', (await call('POST', '/categories', undefined, { name: 'X' })).status === 401);
check('customer cannot add', (await call('POST', '/categories', buyer, { name: 'X' })).status === 403);
check('empty name refused', (await call('POST', '/categories', admin, { name: '  ' })).status === 400);
const added = await call('POST', '/categories', admin, { name: ' Bar  Bending ' });
check('added, spaces cleaned', added.status === 201 && added.category.name === 'Bar Bending' && added.category.slug === 'bar-bending', added);
check('same name refused', (await call('POST', '/categories', admin, { name: 'bar bending' })).status === 400);
const tamil = await call('POST', '/categories', admin, { name: 'கட்டிடம்' });
check('Tamil name gets an address', tamil.category?.slug === 'category', tamil);
const near = await call('POST', '/categories', admin, { name: 'Bar-Bending' });
check('near name gets its own address', near.category?.slug === 'bar-bending-2', near);

const old = await call('POST', '', admin, { title: 'Old post', content: '<p>x</p>', status: 'published' });
check('post without category', old.status === 201 && old.post.category === null, old);
const id = added.category.id;
const post = await call('POST', '', admin, { title: 'Post', content: '<p>x</p>', status: 'published', categoryId: id });
check('post with category', post.post?.category?.slug === 'bar-bending', post);
check('unknown category refused', (await call('PUT', `/${post.post.id}`, admin, { categoryId: 'a'.repeat(24) })).status === 400);
const list = await call('GET', '');
check('public list has it', list.posts.find((p: any) => p.slug === 'post').category.name === 'Bar Bending', list);
check('editing text keeps it', (await call('PUT', `/${post.post.id}`, admin, { title: 'Post 2' })).post.category?.id === id);
const counts = (await call('GET', '/categories', admin)).categories;
check('counts', counts.find((c: any) => c.id === id).posts === 1 && counts.find((c: any) => c.id === near.category.id).posts === 0, counts);

check('rename to a taken name refused', (await call('PUT', `/categories/${id}`, admin, { name: 'BAR-BENDING' })).status === 400);
check('change of capitals allowed', (await call('PUT', `/categories/${id}`, admin, { name: 'BAR BENDING' })).status === 200);
await call('PUT', `/categories/${id}`, admin, { name: 'BBS' });
const renamed = (await call('GET', '/slug/post')).post;
check('rename shows on the post, address kept', renamed.category.name === 'BBS' && renamed.category.slug === 'bar-bending', renamed);
check('unknown rename', (await call('PUT', '/categories/nope', admin, { name: 'Y' })).status === 404);
check('customer cannot delete', (await call('DELETE', `/categories/${id}`, buyer)).status === 403);
check('deleted', (await call('DELETE', `/categories/${id}`, admin)).status === 200);
const after = await call('GET', '/slug/post');
check('post stays without category', after.status === 200 && after.post.category === null, after);

console.log(fails ? `${fails} failed` : 'all passed');
server.close();
await disconnect();
process.exit(fails ? 1 : 0);
