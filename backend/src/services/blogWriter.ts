import Anthropic from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { z } from 'zod';
import type { IProduct } from '../models/Product.js';

const MODEL = 'claude-opus-5-6';

const PostSchema = z.object({
  title: z.string(),
  excerpt: z.string(),
  seoTitle: z.string(),
  seoDescription: z.string(),
  contentHtml: z.string(),
});

export type WrittenPost = z.infer<typeof PostSchema>;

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

const askClaude = async (apiKey: string, prompt: string) => {
  const client = new Anthropic({ apiKey });
  try {
    return await client.beta.messages.parse({
      model: MODEL,
      max_tokens: 16000,
      system: SYSTEM,
      messages: [{ role: 'user', content: prompt }],
      output_config: { effort: 'medium', format: betaZodOutputFormat(PostSchema) },
      betas: ['server-side-fallback-2026-07-01'],
      fallbacks: 'default',
    });
  } catch (error) {
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError) {
      throw new BlogWriterError('Claude did not accept the API key. Save a new key in the settings.', true);
    }
    if (error instanceof Anthropic.RateLimitError) {
      throw new BlogWriterError('The Claude account has reached its limit. Try again later.', true);
    }
    if (error instanceof Anthropic.APIConnectionError) {
      throw new BlogWriterError('Could not reach Claude. Try again later.');
    }
    if (error instanceof Anthropic.APIError) {
      console.error('[blog] Claude request failed:', error.status, error.message);
      if (error.status === 402 || /credit balance/i.test(error.message)) {
        throw new BlogWriterError('The Claude account has no credit left. Add credit, then try again.', true);
      }
      throw new BlogWriterError('Claude could not write the post this time. Try again later.');
    }
    console.error('[blog] unusable reply from Claude:', error);
    throw new BlogWriterError('Claude sent an incomplete post. Try again.');
  }
};

export const writePost = async (
  apiKey: string,
  keyword: string,
  products: IProduct[],
  existingTitles: string[],
): Promise<WrittenPost & { linkedSlugs: string[] }> => {
  const linkable = products.filter(isLinkable);
  const reply = await askClaude(
    apiKey,
    [
      `Keyword: ${keyword}`,
      `Products you may link to:\n${linkable.map(describe).join('\n') || '(none)'}`,
      `Posts already on the blog. Cover something they do not:\n${existingTitles.map((title) => `- ${title}`).join('\n') || '(none)'}`,
    ].join('\n\n'),
  );
  const post = reply.parsed_output;
  if (reply.stop_reason !== 'end_turn' || !post) {
    console.error('[blog] no usable post, stop reason:', reply.stop_reason);
    throw new BlogWriterError(
      reply.stop_reason === 'refusal'
        ? 'Claude declined to write about this keyword. Try different words.'
        : 'Claude sent an incomplete post. Try again.',
    );
  }
  const contentHtml = cleanHtml(post.contentHtml, new Set(linkable.map((product) => product.slug)));
  if (!plain(post.title) || plain(contentHtml).length < 500) {
    throw new BlogWriterError('Claude sent an incomplete post. Try again.');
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
