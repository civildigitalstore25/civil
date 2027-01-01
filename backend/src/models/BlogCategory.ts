import { model, type Document } from '../db/odm.js';

export interface IBlogCategory extends Document {
  name: string;
  slug: string;
}

export const BlogCategory = model<IBlogCategory>({
  name: 'BlogCategory',
  table: 'blog_categories',
  timestamps: true,
  fields: {
    name: { type: 'string', required: true, trim: true, maxlength: 60 },
    slug: { type: 'string', required: true, unique: true, trim: true, lowercase: true, maxlength: 100 },
  },
});

export default BlogCategory;
