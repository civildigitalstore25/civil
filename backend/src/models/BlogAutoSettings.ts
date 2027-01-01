import { model, type Document } from '../db/odm.js';

/** Automatic blog posts. The store keeps a single row. */
export interface IBlogAutoSettings extends Document {
  isActive: boolean;
  /** false: new posts are saved as drafts until an admin publishes them. */
  autoPublish: boolean;
  /** Days to write on, India time. "0" is Sunday. */
  days: string[];
  /** Hour to write at, 0 to 23, India time. */
  hour: number;
  /** Gemini, ChatGPT or Claude API key, encrypted. Never sent to the browser. */
  apiKey: string;
  /** India date (YYYY-MM-DD) of the last scheduled run, so there is never more than one a day. */
  lastRunOn: string;
}

export const BlogAutoSettings = model<IBlogAutoSettings>({
  name: 'BlogAutoSettings',
  table: 'blog_auto_settings',
  timestamps: true,
  fields: {
    isActive: { type: 'boolean', default: false },
    autoPublish: { type: 'boolean', default: false },
    days: { type: 'array', of: 'string', default: () => ['1', '4'] },
    hour: { type: 'number', default: 10 },
    apiKey: { type: 'string', default: '', long: true },
    lastRunOn: { type: 'string', default: '' },
  },
});

export default BlogAutoSettings;
