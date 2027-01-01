/**
 * End-to-end check of automatic blog posts. Needs an EMPTY throwaway database in DATABASE_URL:
 *   npx tsx scripts/auto-blog-selftest.ts
 * Claude, Gemini and ChatGPT are answered by a local stand-in; nothing leaves the machine.
 */
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';

let reply: { status: number; body: unknown } = { status: 200, body: {} };
const requests: any[] = [];
const claude = createServer((req, res) => {
  let raw = '';
  req.on('data', (part) => (raw += part));
  req.on('end', () => {
    requests.push({ url: req.url, google: req.headers['x-goog-api-key'], key: req.headers.authorization, body: JSON.parse(raw) });
    res.writeHead(reply.status, { 'content-type': 'application/json' }).end(JSON.stringify(reply.body));
  });
}).listen(0, '127.0.0.1');
await new Promise((resolve) => claude.once('listening', resolve));
process.env.ANTHROPIC_BASE_URL = process.env.GEMINI_BASE_URL = process.env.OPENAI_BASE_URL = `http://127.0.0.1:${(claude.address() as AddressInfo).port}`;

const { default: app } = await import('../src/app.js');
const { ensureDbReady } = await import('../src/config/db.js');
const { disconnect } = await import('../src/db/odm.js');
const { default: User } = await import('../src/models/User.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: BlogPost } = await import('../src/models/BlogPost.js');
const { default: BlogKeyword } = await import('../src/models/BlogKeyword.js');
const { default: BlogAutoSettings } = await import('../src/models/BlogAutoSettings.js');
const { isDue, nextRunAt, runDueAutoPost } = await import('../src/services/blogAuto.js');
const { cleanHtml } = await import('../src/services/blogWriter.js');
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
const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/blog-auto`;
const call = async (method: string, path: string, user?: any, body?: unknown): Promise<any> => {
  const response = await fetch(base + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(user ? { Authorization: `Bearer ${signSessionToken(user)}` } : {}) },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  return { status: response.status, ...((await response.json()) as object) };
};
const post = (title: string, extra = '') => ({
  status: 200,
  body: {
    id: 'msg_1', type: 'message', role: 'assistant', model: 'claude-opus-5-6', stop_reason: 'end_turn', stop_sequence: null,
    usage: { input_tokens: 1, output_tokens: 1 },
    content: [{ type: 'text', text: JSON.stringify({
      title, excerpt: 'Short.', seoTitle: title, seoDescription: 'Short.',
      contentHtml: `<h2>Heading</h2><p>${'Steel weight is D squared over 162. '.repeat(20)}</p><p>See <a href="/sheet">the sheet</a> and <a href="/autocad">CAD</a>.</p>${extra}`,
    }) }],
  },
});

const user = (role: string) => User.create({ name: role, email: `${role}${Date.now()}@example.com`, password: 'Throwaway-1!', role });
const [admin, buyer] = await Promise.all([user('admin'), user('user')]);
await Product.create({ name: 'Sheet', slug: 'sheet', price: 99, software: 'Projects', images: ['https://example.com/s.webp'] });
await Product.create({ name: 'AutoCAD', slug: 'autocad', price: 99, software: 'Autodesk' });
const KEY = `sk-ant-${'x'.repeat(30)}wxyz`;
const form = { isActive: true, autoPublish: false, days: [1, 4], hour: 10 };

/* access and settings */
check('visitors are refused', (await call('GET', '')).status === 401);
check('buyers are refused', (await call('PUT', '', buyer, form)).status === 403);
check('off by default', (await call('GET', '', admin)).settings.isActive === false);
check('can not turn on without a key', (await call('PUT', '', admin, form)).status === 400);
check('wrong key format refused', (await call('PUT', '', admin, { ...form, apiKey: 'hello' })).status === 400);
check('no days refused', (await call('PUT', '', admin, { ...form, days: [], apiKey: KEY })).status === 400);
const saved = await call('PUT', '', admin, { ...form, apiKey: KEY });
check('saved, only the key ending is returned', saved.settings?.keyEnding === 'wxyz' && !JSON.stringify(saved).includes(KEY), saved);
check('key is encrypted in the database', !(await BlogAutoSettings.findOne({}))!.apiKey.includes('sk-ant'));
check('empty key keeps the saved one', (await call('PUT', '', admin, { ...form, apiKey: '' })).settings.keyEnding === 'wxyz');

/* keywords */
const added = await call('POST', '/keywords', admin, { keywords: ' BBS  of beam\nrate analysis\n\nbbs of beam\nthird, fourth' });
check('keywords cleaned, in order, no repeats', added.keywords.map((k: any) => k.keyword).join('|') === 'bbs of beam|rate analysis|third|fourth', added);

/* schedule: 2027-01-04 is a Monday; 10 am in India is 04:30 UTC */
const monday = new Date('2027-01-04T04:30:00Z');
const s = { isActive: true, days: ['1', '4'], hour: 10, lastRunOn: '' };
check('due at 10 am Monday', isDue(s, monday) && !isDue(s, new Date(monday.getTime() - 1000)));
check('not due on Tuesday', !isDue(s, new Date('2027-01-05T06:00:00Z')));
check('next run is Monday 10 am', nextRunAt(s, new Date('2027-01-01T10:00:00Z'))?.getTime() === monday.getTime());
check('after Monday comes Thursday', nextRunAt({ ...s, lastRunOn: '2027-01-04' }, monday)?.toISOString() === '2027-01-07T04:30:00.000Z');
check('off: no next run', nextRunAt({ ...s, isActive: false }, monday) === null);

/* writing */
reply = post('BBS of beam', '<script>alert(1)</script><img src=x onerror=alert(1)>');
const both = await Promise.all([runDueAutoPost(monday), runDueAutoPost(monday)]);
const first = both.find(Boolean)!;
check('two servers write one post', both.filter(Boolean).length === 1 && requests.length === 1, requests.length);
check('saved as a draft', first.status === 'draft' && first.publishedAt === null);
check('product photo is the cover', first.coverImage === 'https://example.com/s.webp');
check('only the store file is linked', first.content.includes('<a href="/sheet">') && !first.content.includes('autocad') && first.content.includes('and CAD.'));
check('no scripts or images', !/script|alert|img/i.test(first.content));
check('Claude got the key, the keyword and only own files', requests[0].key === `Bearer ${KEY}` && /Keyword: bbs of beam/.test(requests[0].body.messages[0].content) && !/autocad/i.test(requests[0].body.messages[0].content));
check('not written twice the same day', (await runDueAutoPost(new Date(monday.getTime() + 3600_000))) === null);

const thursday = new Date('2027-01-07T05:00:00Z');
reply = { status: 401, body: { type: 'error', error: { type: 'authentication_error', message: 'bad' } } };
await runDueAutoPost(thursday);
let item = (await BlogKeyword.findOne({ keyword: 'rate analysis' }))!;
check('bad key: keyword keeps waiting, reason shown', item.status === 'waiting' && item.attempts === 0 && /API key/.test(item.error), item);

const until = async (id: string) => {
  for (let i = 0; i < 100; i++) {
    const found = (await BlogKeyword.findById(id))!;
    if (found.status !== 'writing') return found;
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  throw new Error('still writing');
};
await call('PUT', '', admin, { ...form, autoPublish: true });
reply = post('BBS of beam');
const started = await call('POST', `/keywords/${item._id}/write`, admin, {});
item = await until(String(item._id));
const second = (await BlogPost.findById(item.postId))!;
check('write now answers at once and publishes when asked to', started.status === 202 && second.status === 'published' && second.publishedAt !== null, started);
check('same title gets its own address', second.slug === 'bbs-of-beam-2', second.slug);
check('a done keyword is not written again', (await call('POST', `/keywords/${item._id}/write`, admin, {})).status === 409);

const third = (await BlogKeyword.findOne({ keyword: 'third' }))!;
reply = { status: 200, body: { ...post('x').body, stop_reason: 'refusal', content: [] } };
for (let i = 0; i < 3; i++) {
  await call('POST', `/keywords/${third._id}/write`, admin, {});
  await until(String(third._id));
}
check('gives up on a keyword after 3 tries', (await BlogKeyword.findById(third._id))!.status === 'failed');

await BlogKeyword.updateOne({ keyword: 'fourth' }, { $set: { status: 'writing' } });
const fourth = (await BlogKeyword.findOne({ keyword: 'fourth' }))!;
check('can not remove while writing', (await call('DELETE', `/keywords/${fourth._id}`, admin)).status === 409);
reply = post('Fourth');
const later = await runDueAutoPost(new Date(Date.now() + 7 * 86400_000 + 3600_000 * 24));
check('a stuck keyword is released', (await BlogKeyword.findById(fourth._id))!.status !== 'writing', later);
check('removing a keyword keeps its post', (await call('DELETE', `/keywords/${item._id}`, admin)).status === 200 && Boolean(await BlogPost.findById(second._id)));

/* other AI keys */
const article = post('Other').body.content[0]!.text;
const tryKey = async (apiKey: string, keyword: string, answer: typeof reply) => {
  const put = await call('PUT', '', admin, { ...form, apiKey });
  await call('POST', '/keywords', admin, { keywords: keyword });
  const added = (await BlogKeyword.findOne({ keyword }))!;
  reply = answer;
  await call('POST', `/keywords/${added._id}/write`, admin, {});
  return { provider: put.settings?.provider, result: await until(String(added._id)), request: requests.at(-1) };
};
const GEMINI = `AIza${'g'.repeat(35)}`;
const CHATGPT = `sk-proj-${'o'.repeat(40)}`;
let run = await tryKey(GEMINI, 'gemini one', { status: 200, body: { candidates: [{ finishReason: 'STOP', content: { parts: [{ text: 'thinking', thought: true }, { text: article }] } }] } });
check('Gemini key writes a post', run.provider === 'Gemini' && run.result.status === 'done' && run.request.google === GEMINI && run.request.url.includes('gemini') && run.request.body.generationConfig.responseFormat.text.schema.required.length === 5, run);
run = await tryKey(GEMINI, 'gemini two', { status: 400, body: { error: { message: 'bad', details: [{ reason: 'API_KEY_INVALID' }] } } });
check('Gemini: bad key explained', /Gemini did not accept/.test(run.result.error) && run.result.attempts === 0, run.result);
run = await tryKey(`AQ.${'q'.repeat(40)}`, 'gemini three', { status: 429, body: { error: { message: 'quota' } } });
check('Gemini: free limit explained, keyword keeps waiting', run.provider === 'Gemini' && /limit/.test(run.result.error) && run.result.status === 'waiting' && run.result.attempts === 0, run);
run = await tryKey(GEMINI, 'gemini four', { status: 200, body: { candidates: [{ finishReason: 'MAX_TOKENS', content: { parts: [{ text: article.slice(0, 50) }] } }] } });
check('Gemini: cut-off post is not saved', /incomplete/.test(run.result.error) && run.result.postId === '', run.result);
run = await tryKey(CHATGPT, 'chatgpt one', { status: 200, body: { status: 'completed', output: [{ type: 'reasoning' }, { type: 'message', content: [{ type: 'output_text', text: article }] }] } });
check('ChatGPT key writes a post', run.provider === 'ChatGPT' && run.result.status === 'done' && run.request.key === `Bearer ${CHATGPT}` && run.request.body.text.format.strict === true, run);

check('odd HTML is cleaned', cleanHtml('<p onclick="x">a < b</p><a href="javascript:x">j</a><svg/onload=alert(1)><a href="/sheet" onmouseover="x">s</a>', new Set(['sheet'])) === '<p>a &lt; b</p>j<a href="/sheet">s</a>');

console.log(fails ? `${fails} FAILED` : 'all passed');
server.close();
claude.close();
await disconnect();
process.exit(fails ? 1 : 0);
