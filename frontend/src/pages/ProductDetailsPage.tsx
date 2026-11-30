import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import AnnouncementBar from '../components/layout/AnnouncementBar';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import Breadcrumb from '../components/product/Breadcrumb';
import ProductGallery from '../components/product/ProductGallery';
import ProductInfoSection from '../components/product/ProductInfoSection';
import ProductShareButtons from '../components/product/ProductShareButtons';
import ProductSeoHelmet from '../components/product/ProductSeoHelmet';
import ProductTabs from '../components/product/ProductTabs';
import RelatedProductsSection from '../components/product/RelatedProductsSection';
import ProductMediaSections from '../components/product/ProductMediaSections';
import WhatsAppButton from '../components/common/WhatsAppButton';
import { useProducts } from '../context/ProductContext';
import { useProductViewTracking } from '../hooks/useProductViewTracking';
import type { Product } from '../types/product';
import type { ReviewSummary } from '../types/review';
import { reviewApi } from '../services/reviewApi';

interface ProductDetailsPageProps {
  product?: Product;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({ product: propProduct }) => {
  const { slug, id } = useParams<{ slug?: string; id?: string }>();
  const navigate = useNavigate();
  const { products, getProductBySlug } = useProducts();
  const searchSlug = slug || id || '';

  const product = propProduct || (searchSlug ? getProductBySlug(searchSlug) : undefined);
  const productId = product?.id || '';
  const { totalViews } = useProductViewTracking(productId || undefined);

  // Live rating from approved reviews so the header stars always match the Reviews tab.
  const [summaryState, setSummaryState] = useState<{ productId: string; summary: ReviewSummary } | null>(null);
  const reviewSummary = summaryState && summaryState.productId === productId ? summaryState.summary : null;
  const setReviewSummary = useCallback((summary: ReviewSummary) => setSummaryState({ productId, summary }), [productId]);
  useEffect(() => {
    if (!productId) return;
    let cancelled = false;
    void reviewApi.getProductReviews(productId, { limit: 1 }).then((result) => {
      if (!cancelled && result.ok) setSummaryState({ productId, summary: result.summary });
    });
    return () => {
      cancelled = true;
    };
  }, [productId]);

  const displayProduct = useMemo(
    () =>
      product && reviewSummary
        ? { ...product, rating: reviewSummary.averageRating, reviewCount: reviewSummary.totalReviews }
        : product,
    [product, reviewSummary],
  );

  if (!product) {
    return (
      <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col justify-between font-sans">
        <header className="sticky top-0 z-50 w-full shadow-sm">
          <AnnouncementBar />
          <Header />
          <Navbar />
        </header>
        <div className="max-w-md mx-auto py-20 text-center space-y-4 px-4">
          <div className="text-4xl">🔍</div>
          <h2 className="text-xl font-bold text-slate-900">No product available</h2>
          <p className="text-xs text-slate-500">The product you are looking for is not available or has been removed.</p>
          <button
            onClick={() => navigate('/products')}
            className="px-5 py-2.5 bg-[#F5A000] text-white font-bold text-xs rounded-xl shadow-md cursor-pointer"
          >
            Browse Store Catalogue
          </button>
        </div>
        <Footer />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-[#F5A623] selection:text-white">
      <ProductSeoHelmet product={displayProduct || product} />
      {/* Sticky Header Container */}
      <header className="sticky top-0 z-50 w-full shadow-sm">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>

      {/* Breadcrumb */}
      <Breadcrumb
        category={product.category}
        title={product.name}
        categorySlug={product.categorySlug}
        productSlug={product.slug}
      />

      {/* Main Content Area */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6 md:py-8 space-y-6 sm:space-y-8 pb-24 sm:pb-8">
        {/* Product Top Grid: Gallery (Left) | Product Info (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
          {/* Left: Product Image Gallery (6 cols lg) */}
          <div className="lg:col-span-6 w-full">
            <ProductGallery images={product.images} title={product.name} videoUrl={product.videoUrl} />
          </div>

          {/* Right: Product Information (6 cols lg) */}
          <div className="lg:col-span-6 w-full">
            <ProductInfoSection product={displayProduct || product} totalViews={totalViews} />
          </div>
        </div>

        <ProductShareButtons productName={product.name} variant="floating" />

        {/* Product Information Tabs */}
        <ProductMediaSections product={product} />
        <ProductTabs product={product} reviewSummary={reviewSummary} onReviewSummaryChange={setReviewSummary} />

        {/* Related Products */}
        <RelatedProductsSection currentProductId={product.id} products={products} />
      </main>

      {/* Reusable Footer */}
      <Footer />

      {/* Floating WhatsApp — icon-only on mobile above sticky buttons, full chip on desktop */}
      <WhatsAppButton compactOnMobile />
    </div>
  );
};

export default ProductDetailsPage;
