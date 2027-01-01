import type { Request, Response } from 'express';
import BlogAutoSettings from '../models/BlogAutoSettings.js';
import BlogKeyword from '../models/BlogKeyword.js';
import BlogPost from '../models/BlogPost.js';
import { providerForKey } from '../services/blogWriter.js';
import { claimKeyword, encryptKey, nextRunAt, savedApiKey, writeForKeyword } from '../services/blogAuto.js';

const MAX_KEYWORDS = 500;
const MAX_KEYWORD_LENGTH = 150;
const WEEKDAYS = ['0', '1', '2', '3', '4', '5', '6'];

const fail = (res: Response, status: number, message: string) => {
  res.status(status).json({ success: false, message });
};

const loadSettings = async () => (await BlogAutoSettings.findOne({})) ?? new BlogAutoSettings({});

const sendState = async (res: Response, status = 200) => {
  const [settings, keywords, posts] = await Promise.all([
    loadSettings(),
    BlogKeyword.find().sort({ createdAt: 1, _id: 1 }),
    BlogPost.find().select('title slug status'),
  ]);
  const postsById = new Map(posts.map((post) => [String(post._id), post]));
  const apiKey = savedApiKey(settings);
  res.status(status).json({
    success: true,
    settings: {
      isActive: settings.isActive,
      autoPublish: settings.autoPublish,
      days: settings.days.map(Number),
      hour: settings.hour,
      keyEnding: apiKey.slice(-4),
      provider: providerForKey(apiKey)?.name ?? '',
      nextRunAt: nextRunAt(settings),
    },
    keywords: keywords.map((item) => {
      const post = postsById.get(item.postId);
      return {
        id: String(item._id),
        keyword: item.keyword,
        status: item.status,
        error: item.error || '',
        post: post ? { id: String(post._id), title: post.title, slug: post.slug, status: post.status } : null,
      };
    }),
  });
};

export const getAutoBlog = async (_req: Request, res: Response): Promise<void> => sendState(res);

/** PUT /api/blog-auto { isActive, autoPublish, days, hour, apiKey? } - an empty apiKey keeps the saved one. */
export const updateAutoBlog = async (req: Request, res: Response): Promise<void> => {
  const body = (req.body ?? {}) as Record<string, unknown>;
  const days = Array.isArray(body.days) ? WEEKDAYS.filter((day) => (body.days as unknown[]).map(String).includes(day)) : [];
  const hour = Number(body.hour);
  const apiKey = typeof body.apiKey === 'string' ? body.apiKey.trim() : '';
  if (!days.length) return fail(res, 400, 'Choose at least one day.');
  if (!Number.isInteger(hour) || hour < 0 || hour > 23) return fail(res, 400, 'Choose a time.');
  if (apiKey && !providerForKey(apiKey)) {
    return fail(res, 400, 'That does not look like an API key. Gemini keys start with "AIza" or "AQ.", ChatGPT and Claude keys with "sk-".');
  }
  const settings = await loadSettings();
  if (body.isActive === true && !apiKey && !savedApiKey(settings)) {
    return fail(res, 400, 'Add your AI key before turning automatic posts on.');
  }
  settings.isActive = body.isActive === true;
  settings.autoPublish = body.autoPublish === true;
  settings.days = days;
  settings.hour = hour;
  if (apiKey) settings.apiKey = encryptKey(apiKey);
  await settings.save();
  await sendState(res);
};

/** POST /api/blog-auto/keywords { keywords: "one per line" } - ones already in the list are skipped. */
export const addKeywords = async (req: Request, res: Response): Promise<void> => {
  const lines = String(req.body?.keywords ?? '')
    .split(/[\n,]/)
    .map((line) => line.trim().replace(/\s+/g, ' ').toLowerCase())
    .filter(Boolean);
  if (!lines.length) return fail(res, 400, 'Type at least one keyword.');
  const tooLong = lines.find((line) => line.length > MAX_KEYWORD_LENGTH);
  if (tooLong) return fail(res, 400, `This keyword is too long: "${tooLong.slice(0, 60)}..."`);
  const known = new Set((await BlogKeyword.find().select('keyword')).map((item) => item.keyword));
  const fresh = [...new Set(lines)].filter((line) => !known.has(line));
  if (known.size + fresh.length > MAX_KEYWORDS) return fail(res, 400, `The list can hold ${MAX_KEYWORDS} keywords.`);
  const start = Date.now();
  for (const [index, keyword] of fresh.entries()) {
    try {
      // One second apart, so the list keeps the order they were typed in.
      await BlogKeyword.create({ keyword, createdAt: new Date(start + index * 1000) });
    } catch (error) {
      if ((error as { code?: number }).code !== 11000) throw error;
    }
  }
  await sendState(res, 201);
};

export const deleteKeyword = async (req: Request, res: Response): Promise<void> => {
  const removed = await BlogKeyword.findOneAndDelete({ _id: req.params.id, status: { $ne: 'writing' } });
  if (!removed) return fail(res, 409, 'This keyword is being written or was already removed.');
  await sendState(res);
};

/** POST /api/blog-auto/keywords/:id/write - starts writing and answers at once, since a post takes a minute or two. */
export const writeKeywordNow = async (req: Request, res: Response): Promise<void> => {
  if (!savedApiKey(await BlogAutoSettings.findOne({}))) return fail(res, 400, 'Add your AI key first.');
  const keyword = await claimKeyword(req.params.id);
  if (!keyword) return fail(res, 409, 'This keyword is already being written or done.');
  void writeForKeyword(keyword).catch((error) => console.error('[blog] could not save the result:', error));
  await sendState(res, 202);
};
