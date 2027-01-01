import { apiRequest } from './apiClient';
import type { BlogPostStatus } from './blogApi';

export interface AutoBlogKeyword {
  id: string;
  keyword: string;
  status: 'waiting' | 'writing' | 'done' | 'failed';
  error: string;
  /** Null until it is written, and again if the post is deleted. */
  post: { id: string; title: string; slug: string; status: BlogPostStatus } | null;
}

export interface AutoBlogForm {
  isActive: boolean;
  autoPublish: boolean;
  /** 0 is Sunday. */
  days: number[];
  /** 0 to 23, India time. */
  hour: number;
}

export interface AutoBlogState {
  settings: AutoBlogForm & {
    /** Last characters of the saved API key, or '' when none is saved. */
    keyEnding: string;
    /** The AI service the saved key belongs to, or ''. */
    provider: string;
    nextRunAt: string | null;
  };
  keywords: AutoBlogKeyword[];
}

const call = async (path = '', method = 'GET', body?: unknown): Promise<AutoBlogState> => {
  const result = await apiRequest<AutoBlogState & { success?: boolean; message?: string }>(`/blog-auto${path}`, {
    method,
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  }).catch(() => null);
  if (!result) throw new Error('Could not reach the store. Check your connection and try again.');
  const { response, data } = result;
  if (!response.ok || !data.success) throw new Error(data.message || 'Something went wrong. Please try again.');
  return data;
};

export const blogAutoApi = {
  get: () => call(),
  save: (form: AutoBlogForm & { apiKey: string }) => call('', 'PUT', form),
  addKeywords: (keywords: string) => call('/keywords', 'POST', { keywords }),
  removeKeyword: (id: string) => call(`/keywords/${id}`, 'DELETE'),
  writeNow: (id: string) => call(`/keywords/${id}/write`, 'POST', {}),
};
