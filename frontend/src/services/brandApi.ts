import { apiRequest } from './apiClient';

export interface BrandCategory {
  name: string;
  slug: string;
}

export interface BrandRecord {
  _id: string;
  name: string;
  slug: string;
  categories: BrandCategory[];
  createdAt?: string;
  updatedAt?: string;
}

interface BrandResponse {
  success: boolean;
  brands?: BrandRecord[];
  brand?: BrandRecord;
  updatedProducts?: number;
  message?: string;
}

export const brandApi = {
  async list(): Promise<BrandRecord[]> {
    const { response, data } = await apiRequest<BrandResponse>('/brands');
    if (!response.ok || !data.brands) throw new Error(data.message || 'Failed to load brands');
    return data.brands;
  },

  async create(name: string, slug: string): Promise<BrandRecord> {
    const { response, data } = await apiRequest<BrandResponse>('/brands', {
      method: 'POST',
      body: JSON.stringify({ name, slug }),
    });
    if (!response.ok || !data.brand) throw new Error(data.message || 'Failed to add brand');
    return data.brand;
  },

  async addCategory(brandId: string, name: string, slug: string): Promise<BrandRecord> {
    const { response, data } = await apiRequest<BrandResponse>(`/brands/${brandId}/categories`, {
      method: 'POST',
      body: JSON.stringify({ name, slug }),
    });
    if (!response.ok || !data.brand) throw new Error(data.message || 'Failed to add category');
    return data.brand;
  },

  /** Both renames also update the products that use the name, and return how many changed. */
  async rename(brandId: string, name: string): Promise<number> {
    const { response, data } = await apiRequest<BrandResponse>(`/brands/${brandId}`, {
      method: 'PATCH',
      body: JSON.stringify({ name }),
    });
    if (!response.ok) throw new Error(data.message || 'Failed to rename brand');
    return data.updatedProducts ?? 0;
  },

  async renameCategory(brandId: string, slug: string, name: string): Promise<number> {
    const { response, data } = await apiRequest<BrandResponse>(
      `/brands/${brandId}/categories/${encodeURIComponent(slug)}`,
      { method: 'PATCH', body: JSON.stringify({ name }) },
    );
    if (!response.ok) throw new Error(data.message || 'Failed to rename category');
    return data.updatedProducts ?? 0;
  },

  async removeCategory(brandId: string, slug: string): Promise<void> {
    const { response, data } = await apiRequest<BrandResponse>(`/brands/${brandId}/categories/${slug}`, {
      method: 'DELETE',
    });
    if (!response.ok) throw new Error(data.message || 'Failed to remove category');
  },

  async remove(brandId: string): Promise<void> {
    const { response, data } = await apiRequest<BrandResponse>(`/brands/${brandId}`, { method: 'DELETE' });
    if (!response.ok) throw new Error(data.message || 'Failed to remove brand');
  },
};
