import { model, type Document } from '../db/odm.js';

export type BlogPostStatus = 'draft' | 'published';

export interface IBlogPost extends Document {
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  /** Id of a BlogCategory, or '' for none. */
  categoryId: string;
  seoTitle: string;
  seoDescription: string;
  status: BlogPostStatus;
  publishedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export const BlogPost = model<IBlogPost>({
  name: 'BlogPost',
  table: 'blog_posts',
  timestamps: true,
  fields: {
    title: { type: 'string', required: true, trim: true, maxlength: 200 },
    slug: { type: 'string', required: true, unique: true, trim: true, lowercase: true, maxlength: 200 },
    excerpt: { type: 'string', default: '', trim: true, maxlength: 500 },
    content: { type: 'string', default: '', long: true },
    coverImage: { type: 'string', default: '', trim: true },
    categoryId: { type: 'string', default: '', trim: true },
    seoTitle: { type: 'string', default: '', trim: true, maxlength: 200 },
    seoDescription: { type: 'string', default: '', trim: true, maxlength: 500 },
    status: { type: 'string', enum: ['draft', 'published'], default: 'draft', index: true },
    publishedAt: { type: 'date', default: null },
  },
});

export default BlogPost;
