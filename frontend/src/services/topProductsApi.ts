import { apiRequest } from './apiClient';

const TIMEOUT_MS = 2500;

/** Slugs of products on sale, highest paid sales value first. Empty when the list can't be loaded in time. */
export async function fetchTopProductSlugs(): Promise<string[]> {
  try {
    const { response, data } = await apiRequest<{ slugs?: string[] }>('/orders/top-products', {
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return response.ok && Array.isArray(data.slugs) ? data.slugs : [];
  } catch {
    return [];
  }
}
