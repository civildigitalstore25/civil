import { apiRequest } from './apiClient';
import type { Product } from '../types/product';

export interface ProductSuggestion {
  id: string;
  name: string;
  slug: string;
  image: string;
  brand: string;
  category: string;
  software: string;
  price: number;
  isFree: boolean;
}

export interface ProductSearchParams {
  search?: string;
  category?: string;
  software?: string;
  brand?: string;
  sort?: string;
  isBestSeller?: boolean;
  limit?: number;
}

/** A product in the admin trash, with the status it returns to when restored. */
export type TrashedProduct = Product & { statusBeforeTrash?: string; trashedAt?: string | null };

interface ProductListResponse {
  success: boolean;
  products?: Product[];
  message?: string;
}

interface ProductMutationResponse {
  success: boolean;
  product?: Product;
  message?: string;
  error?: string;
}

const emptySpec = {
  format: '',
  fileSize: '',
  software: '',
  version: '',
  compatibility: '',
  delivery: '',
  access: '',
};

export const mapProduct = (raw: Product & { _id?: string }): Product => {
  const id = String(raw.id || raw._id || '');
  const images =
    raw.images && raw.images.length > 0
      ? raw.images
      : ([raw.imageUrl, ...(raw.additionalImages || [])].filter(Boolean) as string[]);

  return {
    ...raw,
    id,
    _id: id,
    images,
    format: raw.format || '',
    fileSize: raw.fileSize || '',
    software: raw.software || raw.brand || '',
    description: raw.description?.length ? raw.description : raw.longDescription ? [raw.longDescription] : [],
    specifications: raw.specifications || emptySpec,
    compatibility: raw.compatibility || {
      supportedSoftware: '',
      compatibleVersions: '',
      os: '',
      fileTypes: '',
      requirements: '',
    },
    reviews: raw.reviews || [],
    seoKeywords: raw.seoKeywords || [],
  };
};

const readError = (data: ProductMutationResponse, fallback: string) =>
  data.message || data.error || fallback;

export interface ViewPoint {
  at: string;
  views: number;
}

export interface ViewStats {
  /** Every view ever counted, including those from before views were dated. */
  total: number;
  days: ViewPoint[];
  hours: ViewPoint[];
}

export const productApi = {
  async list(): Promise<Product[]> {
    const { response, data } = await apiRequest<ProductListResponse>('/products?limit=500');
    if (!response.ok || !data.products) {
      throw new Error(data.message || 'Failed to load products');
    }
    return data.products.map((product) => mapProduct(product));
  },

  /** Returns null only when the API confirms the product does not exist; throws on any other failure. */
  async getBySlug(slug: string, signal?: AbortSignal): Promise<Product | null> {
    const { response, data } = await apiRequest<ProductMutationResponse>(
      `/products/slug/${encodeURIComponent(slug)}`,
      { signal },
    );
    if (response.status === 404) return null;
    if (!response.ok || !data.product) {
      throw new Error(readError(data, 'Failed to load product'));
    }
    return mapProduct(data.product);
  },

  async suggest(
    query: string,
    category?: string,
    limit = 10,
    signal?: AbortSignal,
  ): Promise<ProductSuggestion[]> {
    const params = new URLSearchParams();
    params.set('q', query.trim());
    params.set('limit', String(limit));
    if (category && category !== 'All' && category !== 'All Categories') {
      params.set('category', category);
    }
    const { response, data } = await apiRequest<{
      success: boolean;
      suggestions?: ProductSuggestion[];
    }>(`/products/suggestions?${params.toString()}`, { signal });
    if (!response.ok || !data.success || !Array.isArray(data.suggestions)) {
      return [];
    }
    return data.suggestions;
  },

  async search(params: ProductSearchParams, signal?: AbortSignal): Promise<Product[]> {
    const qs = new URLSearchParams();
    qs.set('status', 'active');
    qs.set('limit', String(params.limit ?? 200));
    if (params.search?.trim()) qs.set('search', params.search.trim());
    if (params.category && params.category !== 'All' && params.category !== 'All Categories') {
      qs.set('category', params.category);
    }
    if (params.software && params.software !== 'All') qs.set('software', params.software);
    if (params.brand && params.brand !== 'All') qs.set('brand', params.brand);
    if (params.sort) qs.set('sort', params.sort);
    if (params.isBestSeller) qs.set('isBestSeller', 'true');

    const { response, data } = await apiRequest<ProductListResponse>(
      `/products?${qs.toString()}`,
      { signal },
    );
    if (!response.ok || !data.products) {
      throw new Error(data.message || 'Failed to search products');
    }
    return data.products.map((product) => mapProduct(product));
  },

  async create(
    payload: Partial<Product> & { name: string; price: number },
    isDraft = false,
  ): Promise<{ success: boolean; product?: Product; error?: string }> {
    const { response, data } = await apiRequest<ProductMutationResponse>('/products', {
      method: 'POST',
      body: JSON.stringify({ ...payload, status: isDraft ? 'draft' : payload.status || 'active' }),
    });
    if (!response.ok || !data.product) {
      return { success: false, error: readError(data, 'Failed to create product') };
    }
    return { success: true, product: mapProduct(data.product) };
  },

  async update(
    id: string,
    payload: Partial<Product>,
    isDraft = false,
  ): Promise<{ success: boolean; product?: Product; error?: string }> {
    const { response, data } = await apiRequest<ProductMutationResponse>(`/products/${id}`, {
      method: 'PUT',
      body: JSON.stringify({
        ...payload,
        status: isDraft ? 'draft' : payload.status,
      }),
    });
    if (!response.ok || !data.product) {
      return { success: false, error: readError(data, 'Failed to update product') };
    }
    return { success: true, product: mapProduct(data.product) };
  },

  async remove(id: string): Promise<{ success: boolean; error?: string }> {
    const { response, data } = await apiRequest<ProductMutationResponse>(`/products/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) return { success: false, error: readError(data, 'Failed to move product to trash') };
    return { success: true };
  },

  async listTrash(): Promise<TrashedProduct[]> {
    const { response, data } = await apiRequest<ProductListResponse>('/products/trash');
    if (!response.ok || !data.products) throw new Error(data.message || 'Failed to load trash');
    return data.products.map((product) => mapProduct(product));
  },

  async restore(ids: string[]): Promise<{ success: boolean; count: number; error?: string }> {
    const { response, data } = await apiRequest<ProductMutationResponse & { count?: number }>(
      '/products/trash/restore',
      { method: 'PATCH', body: JSON.stringify({ ids }) },
    );
    if (!response.ok) return { success: false, count: 0, error: readError(data, 'Failed to restore') };
    return { success: true, count: data.count || 0 };
  },

  async removeForever(id: string): Promise<{ success: boolean; error?: string }> {
    const { response, data } = await apiRequest<ProductMutationResponse>(`/products/trash/${id}`, {
      method: 'DELETE',
    });
    if (!response.ok) return { success: false, error: readError(data, 'Failed to delete product') };
    return { success: true };
  },

  async bulkRemove(ids: string[]): Promise<{ success: boolean; count: number }> {
    const { response, data } = await apiRequest<ProductMutationResponse & { count?: number }>('/products/bulk', {
      method: 'DELETE',
      body: JSON.stringify({ ids }),
    });
    return { success: response.ok, count: response.ok ? (data.count ?? ids.length) : 0 };
  },

  async bulkSetStatus(
    ids: string[],
    status: 'active' | 'inactive',
  ): Promise<{ success: boolean; updated: number; products: Product[]; error?: string }> {
    const { response, data } = await apiRequest<{
      success: boolean;
      updated?: number;
      products?: Product[];
      message?: string;
      error?: string;
    }>('/products/bulk-status', {
      method: 'PATCH',
      body: JSON.stringify({ ids, status }),
    });
    if (!response.ok) {
      return { success: false, updated: 0, products: [], error: data.message || 'Failed to update status' };
    }
    return {
      success: true,
      updated: data.updated || 0,
      products: (data.products || []).map(mapProduct),
    };
  },

  async toggle(id: string, kind: 'bestseller' | 'outofstock'): Promise<Product | null> {
    const path =
      kind === 'bestseller'
        ? `/products/${id}/toggle-bestseller`
        : `/products/${id}/toggle-outofstock`;
    const { response, data } = await apiRequest<ProductMutationResponse>(path, { method: 'PATCH' });
    return response.ok && data.product ? mapProduct(data.product) : null;
  },

  async incrementView(id: string): Promise<number> {
    const { response, data } = await apiRequest<{ success?: boolean; viewCount?: number }>(
      `/products/${id}/increment-view`,
      { method: 'POST', body: JSON.stringify({}) },
    );
    if (!response.ok) throw new Error('Failed to increment view count');
    return data.viewCount || 0;
  },

  /** Views per day, and per hour of `day`, for the admin dashboard. Null when they could not be loaded. */
  async getViewStats(day?: string): Promise<ViewStats | null> {
    try {
      const { response, data } = await apiRequest<{ success?: boolean } & Partial<ViewStats>>(
        `/products/view-stats${day ? `?day=${day}` : ''}`,
      );
      if (!response.ok || !data.days) return null;
      return { total: data.total ?? 0, days: data.days, hours: data.hours ?? [] };
    } catch {
      return null;
    }
  },

  async getViewCount(id: string): Promise<number> {
    const { response, data } = await apiRequest<{ success?: boolean; viewCount?: number }>(
      `/products/${id}/view-count`,
    );
    if (!response.ok) return 0;
    return data.viewCount || 0;
  },
};
