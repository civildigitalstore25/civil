import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { Pencil, ExternalLink, CheckCircle2, X } from 'lucide-react';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { useAuth } from '../hooks/useAuth';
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
import EmailSignupSection from '../components/product/EmailSignupSection';
import SheetProductView, { usesSheetView } from '../components/product/SheetProductView';
import { SHEET_CONTENT } from '../components/product/sheetContent';
import ProductMediaSections from '../components/product/ProductMediaSections';
import WhatsAppButton from '../components/common/WhatsAppButton';
import { useContentTranslation } from '../context/LanguageContext';
import { useProducts } from '../context/ProductContext';
import { useProductViewTracking } from '../hooks/useProductViewTracking';
import { trackViewContent } from '../utils/storeAnalytics';
import { getProductListingLink } from '../utils/categoryPath';
import { buildAccessPlans } from '../utils/productDisplay';
import { productWhatsAppUrl } from '../utils/productEnquiry';
import type { Product } from '../types/product';
import type { ReviewSummary } from '../types/review';
import { reviewApi } from '../services/reviewApi';

interface ProductDetailsPageProps {
  product?: Product;
}

export const ProductDetailsPage: React.FC<ProductDetailsPageProps> = ({ product: propProduct }) => {
  const { slug, id } = useParams<{ slug?: string; id?: string }>();
  const navigate = useNavigate();
  const { products, getProductBySlug, updateProduct } = useProducts();
  const { currentUser, isAdmin } = useAuth();
  // Same rule as the admin sidebar: superadmin, or an admin with the "products" permission.
  // The backend checks the role again on save.
  const canEditProduct =
    isAdmin && (currentUser?.role === 'superadmin' || Boolean(currentUser?.permissions?.includes('products')));
  const [editing, setEditing] = useState(false);
  const [pickedWhatsAppUrl, setPickedWhatsAppUrl] = useState('');
  const [editNotice, setEditNotice] = useState<string | null>(null);
  const searchSlug = slug || id || '';

  const product = propProduct || (searchSlug ? getProductBySlug(searchSlug) : undefined);
  const productId = product?.id || '';
  useContentTranslation('product', product?.slug);
  const { totalViews } = useProductViewTracking(productId || undefined);

  // One view per product opened; later refreshes of the same product data do not count again.
  const viewTrackedRef = useRef('');
  useEffect(() => {
    if (!product || viewTrackedRef.current === product.id) return;
    viewTrackedRef.current = product.id;
    trackViewContent({
      id: product.id,
      name: product.name,
      // The plan preselected on the page.
      price: buildAccessPlans(product)[0]?.priceINR ?? product.price,
      quantity: 1,
      category: product.category,
      brand: product.brand || product.company,
    });
  }, [product]);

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

  const sheetView = usesSheetView(product);
  const sheets = products.filter((item) => item.categorySlug === product.categorySlug);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-[#F5A623] selection:text-white">
      <ProductSeoHelmet product={displayProduct || product} />
      {/* Sticky Header Container */}
      <header className="sticky top-0 z-50 w-full shadow-sm">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>

      {/* Admin-only quick edit bar */}
      {canEditProduct && (
        <div className="bg-slate-900 text-white">
          <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-300">
              Admin view &middot; <span className="text-white">{product.status || 'active'}</span>
              {editNotice && (
                <span className="ml-3 inline-flex items-center gap-1 text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" /> {editNotice}
                  <button type="button" onClick={() => setEditNotice(null)} aria-label="Dismiss" className="ml-1 text-slate-400 hover:text-white">
                    <X className="h-3 w-3" />
                  </button>
                </span>
              )}
            </span>
            <div className="flex items-center gap-2">
              <Link
                to={`/admin/products/${encodeURIComponent(product._id || product.id)}/edit`}
                className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-3 py-1.5 font-bold text-slate-200 hover:bg-slate-800"
              >
                <ExternalLink className="h-3.5 w-3.5" /> Open in admin
              </Link>
              <button
                type="button"
                onClick={() => setEditing(true)}
                className="inline-flex items-center gap-1 rounded-lg bg-[#F5A623] px-3 py-1.5 font-extrabold text-white hover:bg-[#e0951a] cursor-pointer"
              >
                <Pencil className="h-3.5 w-3.5" /> Edit product
              </button>
            </div>
          </div>
        </div>
      )}

      {canEditProduct && editing && (
        <ProductFormModal
          isOpen
          product={product}
          onClose={() => setEditing(false)}
          onSubmit={async (data, isDraft = false) => {
            const res = await updateProduct(product._id || product.id, data, isDraft);
            if (res.success) {
              setEditing(false);
              setEditNotice(isDraft ? 'Saved as draft (hidden from the store)' : 'Product updated');
              // The URL follows the slug, so move to the new address if it changed.
              const newSlug = res.product?.slug;
              if (newSlug && newSlug !== product.slug) navigate(`/${newSlug}/`, { replace: true });
            }
            return res;
          }}
        />
      )}

      {/* Breadcrumb */}
      <Breadcrumb
        parent={getProductListingLink(product)}
        title={product.name}
      />

      {sheetView && (
        <>
          <SheetProductView key={product.id} product={displayProduct || product} totalViews={totalViews} />
          <main className="mx-auto w-full max-w-7xl flex-grow px-3 pb-24 pt-8 sm:px-6 sm:pb-12 lg:px-8">
            <ProductMediaSections product={product} />
            <ProductTabs
              product={product}
              reviewSummary={reviewSummary}
              onReviewSummaryChange={setReviewSummary}
              hideEmptyFaq={Boolean(product.slug && SHEET_CONTENT[product.slug])}
            />
            <RelatedProductsSection
              currentProductId={product.id}
              products={sheets}
              title="More sheets for the same job"
              subtitle="Our other Excel sheets for quantities and rates"
              viewAllTo={getProductListingLink(product).to}
            />
          </main>
        </>
      )}

      {/* Main Content Area */}
      {!sheetView && (
      <main className="flex-grow max-w-7xl mx-auto w-full px-3 sm:px-6 lg:px-8 py-4 sm:py-6 md:py-8 space-y-6 sm:space-y-8 pb-24 sm:pb-8">
        {/* Product Top Grid: Gallery (Left) | Product Info (Right) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
          {/* Left: Product Image Gallery (6 cols lg) */}
          <div className="lg:col-span-6 w-full">
            <ProductGallery images={product.images} title={product.name} videoUrl={product.videoUrl} />
          </div>

          {/* Right: Product Information (6 cols lg) */}
          <div className="lg:col-span-6 w-full">
            <ProductInfoSection product={displayProduct || product} totalViews={totalViews} onWhatsAppUrlChange={setPickedWhatsAppUrl} />
          </div>
        </div>

        <ProductShareButtons productName={product.name} variant="floating" />

        {/* Product Information Tabs */}
        <ProductMediaSections product={product} />
        <ProductTabs product={product} reviewSummary={reviewSummary} onReviewSummaryChange={setReviewSummary} />

        {/* Related Products */}
        <RelatedProductsSection currentProductId={product.id} products={products} />
      </main>
      )}

      <EmailSignupSection key={product.id} productId={product._id || product.id} />

      {/* Reusable Footer */}
      <Footer />

      {/* Floating WhatsApp — icon-only on mobile above sticky buttons, full chip on desktop */}
      <WhatsAppButton compactOnMobile href={(!sheetView && pickedWhatsAppUrl) || productWhatsAppUrl(product)} />
    </div>
  );
};

export default ProductDetailsPage;
