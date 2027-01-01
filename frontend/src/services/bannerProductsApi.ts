import { apiRequest } from './apiClient';

const TIMEOUT_MS = 2500;

export interface BannerPick {
  productId: string;
  /** Text on the product's button. Empty shows the product name. */
  label: string;
}

interface BannerProductsResponse {
  picks?: BannerPick[];
  message?: string;
}

const read = async (options?: RequestInit): Promise<BannerPick[]> => {
  const { response, data } = await apiRequest<BannerProductsResponse>('/banners/products', options);
  if (!response.ok || !Array.isArray(data.picks)) throw new Error(data.message || 'Could not load the banner products');
  return data.picks;
};

export const bannerProductsApi = {
  /** The admin's picks in order. Empty means the banner follows the best sellers. */
  get: () => read(),
  save: (picks: BannerPick[]) => read({ method: 'PUT', body: JSON.stringify({ picks }) }),
  /** For the home page, which must not wait or fail on this list. */
  getForHome: () => read({ signal: AbortSignal.timeout(TIMEOUT_MS) }).catch((): BannerPick[] => []),
};
