/**
 * End-to-end check of product and blog translations. Needs an EMPTY throwaway database in DATABASE_URL:
 *   npx tsx scripts/translation-selftest.ts
 * Gemini is answered by a local stand-in; nothing leaves the machine.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

let status = 200;
let change = (text: string) => `[ta] ${text}`;
const asked: string[][] = [];
const gemini = createServer((req, res) => {
  let raw = '';
  req.on('data', (part) => (raw += part));
  req.on('end', () => {
    const texts: string[] = JSON.parse(JSON.parse(raw).contents[0].parts[0].text);
    asked.push(texts);
    const text = JSON.stringify({ translations: texts.map((item) => change(item)) });
    res.writeHead(status, { 'content-type': 'application/json' });
    res.end(JSON.stringify({ candidates: [{ finishReason: 'STOP', content: { parts: [{ text }] } }] }));
  });
}).listen(0, '127.0.0.1');
await new Promise((resolve) => gemini.once('listening', resolve));
process.env.GEMINI_BASE_URL = `http://127.0.0.1:${(gemini.address() as AddressInfo).port}`;

const { default: app } = await import('../src/app.js');
const { ensureDbReady } = await import('../src/config/db.js');
const { disconnect } = await import('../src/db/odm.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: BlogPost } = await import('../src/models/BlogPost.js');
const { default: BlogAutoSettings } = await import('../src/models/BlogAutoSettings.js');
const { encryptKey } = await import('../src/services/blogAuto.js');

await ensureDbReady();
if (await Product.countDocuments({})) throw new Error('Refusing to run: this database already has products.');

let fails = 0;
const check = (name: string, ok: boolean, extra?: unknown) => {
  if (!ok) fails++;
  console.log(ok ? 'ok  ' : 'FAIL', name, ok ? '' : JSON.stringify(extra));
};
const server = app.listen(0, '127.0.0.1');
await new Promise((resolve) => server.once('listening', resolve));
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/translations`;
const get = async (path: string): Promise<any> => {
  const response = await fetch(base + path);
  return { status: response.status, ...((await response.json()) as object) };
};
/** Asks until nothing is pending, as the store does. */
const settle = async (path: string): Promise<any> => {
  for (let i = 0; i < 50; i += 1) {
    const reply = await get(path);
    if (!reply.pending) return reply;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error(`${path} is still pending`);
};

const sheet = await Product.create({
  name: 'Slab Sheet', slug: 'slab-sheet', price: 99, status: 'active',
  shortDescription: '<p>Counts <b>steel</b> &amp; cement</p>',
  longDescription: '<h2>What it&nbsp;does</h2><ul><li>Uses 12 mm bars</li><li>www.example.com</li></ul><script>alert(1)</script>',
  faqs: [{ question: 'Is it easy?', answer: 'Yes, in 3 steps.' }],
} as any);
await Product.create({ name: 'Hidden', slug: 'hidden', price: 1, status: 'draft', shortDescription: 'Secret plan' } as any);
await BlogPost.create({ title: 'Steel weight', slug: 'steel', excerpt: 'How to', content: '<p>Steel text</p>', status: 'published' } as any);
await BlogPost.create({ title: 'Draft title', slug: 'draft', content: '<p>Draft</p>', status: 'draft' } as any);

const noKey = await get('/ta/product/slab-sheet');
check('asks for nothing without a key', noKey.status === 200 && Object.keys(noKey.texts).length === 0, noKey);
check('no request went out', asked.length === 0);
await BlogAutoSettings.create({ apiKey: encryptKey(`AIza${'x'.repeat(35)}`) } as any);

check('unknown language', (await get('/xx/product/slab-sheet')).status === 404);
check('built-in names are not languages', (await get('/constructor/product/slab-sheet')).status === 404);
check('unknown kind', (await get('/ta/order/slab-sheet')).status === 404);
check('draft product stays private', (await get('/ta/product/hidden')).status === 404);
check('draft post stays private', (await get('/ta/post/draft')).status === 404);

const { resumeForTest } = await import('../src/services/contentTranslator.js');
resumeForTest();
check('first visit says more is coming', (await get('/ta/product/slab-sheet')).pending === true);
const done = await settle('/ta/product/slab-sheet');
const want = ['Counts steel & cement', 'Counts', 'steel', '& cement', 'What it does', 'Uses 12 mm bars', 'Is it easy?', 'Yes, in 3 steps.'];
check('every piece translated', want.every((text) => done.texts[text] === `[ta] ${text}`), done.texts);
check('links and scripts left out', !Object.keys(done.texts).some((text) => /example|alert/.test(text)), done.texts);
const before = asked.length;
await settle('/ta/product/slab-sheet');
check('second visit asks the AI nothing', asked.length === before);

change = (text) => `[ta] ${text}`.replace('5', '6');
sheet.shortDescription = 'Now with 5 sheets';
await sheet.save();
const changed = await settle('/ta/product/slab-sheet');
check('only the new text is sent', JSON.stringify(asked.at(-1)) === '["Now with 5 sheets"]', asked.at(-1));
check('a changed number falls back to English', changed.texts['Now with 5 sheets'] === 'Now with 5 sheets', changed.texts);

const post = await settle('/hi/post/steel');
check('post', post.texts['Steel text'] === '[ta] Steel text', post);
const store = await settle('/hi/store');
check('store list has published titles only', store.texts['Steel weight'] && !store.texts['Draft title'], store);

status = 429;
sheet.shortDescription = 'Brand new words';
await sheet.save();
const limited = await settle('/ta/product/slab-sheet');
check('at the limit the rest still shows', limited.texts['What it does'] && !limited.texts['Brand new words'], limited);
const calls = asked.length;
await get('/ta/product/slab-sheet');
await new Promise((resolve) => setTimeout(resolve, 100));
check('and it waits before asking again', asked.length === calls);

console.log(fails ? `${fails} FAILED` : 'All passed');
server.close();
gemini.close();
await disconnect();
process.exit(fails ? 1 : 0);
