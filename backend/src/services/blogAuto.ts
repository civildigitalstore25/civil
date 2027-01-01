import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto';
import { config } from '../config/index.js';
import BlogAutoSettings, { type IBlogAutoSettings } from '../models/BlogAutoSettings.js';
import BlogKeyword, { type IBlogKeyword } from '../models/BlogKeyword.js';
import BlogPost, { type IBlogPost } from '../models/BlogPost.js';
import Product from '../models/Product.js';
import { toSlug } from '../utils/blogSlug.js';
import { BlogWriterError, writePost } from './blogWriter.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;
const CHECK_EVERY_MS = 10 * 60 * 1000;
/** A post takes a minute or two. Longer than this means the server restarted while writing. */
const STUCK_AFTER_MS = 40 * 60 * 1000;
const MAX_ATTEMPTS = 3;

/* ----------------------------------------------------------------- API key */

const cipherKey = createHash('sha256').update(`blog-api-key:${config.jwtSecret}`).digest();

export const encryptKey = (value: string): string => {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', cipherKey, iv);
  const body = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()]);
  return [iv, cipher.getAuthTag(), body].map((part) => part.toString('base64')).join('.');
};

/** The saved key, or '' when there is none or it can no longer be read. */
export const savedApiKey = (settings: IBlogAutoSettings | null): string => {
  const [iv, tag, body] = (settings?.apiKey || '').split('.').map((part) => Buffer.from(part, 'base64'));
  if (!iv || !tag || !body) return '';
  try {
    const decipher = createDecipheriv('aes-256-gcm', cipherKey, iv);
    decipher.setAuthTag(tag);
    return Buffer.concat([decipher.update(body), decipher.final()]).toString('utf8');
  } catch {
    return '';
  }
};

/* ---------------------------------------------------------------- schedule */

/** India has no daylight saving, so a fixed shift gives the local date, weekday and hour. */
const inIndia = (date: Date) => {
  const local = new Date(date.getTime() + INDIA_OFFSET_MS);
  return { date: local.toISOString().slice(0, 10), weekday: String(local.getUTCDay()), hour: local.getUTCHours() };
};

type Schedule = Pick<IBlogAutoSettings, 'isActive' | 'days' | 'hour' | 'lastRunOn'>;

export const isDue = (settings: Schedule, now: Date): boolean => {
  const local = inIndia(now);
  return (
    settings.isActive &&
    settings.days.includes(local.weekday) &&
    local.hour >= settings.hour &&
    settings.lastRunOn !== local.date
  );
};

/** When the next post will be written. Null while automatic posts are off. */
export const nextRunAt = (settings: Schedule, now = new Date()): Date | null => {
  if (!settings.isActive) return null;
  if (isDue(settings, now)) return now;
  for (let ahead = 0; ahead <= 7; ahead += 1) {
    const day = inIndia(new Date(now.getTime() + ahead * DAY_MS));
    const at = new Date(Date.parse(`${day.date}T00:00:00Z`) + settings.hour * 60 * 60 * 1000 - INDIA_OFFSET_MS);
    if (at > now && settings.days.includes(day.weekday) && settings.lastRunOn !== day.date) return at;
  }
  return null;
};

/* ----------------------------------------------------------------- writing */

const freeSlug = async (title: string, keyword: string): Promise<string> => {
  const base = (toSlug(title) || toSlug(keyword) || 'post').slice(0, 190);
  for (let n = 1; ; n += 1) {
    const slug = n === 1 ? base : `${base}-${n}`;
    if (!(await BlogPost.exists({ slug }))) return slug;
  }
};

/** Marks the keyword as being written. Null when it is already being written or done. */
export const claimKeyword = (id: unknown): Promise<IBlogKeyword | null> =>
  BlogKeyword.findOneAndUpdate(
    { _id: id, status: { $in: ['waiting', 'failed'] } },
    { $set: { status: 'writing', error: '' } },
    { returnDocument: 'after' },
  ).exec();

/** Writes the post for a claimed keyword. Returns null, with the reason saved on the keyword, when it fails. */
export const writeForKeyword = async (keyword: IBlogKeyword): Promise<IBlogPost | null> => {
  try {
    const settings = await BlogAutoSettings.findOne({});
    const apiKey = savedApiKey(settings);
    if (!apiKey) throw new BlogWriterError('Add your Claude API key in the settings first.', true);
    const [products, posts] = await Promise.all([
      Product.find({ status: 'active' }),
      BlogPost.find().select('title').sort({ createdAt: -1 }),
    ]);
    const written = await writePost(apiKey, keyword.keyword, products, posts.map((post) => post.title));
    const cover = products.find((product) => product.slug === written.linkedSlugs[0]);
    const publish = settings?.autoPublish === true;
    const post = await BlogPost.create({
      title: written.title,
      slug: await freeSlug(written.title, keyword.keyword),
      excerpt: written.excerpt,
      content: written.contentHtml,
      coverImage: cover?.images?.[0] || cover?.imageUrl || '',
      seoTitle: written.seoTitle,
      seoDescription: written.seoDescription,
      status: publish ? 'published' : 'draft',
      publishedAt: publish ? new Date() : null,
    });
    await BlogKeyword.updateOne({ _id: keyword._id }, { $set: { status: 'done', postId: String(post._id), error: '' } });
    return post;
  } catch (error) {
    const known = error instanceof BlogWriterError;
    if (!known) console.error('[blog] automatic post failed:', error);
    // A missing key or credit is not the keyword's fault, so it keeps its place in the list.
    const attempts = keyword.attempts + (known && error.setup ? 0 : 1);
    await BlogKeyword.updateOne(
      { _id: keyword._id },
      {
        $set: {
          status: attempts >= MAX_ATTEMPTS ? 'failed' : 'waiting',
          attempts,
          error: known ? error.message : 'The post could not be saved. Try again.',
        },
      },
    );
    return null;
  }
};

/** Writes the next post when one is due. At most one a day, even with two servers running during a deploy. */
export const runDueAutoPost = async (now = new Date()): Promise<IBlogPost | null> => {
  await BlogKeyword.updateMany(
    { status: 'writing', updatedAt: { $lt: new Date(now.getTime() - STUCK_AFTER_MS) } },
    { $set: { status: 'waiting', error: 'Writing was interrupted. It will be tried again.' } },
  );
  const settings = await BlogAutoSettings.findOne({});
  if (!settings || !isDue(settings, now)) return null;
  const next = await BlogKeyword.findOne({ status: 'waiting' }).sort({ createdAt: 1, _id: 1 });
  if (!next) return null;
  const mine = await BlogAutoSettings.findOneAndUpdate(
    { _id: settings._id, lastRunOn: settings.lastRunOn },
    { $set: { lastRunOn: inIndia(now).date } },
  );
  if (!mine) return null;
  const keyword = await claimKeyword(next._id);
  return keyword ? writeForKeyword(keyword) : null;
};

export const startAutoBlog = (): void => {
  let running = false;
  const check = async () => {
    if (running) return;
    running = true;
    try {
      const post = await runDueAutoPost();
      if (post) console.log(`[blog] wrote "${post.title}" (${post.status})`);
    } catch (error) {
      console.error('[blog] automatic posts failed:', error instanceof Error ? error.message : error);
    } finally {
      running = false;
    }
  };
  setInterval(() => void check(), CHECK_EVERY_MS).unref();
  setTimeout(() => void check(), 90_000).unref();
};
