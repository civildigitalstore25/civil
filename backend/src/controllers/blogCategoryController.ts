import type { Request, Response } from 'express';
import BlogCategory, { type IBlogCategory } from '../models/BlogCategory.js';
import BlogPost from '../models/BlogPost.js';
import { toSlug } from '../utils/blogSlug.js';

const MAX_NAME = 60;

const present = (category: IBlogCategory, posts = 0) => ({
  id: String(category._id),
  name: category.name,
  slug: category.slug,
  posts,
});

/** The cleaned name, or a message when it cannot be used. */
const readName = (value: unknown, others: IBlogCategory[]): { name: string } | { problem: string } => {
  const name = String(value ?? '').trim().replace(/\s+/g, ' ');
  if (!name) return { problem: 'Enter a category name.' };
  if (name.length > MAX_NAME) return { problem: `Use at most ${MAX_NAME} characters.` };
  if (others.some((other) => other.name.toLowerCase() === name.toLowerCase())) {
    return { problem: 'This category already exists.' };
  }
  return { name };
};

const freeSlug = (name: string, others: IBlogCategory[]): string => {
  const base = toSlug(name) || 'category';
  const taken = new Set(others.map((other) => other.slug));
  let slug = base;
  for (let n = 2; taken.has(slug); n += 1) slug = `${base}-${n}`;
  return slug;
};

export const getBlogCategories = async (_req: Request, res: Response): Promise<void> => {
  const [categories, posts] = await Promise.all([
    BlogCategory.find().sort({ name: 1 }),
    BlogPost.find().select('categoryId'),
  ]);
  const counts = new Map<string, number>();
  for (const { categoryId } of posts) counts.set(categoryId, (counts.get(categoryId) ?? 0) + 1);
  res.json({
    success: true,
    categories: categories.map((category) => present(category, counts.get(String(category._id)) ?? 0)),
  });
};

export const createBlogCategory = async (req: Request, res: Response): Promise<void> => {
  const others = await BlogCategory.find();
  const result = readName(req.body?.name, others);
  if ('problem' in result) {
    res.status(400).json({ success: false, message: result.problem });
    return;
  }
  const category = await BlogCategory.create({ name: result.name, slug: freeSlug(result.name, others) });
  res.status(201).json({ success: true, category: present(category) });
};

/** Renaming keeps the page address, so links already shared keep working. */
export const renameBlogCategory = async (req: Request, res: Response): Promise<void> => {
  const all = await BlogCategory.find();
  const category = all.find((item) => String(item._id) === req.params.id);
  if (!category) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }
  const result = readName(req.body?.name, all.filter((item) => item !== category));
  if ('problem' in result) {
    res.status(400).json({ success: false, message: result.problem });
    return;
  }
  category.name = result.name;
  await category.save();
  res.json({ success: true, category: present(category) });
};

/** Posts of a deleted category stay, without a category. */
export const deleteBlogCategory = async (req: Request, res: Response): Promise<void> => {
  const category = await BlogCategory.findByIdAndDelete(req.params.id);
  if (!category) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }
  await BlogPost.updateMany({ categoryId: String(category._id) }, { $set: { categoryId: '' } });
  res.json({ success: true });
};
