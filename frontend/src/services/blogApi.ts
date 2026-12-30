import { apiRequest } from './apiClient';

export type BlogPostStatus = 'draft' | 'published';

export interface BlogPostSummary {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  coverImage: string;
  status: BlogPostStatus;
  publishedAt: string | null;
  updatedAt: string;
}

export interface BlogPost extends BlogPostSummary {
  content: string;
  seoTitle: string;
  seoDescription: string;
}

export type BlogPostInput = Pick<
  BlogPost,
  'title' | 'slug' | 'excerpt' | 'content' | 'coverImage' | 'seoTitle' | 'seoDescription' | 'status'
>;

interface BlogResponse {
  success: boolean;
  posts?: BlogPostSummary[];
  post?: BlogPost;
  message?: string;
}

const requestList = async (path: string): Promise<BlogPostSummary[]> => {
  const { response, data } = await apiRequest<BlogResponse>(path);
  if (!response.ok || !data.posts) throw new Error(data.message || 'Could not load posts');
  return data.posts;
};

const requestPost = async (path: string, options?: RequestInit): Promise<BlogPost> => {
  const { response, data } = await apiRequest<BlogResponse>(path, options);
  if (!response.ok || !data.post) throw new Error(data.message || 'Could not save or load the post');
  return data.post;
};

export const blogApi = {
  listPublished: () => requestList('/blog'),
  listAll: () => requestList('/blog/manage'),
  getById: (id: string) => requestPost(`/blog/manage/${encodeURIComponent(id)}`),

  /** Resolves to null when there is no such post. */
  async getBySlug(slug: string): Promise<BlogPost | null> {
    const { response, data } = await apiRequest<BlogResponse>(`/blog/slug/${encodeURIComponent(slug)}`);
    if (response.status === 404) return null;
    if (!response.ok || !data.post) throw new Error(data.message || 'Could not load the post');
    return data.post;
  },

  create: (input: BlogPostInput) => requestPost('/blog', { method: 'POST', body: JSON.stringify(input) }),
  update: (id: string, input: Partial<BlogPostInput>) =>
    requestPost(`/blog/${id}`, { method: 'PUT', body: JSON.stringify(input) }),

  async remove(id: string): Promise<void> {
    const { response, data } = await apiRequest<BlogResponse>(`/blog/${id}`, { method: 'DELETE' });
    if (!response.ok) throw new Error(data.message || 'Could not delete the post');
  },
};
