import { model, type Document } from '../db/odm.js';

export type BlogKeywordStatus = 'waiting' | 'writing' | 'done' | 'failed';

/** A search phrase the store wants a blog post for. Written in the order they were added. */
export interface IBlogKeyword extends Document {
  keyword: string;
  status: BlogKeywordStatus;
  /** The post written for this keyword. */
  postId: string;
  /** Why the last try did not work, in words for the admin. */
  error: string;
  attempts: number;
  createdAt: Date;
  updatedAt: Date;
}

export const BlogKeyword = model<IBlogKeyword>({
  name: 'BlogKeyword',
  table: 'blog_keywords',
  timestamps: true,
  fields: {
    keyword: { type: 'string', required: true, unique: true, trim: true, lowercase: true, maxlength: 150 },
    status: { type: 'string', enum: ['waiting', 'writing', 'done', 'failed'], default: 'waiting', index: true },
    postId: { type: 'string', default: '' },
    error: { type: 'string', default: '', maxlength: 500 },
    attempts: { type: 'number', default: 0 },
  },
});

export default BlogKeyword;
