import type { Request, Response } from 'express';
import BlogPost, { type IBlogPost } from '../models/BlogPost.js';
import BlogCategory, { type IBlogCategory } from '../models/BlogCategory.js';
import { ValidationError } from '../db/odm.js';
import type { AuthRequest } from '../middlewares/authMiddleware.js';
import { toSlug } from '../utils/blogSlug.js';

const TEXT_FIELDS = ['title', 'excerpt', 'content', 'coverImage', 'seoTitle', 'seoDescription'] as const;

type Categories = Map<string, IBlogCategory>;

const loadCategories = async (): Promise<Categories> =>
  new Map((await BlogCategory.find()).map((category) => [String(category._id), category]));

const presentCategory = (category?: IBlogCategory) =>
  category ? { id: String(category._id), name: category.name, slug: category.slug } : null;

const presentSummary = (post: IBlogPost, categories: Categories) => ({
  id: String(post._id),
  title: post.title,
  slug: post.slug,
  excerpt: post.excerpt || '',
  coverImage: post.coverImage || '',
  category: presentCategory(categories.get(post.categoryId)),
  status: post.status,
  publishedAt: post.publishedAt,
  updatedAt: post.updatedAt,
});

const present = async (post: IBlogPost) => ({
  ...presentSummary(post, await loadCategories()),
  content: post.content || '',
  seoTitle: post.seoTitle || '',
  seoDescription: post.seoDescription || '',
});

const hasText = (html: string): boolean =>
  /<img\b/i.test(html) || html.replace(/<[^>]+>|&nbsp;/g, '').trim().length > 0;

/** Copies the request onto the post. Returns a message when the input cannot be saved. */
const applyInput = async (post: IBlogPost, body: Record<string, unknown>): Promise<string | null> => {
  for (const field of TEXT_FIELDS) {
    if (body[field] !== undefined) post[field] = String(body[field] ?? '').trim();
  }
  if (!post.title) return 'Title is required.';

  if (body.slug !== undefined || !post.slug) post.slug = toSlug(body.slug) || toSlug(post.title);
  if (!post.slug) return 'Add a page address using English letters or numbers.';

  if (body.categoryId !== undefined) {
    const categoryId = String(body.categoryId ?? '');
    if (categoryId && !(await BlogCategory.findById(categoryId))) {
      return 'This category no longer exists. Choose another one.';
    }
    post.categoryId = categoryId;
  }

  if (body.status !== undefined) {
    if (body.status !== 'draft' && body.status !== 'published') return 'Status must be draft or published.';
    post.status = body.status;
  }
  if (post.status === 'published') {
    if (!hasText(post.content || '')) return 'Write the post before publishing it.';
    if (!post.publishedAt) post.publishedAt = new Date();
  }
  return null;
};

const saveAndRespond = async (post: IBlogPost, res: Response, status: number): Promise<void> => {
  try {
    await post.save();
  } catch (error) {
    if ((error as { code?: number }).code === 11000) {
      res.status(409).json({ success: false, message: 'Another post already uses this page address.' });
      return;
    }
    if (error instanceof ValidationError) {
      res.status(400).json({ success: false, message: error.message });
      return;
    }
    throw error;
  }
  res.status(status).json({ success: true, post: await present(post) });
};

const LIST_FIELDS = 'title slug excerpt coverImage categoryId status publishedAt updatedAt';

export const getPublishedPosts = async (_req: Request, res: Response): Promise<void> => {
  const [posts, categories] = await Promise.all([
    BlogPost.find({ status: 'published' }).select(LIST_FIELDS).sort({ publishedAt: -1 }),
    loadCategories(),
  ]);
  res.json({ success: true, posts: posts.map((post) => presentSummary(post, categories)) });
};

export const getAllPosts = async (_req: Request, res: Response): Promise<void> => {
  const [posts, categories] = await Promise.all([
    BlogPost.find().select(LIST_FIELDS).sort({ updatedAt: -1 }),
    loadCategories(),
  ]);
  res.json({ success: true, posts: posts.map((post) => presentSummary(post, categories)) });
};

/** Drafts are only returned to signed-in admins, so they can preview before publishing. */
export const getPostBySlug = async (req: AuthRequest, res: Response): Promise<void> => {
  const post = await BlogPost.findOne({ slug: String(req.params.slug || '').toLowerCase() });
  const isAdmin = req.user?.role === 'admin' || req.user?.role === 'superadmin';
  if (!post || (post.status !== 'published' && !isAdmin)) {
    res.status(404).json({ success: false, message: 'Post not found' });
    return;
  }
  res.json({ success: true, post: await present(post) });
};

export const getPostById = async (req: Request, res: Response): Promise<void> => {
  const post = await BlogPost.findById(req.params.id);
  if (!post) {
    res.status(404).json({ success: false, message: 'Post not found' });
    return;
  }
  res.json({ success: true, post: await present(post) });
};

export const createPost = async (req: Request, res: Response): Promise<void> => {
  const post = new BlogPost({}) as IBlogPost;
  const problem = await applyInput(post, req.body ?? {});
  if (problem) {
    res.status(400).json({ success: false, message: problem });
    return;
  }
  await saveAndRespond(post, res, 201);
};

export const updatePost = async (req: Request, res: Response): Promise<void> => {
  const post = await BlogPost.findById(req.params.id);
  if (!post) {
    res.status(404).json({ success: false, message: 'Post not found' });
    return;
  }
  const problem = await applyInput(post, req.body ?? {});
  if (problem) {
    res.status(400).json({ success: false, message: problem });
    return;
  }
  await saveAndRespond(post, res, 200);
};

export const deletePost = async (req: Request, res: Response): Promise<void> => {
  const post = await BlogPost.findByIdAndDelete(req.params.id);
  if (!post) {
    res.status(404).json({ success: false, message: 'Post not found' });
    return;
  }
  res.json({ success: true });
};
