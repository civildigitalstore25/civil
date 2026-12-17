import React, { useEffect, useState } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import ProductListingPage from '../pages/ProductListingPage';
import ProductDetailsPage from '../pages/ProductDetailsPage';
import NotFoundPage from '../pages/NotFoundPage';
import { useCategories } from '../context/CategoryContext';
import { useProducts } from '../context/ProductContext';
import { productApi } from '../services/productApi';
import AnnouncementBar from '../components/layout/AnnouncementBar';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import type { Product } from '../types/product';

const StatusLayout: React.FC<{ children: React.ReactNode }> = ({ children }) => (
  <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between font-sans">
    <header className="sticky top-0 z-50 w-full shadow-sm">
      <AnnouncementBar />
      <Header />
      <Navbar />
    </header>
    <div className="max-w-md mx-auto py-20 text-center space-y-4 px-4">{children}</div>
    <Footer />
  </div>
);

type LookupState =
  | { status: 'loading' }
  | { status: 'found'; product: Product }
  | { status: 'missing' }
  | { status: 'error' };

/**
 * Resolves a slug that is not in the loaded catalogue. On a direct visit the catalogue is
 * still empty, so ask the API for this one product before treating the URL as unknown.
 */
const ProductSlugLookup: React.FC<{ slug: string }> = ({ slug }) => {
  const { loading: catalogueLoading } = useProducts();
  const [lookup, setLookup] = useState<LookupState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    productApi
      .getBySlug(slug, controller.signal)
      .then((product) => {
        if (controller.signal.aborted) return;
        setLookup(product ? { status: 'found', product } : { status: 'missing' });
      })
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error('Failed to load product:', error);
        setLookup({ status: 'error' });
      });
    return () => controller.abort();
  }, [slug, attempt]);

  if (lookup.status === 'found') {
    return <ProductDetailsPage product={lookup.product} />;
  }

  // The catalogue can still match by id or alias, so wait for it before giving up.
  if (lookup.status === 'loading' || catalogueLoading) {
    return (
      <StatusLayout>
        <div role="status" className="flex flex-col items-center gap-4">
          <span className="h-8 w-8 rounded-full border-2 border-[#F5A623] border-t-transparent animate-spin" />
          <p className="text-xs text-slate-500">Loading product...</p>
        </div>
      </StatusLayout>
    );
  }

  if (lookup.status === 'error') {
    return (
      <StatusLayout>
        <h2 className="text-xl font-bold text-slate-900">We couldn't load this product</h2>
        <p className="text-xs text-slate-500">Please check your connection and try again.</p>
        <button
          type="button"
          onClick={() => {
            setLookup({ status: 'loading' });
            setAttempt((current) => current + 1);
          }}
          className="px-5 py-2.5 bg-[#F5A000] text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
        >
          Try again
        </button>
      </StatusLayout>
    );
  }

  return <NotFoundPage />;
};

export const SlugResolver: React.FC = () => {
  const { slug } = useParams<{ slug?: string }>();
  const location = useLocation();
  const { getCategoryBySlug } = useCategories();
  const { getProductBySlug } = useProducts();

  // Extract raw path or param, stripping leading/trailing slashes
  const rawPath = slug || location.pathname;
  let normalizedSlug = rawPath.replace(/^\/+|\/+$/g, '').toLowerCase();

  // Strip prefixes if present (e.g. "products/autocad-2007" -> "autocad-2007")
  normalizedSlug = normalizedSlug
    .replace(/^products\//, '')
    .replace(/^product\//, '')
    .replace(/^category\//, '')
    .replace(/^software\//, '');

  if (!normalizedSlug || normalizedSlug === 'products') {
    return <ProductListingPage />;
  }

  // 1. Check if slug corresponds to a category (e.g. "autocad-software", "revit", "excel-sheets", etc.)
  const categoryDef = getCategoryBySlug(normalizedSlug);
  if (categoryDef) {
    return <ProductListingPage categoryDef={categoryDef} />;
  }

  // 2. Check if slug corresponds to a product (e.g. "autocad-2007", "autodesk-revit-2014", etc.)
  const product = getProductBySlug(normalizedSlug);
  if (product) {
    return <ProductDetailsPage product={product} />;
  }

  // 3. Not in the loaded catalogue: look it up directly (redirects home only if it does not exist)
  return <ProductSlugLookup key={normalizedSlug} slug={normalizedSlug} />;
};

export default SlugResolver;
