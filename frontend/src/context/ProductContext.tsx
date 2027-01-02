import React, { createContext, useContext, useState, useCallback, useMemo, useEffect, useRef } from 'react';
import type { Product } from '../types/product';
import { productApi } from '../services/productApi';
import { useAuth } from '../hooks/useAuth';

interface ProductContextType {
  products: Product[];
  loading: boolean;
  refreshProducts: () => Promise<void>;
  getProductBySlug: (slug: string) => Product | undefined;
  getProductById: (id: string) => Product | undefined;
  addProduct: (data: Partial<Product> & { name: string; price: number }, isDraft?: boolean) => Promise<{ success: boolean; product?: Product; error?: string }>;
  updateProduct: (id: string, data: Partial<Product>, isDraft?: boolean) => Promise<{ success: boolean; product?: Product; error?: string }>;
  deleteProduct: (id: string) => Promise<{ success: boolean; error?: string }>;
  bulkDeleteProducts: (ids: string[]) => Promise<{ success: boolean; count: number }>;
  bulkSetProductStatus: (
    ids: string[],
    status: 'active' | 'inactive'
  ) => Promise<{ success: boolean; updated: number; error?: string }>;
  toggleBestSeller: (id: string) => void;
  toggleOutOfStock: (id: string) => void;
  /** Optimistic bump after a successful file download. */
  bumpDownloadsCount: (productId: string) => void;
}

const ProductContext = createContext<ProductContextType | undefined>(undefined);

export const ProductProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const { currentUser } = useAuth();
  const isAdmin = currentUser?.role === 'admin' || currentUser?.role === 'superadmin';

  const refreshProducts = useCallback(async () => {
    setLoading(true);
    try {
      const next = await productApi.list();
      setProducts(next);
    } catch (error) {
      console.error('Failed to load products from backend:', error);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshProducts();
  }, [refreshProducts]);

  // Products loaded before an admin signs in come without their private download link.
  // Load them once more, so a product is not shown (or saved) as having no link.
  const adminReloadDone = useRef(false);
  useEffect(() => {
    if (!isAdmin) {
      adminReloadDone.current = false;
      return;
    }
    if (loading || adminReloadDone.current || !products.some((p) => p.driveLink === undefined)) return;
    adminReloadDone.current = true;
    void refreshProducts();
  }, [isAdmin, loading, products, refreshProducts]);

  const getProductBySlug = useCallback(
    (slug: string) => {
      const normalized = slug.trim().toLowerCase().replace(/^\/+|\/+$/g, '');
      return products.find(
        (p) =>
          p.slug.toLowerCase() === normalized ||
          p.id.toLowerCase() === normalized ||
          p.aliases?.some((alias) => alias.toLowerCase() === normalized)
      );
    },
    [products]
  );

  const getProductById = useCallback(
    (id: string) => {
      return products.find((p) => p.id === id || p._id === id);
    },
    [products]
  );

  const addProduct = useCallback(async (data: Partial<Product> & { name: string; price: number }, isDraft = false) => {
    try {
      const result = await productApi.create(data, isDraft);
      if (result.success && result.product) {
        setProducts((current) => [result.product as Product, ...current]);
      }
      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to create product'
      };
    }
  }, []);

  const updateProduct = useCallback(async (id: string, data: Partial<Product>, isDraft = false) => {
    try {
      const result = await productApi.update(id, data, isDraft);
      if (result.success && result.product) {
        setProducts((current) =>
          current.map((item) => (item.id === id || item._id === id ? (result.product as Product) : item))
        );
      }
      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to update product'
      };
    }
  }, []);

  const deleteProduct = useCallback(async (id: string) => {
    try {
      const result = await productApi.remove(id);
      if (result.success) {
        setProducts((current) => current.filter((item) => item.id !== id && item._id !== id));
      }
      return result;
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to move product to trash'
      };
    }
  }, []);

  const bulkDeleteProducts = useCallback(async (ids: string[]) => {
    try {
      const result = await productApi.bulkRemove(ids);
      if (result.success) {
        const idSet = new Set(ids);
        setProducts((current) => current.filter((item) => !idSet.has(item.id) && !idSet.has(item._id || '')));
      }
      return result;
    } catch {
      return { success: false, count: 0 };
    }
  }, []);

  const bulkSetProductStatus = useCallback(async (ids: string[], status: 'active' | 'inactive') => {
    try {
      const result = await productApi.bulkSetStatus(ids, status);
      if (result.success && result.products.length > 0) {
        const byId = new Map<string, Product>();
        result.products.forEach((product) => {
          byId.set(product.id, product);
          if (product._id) byId.set(product._id, product);
        });
        setProducts((current) =>
          current.map((item) => byId.get(item.id) || (item._id ? byId.get(item._id) : undefined) || item)
        );
      }
      return { success: result.success, updated: result.updated, ...(result.error ? { error: result.error } : {}) };
    } catch (error) {
      return {
        success: false,
        updated: 0,
        error: error instanceof Error ? error.message : 'Failed to update status',
      };
    }
  }, []);

  const toggleBestSeller = useCallback((id: string) => {
    void productApi.toggle(id, 'bestseller').then((product) => {
      if (!product) return;
      setProducts((current) =>
        current.map((item) => (item.id === id || item._id === id ? product : item))
      );
    });
  }, []);

  const toggleOutOfStock = useCallback((id: string) => {
    void productApi.toggle(id, 'outofstock').then((product) => {
      if (!product) return;
      setProducts((current) =>
        current.map((item) => (item.id === id || item._id === id ? product : item))
      );
    });
  }, []);

  const bumpDownloadsCount = useCallback((productId: string) => {
    const id = String(productId || '').trim();
    if (!id) return;
    setProducts((current) =>
      current.map((item) => {
        const match =
          item.id === id ||
          item._id === id ||
          item.slug?.toLowerCase() === id.toLowerCase();
        if (!match) return item;
        return { ...item, downloadsCount: (item.downloadsCount || 0) + 1 };
      }),
    );
  }, []);

  const contextValue = useMemo(
    () => ({
      products,
      loading,
      refreshProducts,
      getProductBySlug,
      getProductById,
      addProduct,
      updateProduct,
      deleteProduct,
      bulkDeleteProducts,
      bulkSetProductStatus,
      toggleBestSeller,
      toggleOutOfStock,
      bumpDownloadsCount,
    }),
    [
      products,
      loading,
      refreshProducts,
      getProductBySlug,
      getProductById,
      addProduct,
      updateProduct,
      deleteProduct,
      bulkDeleteProducts,
      bulkSetProductStatus,
      toggleBestSeller,
      toggleOutOfStock,
      bumpDownloadsCount,
    ]
  );

  return <ProductContext.Provider value={contextValue}>{children}</ProductContext.Provider>;
};

export const useProducts = (): ProductContextType => {
  const context = useContext(ProductContext);
  if (!context) {
    throw new Error('useProducts must be used within a ProductProvider');
  }
  return context;
};

export default ProductContext;
