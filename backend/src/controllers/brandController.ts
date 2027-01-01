import type { Request, Response } from 'express';
import Brand, { type IBrand, type IBrandCategory } from '../models/Brand.js';
import Product from '../models/Product.js';
import { DEFAULT_BRANDS } from '../constants/defaultBrands.js';

const toSlug = (value: string): string =>
  value
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');

const ensureDefaults = async (): Promise<void> => {
  const count = await Brand.countDocuments();
  if (count > 0) return;
  await Brand.insertMany(
    DEFAULT_BRANDS.map((brand) => ({
      name: brand.name,
      slug: toSlug(brand.name),
      categories: brand.categories.map((name) => ({ name, slug: toSlug(name) })),
    })),
  );
};

export const getBrands = async (_req: Request, res: Response): Promise<void> => {
  await ensureDefaults();
  const brands = await Brand.find().sort({ name: 1 });
  res.json({ success: true, brands });
};

export const createBrand = async (req: Request, res: Response): Promise<void> => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400).json({ success: false, message: 'Brand name is required' });
    return;
  }
  const slug = toSlug(String(req.body.slug || '').trim() || name);
  if (!slug) {
    res.status(400).json({ success: false, message: 'Brand slug is required' });
    return;
  }
  const existing = await Brand.findOne({ slug });
  if (existing) {
    res.status(400).json({ success: false, message: 'That brand slug already exists' });
    return;
  }
  const brand = await Brand.create({ name, slug, categories: [] });
  res.status(201).json({ success: true, brand });
};

export const addBrandCategory = async (req: Request, res: Response): Promise<void> => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400).json({ success: false, message: 'Category name is required' });
    return;
  }
  const brand = await Brand.findById(req.params.id);
  if (!brand) {
    res.status(404).json({ success: false, message: 'Brand not found' });
    return;
  }
  const slug = toSlug(String(req.body.slug || '').trim() || name);
  if (!slug) {
    res.status(400).json({ success: false, message: 'Category slug is required' });
    return;
  }
  if (brand.categories.some((item) => item.slug === slug)) {
    res.status(400).json({ success: false, message: 'That category slug already exists in this brand' });
    return;
  }
  brand.categories.push({ name, slug });
  await brand.save();
  res.status(201).json({ success: true, brand });
};

const sameName = (a: string, b: string): boolean => a.trim().toLowerCase() === b.trim().toLowerCase();

/** Products store names rather than brand ids, and the store accepts either the exact name or its slug. */
const refersTo = (value: unknown, item: { name: string; slug: string }): boolean => {
  const text = String(value || '').trim();
  return Boolean(text) && (sameName(text, item.name) || toSlug(text) === item.slug);
};

const BRAND_FIELDS = ['brand', 'software', 'company'] as const;

/** Put the new brand name on every product of the brand, drafts and trash included. */
const renameBrandOnProducts = async (brand: IBrand, name: string): Promise<number> => {
  const products = await Product.find().select('brand software company');
  const changed = new Set<string>();
  for (const field of BRAND_FIELDS) {
    const ids = products.filter((product) => refersTo(product[field], brand)).map((product) => String(product._id));
    if (ids.length === 0) continue;
    await Product.updateMany({ _id: { $in: ids } }, { $set: { [field]: name } });
    ids.forEach((id) => changed.add(id));
  }
  return changed.size;
};

/** Put the new category name on this brand's products; another brand may have a category with the same name. */
const renameCategoryOnProducts = async (brand: IBrand, category: IBrandCategory, name: string): Promise<number> => {
  const products = await Product.find().select('brand software company category categorySlug');
  const ids = products
    .filter((product) => {
      const productBrand = product.brand || product.software || product.company;
      if (productBrand && !refersTo(productBrand, brand)) return false;
      return refersTo(product.category, category) || product.categorySlug === category.slug;
    })
    .map((product) => String(product._id));
  if (ids.length > 0) {
    await Product.updateMany({ _id: { $in: ids } }, { $set: { category: name, categorySlug: category.slug } });
  }
  return ids.length;
};

/** Change a brand's name. Its slug stays, so links to its page keep working. */
export const renameBrand = async (req: Request, res: Response): Promise<void> => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400).json({ success: false, message: 'Brand name is required' });
    return;
  }
  const brands = await Brand.find();
  const brand = brands.find((item) => String(item._id) === req.params.id);
  if (!brand) {
    res.status(404).json({ success: false, message: 'Brand not found' });
    return;
  }
  if (brands.some((item) => item !== brand && refersTo(name, item))) {
    res.status(400).json({ success: false, message: 'Another brand already uses that name' });
    return;
  }
  // Products first: if this stops halfway, saving again finishes the job.
  const updatedProducts = await renameBrandOnProducts(brand, name);
  brand.name = name;
  await brand.save();
  res.json({ success: true, brand, updatedProducts });
};

/** Change a category's name. Its slug stays, so links to its page keep working. */
export const renameBrandCategory = async (req: Request, res: Response): Promise<void> => {
  const name = String(req.body.name || '').trim();
  if (!name) {
    res.status(400).json({ success: false, message: 'Category name is required' });
    return;
  }
  const brand = await Brand.findById(req.params.id);
  const category = brand?.categories.find((item) => item.slug === req.params.slug);
  if (!brand || !category) {
    res.status(404).json({ success: false, message: 'Category not found' });
    return;
  }
  if (brand.categories.some((item) => item.slug !== category.slug && refersTo(name, item))) {
    res.status(400).json({ success: false, message: 'Another category in this brand already uses that name' });
    return;
  }
  const updatedProducts = await renameCategoryOnProducts(brand, category, name);
  brand.categories = brand.categories.map((item) => (item.slug === category.slug ? { name, slug: item.slug } : item));
  await brand.save();
  res.json({ success: true, brand, updatedProducts });
};

export const deleteBrandCategory = async (req: Request, res: Response): Promise<void> => {
  const brand = await Brand.findById(req.params.id);
  if (!brand) {
    res.status(404).json({ success: false, message: 'Brand not found' });
    return;
  }
  brand.categories = brand.categories.filter((item) => item.slug !== req.params.slug);
  await brand.save();
  res.json({ success: true, brand });
};

export const deleteBrand = async (req: Request, res: Response): Promise<void> => {
  const brand = await Brand.findByIdAndDelete(req.params.id);
  if (!brand) {
    res.status(404).json({ success: false, message: 'Brand not found' });
    return;
  }
  res.json({ success: true });
};
