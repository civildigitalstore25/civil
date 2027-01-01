import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import type { IProduct } from '../models/Product.js';

const CLAUDE_MODEL = 'claude-opus-5-6';
/** On Gemini's free plan. */
const GEMINI_MODEL = 'gemini-3.8-flash';
const OPENAI_MODEL = 'gpt-6.2-sol';
/** Overridable so tests can answer locally. */
const GEMINI_URL = process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com';
const OPENAI_URL = process.env.OPENAI_BASE_URL || 'https://api.openai.com';

const REQUEST_TIMEOUT_MS = 8 * 60 * 1000;
const MAX_TRIES = 3;
const RETRY_DELAY_MS = 5000;

const PostSchema = z.object({
  title: z.string(),
  excerpt: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
  contentHtml: z.string(),
});

export type WrittenPost = z.infer<typeof PostSchema>;

/** What to ask for: the instructions and the shape of the answer. */
export interface Task<T> {
  system: string;
  schema: z.ZodType<T>;
  schemaName: string;
}

const jsonSchema = (task: Task<unknown>) => {
  const { $schema: _, ...schema } = z.toJSONSchema(task.schema);
  return schema;
};

/** `userMessage` is safe to show to the admin. `setup` means no keyword can work until the admin fixes it. */
export class BlogWriterError extends Error {
  setup: boolean;

  constructor(userMessage: string, setup = false) {
    super(userMessage);
    this.setup = setup;
  }
}

const SYSTEM = `You write blog posts for Civil DigitalStore, an Indian online store that sells downloadable civil engineering files. Readers are civil engineers, site engineers, contractors and students in India, and most arrive from a Google search for the given keyword.

The post:
- Answers what someone searching for the keyword wants to know, near the top, then explains it fully. About 800 to 1200 words.
- Uses plain, direct English, metric units and rupees. Where the topic is a calculation, give the formula and one fully worked example, and check every step of the arithmetic.
- Uses the keyword naturally in the title, the first paragraph and one heading. Do not repeat it unnaturally.
- Never invents statistics, prices, reviews, customer stories, or claims about the store or its products. Name a code clause or table only when you are certain of it; otherwise name only the code. Market rates change, so say that example rates are examples.
- For anything that affects structural safety, says that the design must be checked by a qualified structural engineer.
- Links to one to three products from the supplied list where they truly help the reader, as <a href="/slug">. If none fit, link to none. Do not state product prices or describe features that the list does not give. Do not link anywhere else.

Fields:
- title: at most 70 characters.
- excerpt: one or two sentences, at most 200 characters.
- seoTitle: at most 60 characters.
- seoDescription: at most 155 characters.
- contentHtml: the body only, without the title. Use only h2, h3, p, ul, ol, li, strong, em and a. No tables, images, scripts or Markdown.`;

const POST_TASK: Task<WrittenPost> = { system: SYSTEM, schema: PostSchema, schemaName: 'blog_post' };

/** Only the store's own files are offered for linking, not third-party software. */
export const isLinkable = (product: Pick<IProduct, 'software' | 'status'>): boolean =>
  product.status === 'active' && ['projects', 'ebook'].includes(String(product.software || '').trim().toLowerCase());

const plain = (html: unknown): string => String(html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

const describe = (product: IProduct): string => {
  const about = plain(product.shortDescription || product.longDescription || product.detailsDescription).slice(0, 300);
  return `- /${product.slug}: ${product.name}${about ? `. ${about}` : ''}`;
};

const ALLOWED_TAGS = new Set(['h2', 'h3', 'p', 'ul', 'ol', 'li', 'strong', 'em', 'a', 'br']);

/** Keeps plain formatting and links to the given products. Everything else in the HTML is dropped. */
export const cleanHtml = (html: string, slugs: Set<string>): string => {
  const openLinks: boolean[] = [];
  return html
    .replace(/<(script|style|iframe)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:"[^"]*"|'[^']*'|[^'">])*)>|</g, (match, slash, name, attributes) => {
      if (match === '<') return '&lt;';
      const tag = String(name).toLowerCase();
      if (!ALLOWED_TAGS.has(tag)) return '';
      if (tag !== 'a') return `<${slash}${tag}>`;
      if (slash) return openLinks.pop() ? '</a>' : '';
      const slug = /\bhref\s*=\s*["']\/([a-z0-9-]+)\/?["']/i.exec(String(attributes))?.[1] ?? '';
      openLinks.push(slugs.has(slug));
      return slugs.has(slug) ? `<a href="/${slug}">` : '';
    })
    .trim();
};

/* --------------------------------------------------------------- providers */

/** What a provider sent back. `answer` is null when there is nothing usable. */
interface Reply<T> {
  answer: T | null;
  refused: boolean;
}

interface Provider {
  name: string;
  matchesKey: (apiKey: string) => boolean;
  ask: <T>(apiKey: string, task: Task<T>, prompt: string) => Promise<Reply<T>>;
}

const badKey = (name: string) => new BlogWriterError(`${name} did not accept the API key. Save a new key in the settings.`, true);
const limitReached = (name: string) =>
  new BlogWriterError(`The ${name} account has reached its limit or has no credit. Try again later or check that account.`, true);
const unreachable = (name: string) => new BlogWriterError(`Could not reach ${name}. Try again later.`);
const failed = (name: string) => new BlogWriterError(`${name} could not answer this time. Try again later.`);

const parseAnswer = <T>(task: Task<T>, text: string): T | null => {
  try {
    return task.schema.safeParse(JSON.parse(text)).data ?? null;
  } catch {
    return null;
  }
};

const askClaude: Provider['ask'] = async (apiKey, task, prompt) => {
  const client = new Anthropic({ apiKey });
  try {
    const reply = await client.beta.messages.parse({
      model: CLAUDE_MODEL,
      max_tokens: 16000,
      system: task.system,
      messages: [{ role: 'user', content: prompt }],
      output_config: { effort: 'medium', format: betaZodOutputFormat(task.schema) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
    return {
      answer: reply.stop_reason === 'end_turn' ? reply.parsed_output : null,
      refused: reply.stop_reason === 'refusal',
    };
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) throw badKey('Claude');
    if (error instanceof Anthropic.RateLimitError) throw limitReached('Claude');
    if (error instanceof Anthropic.APIConnectionError) throw unreachable('Claude');
    if (error instanceof Anthropic.APIError) {
      console.error('[blog] Claude request failed:', error.status, error.message);
      throw error.status === 402 || /credit balance/i.test(error.message) ? limitReached('Claude') : failed('Claude');
    }
    console.error('[blog] unusable reply from Claude:', error);
    return { answer: null, refused: false };
  }
};

/** POSTs JSON and returns the reply. A busy server (5xx) is tried again, which free plans need most. */
const postJson = async (name: string, url: string, headers: Record<string, string>, body: unknown): Promise<any> => {
  for (let attempt = 1; ; attempt += 1) {
    const response = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', ...headers },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    }).catch((error) => {
      console.error(`[blog] could not reach ${name}:`, error);
      throw unreachable(name);
    });
    const data: any = await response.json().catch(() => null);
    if (response.ok) return data;
    if (response.status >= 500 && attempt < MAX_TRIES) {
      await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS * attempt));
      continue;
    }
    console.error(`[blog] ${name} request failed:`, response.status, data?.error?.message);
    const invalidKey = JSON.stringify(data?.error?.details ?? '').includes('API_KEY_INVALID');
    if (response.status === 401 || response.status === 403 || invalidKey) throw badKey(name);
    if (response.status === 402 || response.status === 429) throw limitReached(name);
    throw failed(name);
  }
};

const askGemini: Provider['ask'] = async (apiKey, task, prompt) => {
  const data = await postJson('Gemini', `${GEMINI_URL}/v1beta/models/${GEMINI_MODEL}:generateContent`, { 'x-goog-api-key': apiKey }, {
    systemInstruction: { parts: [{ text: task.system }] },
    contents: [{ role: 'user', parts: [{ text: prompt }] }],
    generationConfig: { responseFormat: { text: { mimeType: 'APPLICATION_JSON', schema: jsonSchema(task) } } },
  });
  const candidate = data?.candidates?.[0];
  const text = (candidate?.content?.parts ?? [])
    .filter((part: any) => !part.thought && typeof part.text === 'string')
    .map((part: any) => part.text)
    .join('');
  return {
    answer: candidate?.finishReason === 'STOP' ? parseAnswer(task, text) : null,
    refused: Boolean(data?.promptFeedback?.blockReason) || candidate?.finishReason === 'SAFETY',
  };
};

const askChatGpt: Provider['ask'] = async (apiKey, task, prompt) => {
  const data = await postJson('ChatGPT', `${OPENAI_URL}/v1/responses`, { Authorization: `Bearer ${apiKey}` }, {
    model: OPENAI_MODEL,
    instructions: task.system,
    input: prompt,
    text: { format: { type: 'json_schema', name: task.schemaName, strict: true, schema: jsonSchema(task) } },
  });
  const parts = (data?.output ?? []).flatMap((item: any) => (item?.type === 'message' ? (item.content ?? []) : []));
  const text = parts.filter((part: any) => part.type === 'output_text').map((part: any) => part.text).join('');
  return {
    answer: data?.status === 'completed' ? parseAnswer(task, text) : null,
    refused: parts.some((part: any) => part.type === 'refusal'),
  };
};

const PROVIDERS: Provider[] = [
  { name: 'Claude', matchesKey: (key) => key.startsWith('sk-ant-'), ask: askClaude },
  { name: 'Gemini', matchesKey: (key) => /^(AIza|AQ\.)/.test(key), ask: askGemini },
  { name: 'ChatGPT', matchesKey: (key) => key.startsWith('sk-'), ask: askChatGpt },
];

/** The service a key belongs to, told from how it starts. Undefined when it is not a key we can use. */
export const providerForKey = (apiKey: string): Provider | undefined =>
  /^[\w.-]{30,300}$/.test(apiKey) ? PROVIDERS.find((provider) => provider.matchesKey(apiKey)) : undefined;

export const writePost = async (
  apiKey: string,
  keyword: string,
  products: IProduct[],
  existingTitles: string[],
): Promise<WrittenPost & { linkedSlugs: string[] }> => {
  const linkable = products.filter(isLinkable);
  const provider = providerForKey(apiKey);
  if (!provider) throw new BlogWriterError('Save a Gemini, ChatGPT or Claude API key in the settings.', true);
  const incomplete = `${provider.name} sent an incomplete post. Try again.`;
  const { answer: post, refused } = await provider.ask(
    apiKey,
    POST_TASK,
    [
      `Keyword: ${keyword}`,
      `Products you may link to:\n${linkable.map(describe).join('\n') || '(none)'}`,
      `Posts already on the blog. Cover something they do not:\n${existingTitles.map((title) => `- ${title}`).join('\n') || '(none)'}`,
    ].join('\n\n'),
  );
  if (!post) {
    console.error(`[blog] no usable post from ${provider.name}`, refused ? '(declined)' : '');
    throw new BlogWriterError(refused ? `${provider.name} declined to write about this keyword. Try different words.` : incomplete);
  }
  const contentHtml = cleanHtml(post.contentHtml, new Set(linkable.map((product) => product.slug)));
  if (!plain(post.title) || plain(contentHtml).length < 500) {
    throw new BlogWriterError(incomplete);
  }
  return {
    title: plain(post.title).slice(0, 200),
    excerpt: plain(post.excerpt).slice(0, 500),
    seoTitle: plain(post.seoTitle).slice(0, 200),
    seoDescription: plain(post.seoDescription).slice(0, 500),
    contentHtml,
    linkedSlugs: [...contentHtml.matchAll(/<a href="\/([a-z0-9-]+)">/g)].map((found) => found[1]!),
  };
};
