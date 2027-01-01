import React, { useState, useMemo, useEffect } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import AnnouncementBar from '../components/layout/AnnouncementBar';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import ProductCard from '../components/common/ProductCard';
import FilterSidebar from '../components/filter/FilterSidebar';
import MobileFilterDrawer from '../components/filter/MobileFilterDrawer';
import WhatsAppButton from '../components/common/WhatsAppButton';
import ProductGridViewToggle, {
  PRODUCT_GRID_CLASSES,
  PRODUCT_GRID_VIEW_STORAGE_KEY,
  readStoredProductGridView,
  type ProductGridView,
} from '../components/common/ProductGridViewToggle';
import { useProducts } from '../context/ProductContext';
import { useBackendBrands } from '../hooks/useBackendBrands';
import { productApi } from '../services/productApi';
import { getNewArrivalProducts } from '../utils/productSelectors';
import type { FilterState, Product, ProductCategory } from '../types/product';
import { categoryPath } from '../utils/categoryPath';
import { slugify } from '../utils/slugify';
import NotFoundPage from './NotFoundPage';

const INITIAL_FILTERS: FilterState = {
  categories: [],
  software: [],
  fileFormats: [],
  minPrice: 0,
  maxPrice: 20000,
  minRating: 0,
  sortBy: 'featured',
  searchQuery: ''
};

const CATEGORY_PILLS: { label: string; value: ProductCategory | 'All' }[] = [
  { label: 'All', value: 'All' },
  { label: 'Softwares', value: 'Softwares' },
  { label: 'Excel Sheets', value: 'Excel Sheets' },
  { label: 'eBooks', value: 'eBooks' },
  { label: 'Projects', value: 'Projects' }
];

export const ProductListingPage: React.FC = () => {
  const { products, loading: productsLoading } = useProducts();
  const { allBrands: brands, loading: brandsLoading } = useBackendBrands();
  const routeSlug = (useParams<{ categorySlug?: string }>().categorySlug || '').trim().toLowerCase();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const filterParam = searchParams.get('filter')?.toLowerCase();
  // /category/:slug holds a category, or a whole brand for products that have no category.
  // Product breadcrumbs build a brand's address from its name, which a renamed brand's slug no longer matches.
  const isCategorySlug = brands.some((brand) => brand.categories.some((item) => item.slug.toLowerCase() === routeSlug));
  const routeBrand = routeSlug
    ? brands.find((brand) => brand.slug.toLowerCase() === routeSlug) ||
      (isCategorySlug ? undefined : brands.find((brand) => slugify(brand.name) === routeSlug))
    : undefined;
  const routeIsBrand = Boolean(routeBrand);
  const brandParam = routeBrand ? routeBrand.slug.toLowerCase() : (searchParams.get('brand') || '').trim().toLowerCase();
  const categoryParam = routeIsBrand ? '' : routeSlug || (searchParams.get('category') || '').trim().toLowerCase();
  const searchParam = (searchParams.get('search') || searchParams.get('q') || '').trim();
  const selectedBrand = brands.find((brand) => brand.slug.toLowerCase() === brandParam);
  const selectedCategory = (selectedBrand?.categories ?? brands.flatMap((brand) => brand.categories)).find(
    (category) => category.slug.toLowerCase() === categoryParam,
  );

  // A product can still use a category that was removed from the brand list, so fall back to its name.
  const routeName = routeSlug
    ? selectedCategory?.name ||
      selectedBrand?.name ||
      products.find((p) => p.category && (p.categorySlug || slugify(p.category)).toLowerCase() === routeSlug)?.category
    : undefined;
  const listingName = selectedCategory?.name || selectedBrand?.name || routeName;

  // The search API compares names, not slugs.
  const searchBrand = selectedBrand?.name || brandParam;
  const searchCategory = selectedCategory?.name || categoryParam;

  const [serverSearchResults, setServerSearchResults] = useState<Product[] | null>(null);
  const [isSearchingServer, setIsSearchingServer] = useState(false);

  const [filters, setFilters] = useState<FilterState>({ ...INITIAL_FILTERS, searchQuery: searchParam });

  // Start clean on each listing, so filters from one category do not hide products in the next.
  useEffect(() => {
    setFilters({ ...INITIAL_FILTERS, searchQuery: searchParam });
  }, [routeSlug, searchParam]);

  // Execute search filtering server-side when a search query is active
  useEffect(() => {
    const query = filters.searchQuery.trim();
    if (!query) {
      setServerSearchResults(null);
      setIsSearchingServer(false);
      return;
    }

    const controller = new AbortController();
    setIsSearchingServer(true);

    void productApi
      .search(
        {
          search: query,
          category: searchCategory || undefined,
          brand: searchBrand || undefined,
          sort: filters.sortBy,
          isBestSeller: filterParam === 'best-seller' || filterParam === 'best-sellers',
          limit: 200,
        },
        controller.signal,
      )
      .then((results) => {
        if (!controller.signal.aborted) {
          setServerSearchResults(results);
        }
      })
      .catch((err) => {
        if ((err as Error)?.name !== 'AbortError' && !controller.signal.aborted) {
          setServerSearchResults(null);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) {
          setIsSearchingServer(false);
        }
      });

    return () => controller.abort();
  }, [filters.searchQuery, filters.sortBy, searchCategory, searchBrand, filterParam]);

  const [isMobileFilterOpen, setIsMobileFilterOpen] = useState(false);
  const [gridView, setGridView] = useState<ProductGridView>(readStoredProductGridView);

  const handleGridViewChange = (view: ProductGridView) => {
    setGridView(view);
    try {
      window.localStorage.setItem(PRODUCT_GRID_VIEW_STORAGE_KEY, view);
    } catch {
      // Storage unavailable (private mode) - the choice just won't persist.
    }
  };

  const handleFilterChange = (updated: Partial<FilterState>) => {
    setFilters((prev) => ({ ...prev, ...updated }));
  };

  const handleClearFilters = () => {
    setFilters(INITIAL_FILTERS);
    if (searchParam || categoryParam || brandParam) {
      navigate('/products');
    }
  };

  const handleQuickCategorySelect = (cat: ProductCategory | 'All') => {
    if (cat === 'All') {
      setFilters((prev) => ({ ...prev, categories: [] }));
    } else {
      setFilters((prev) => ({ ...prev, categories: [cat] }));
    }
  };

  const selectedBrandName = selectedBrand?.name.trim().toLowerCase();

  const newArrivalIds = useMemo(() => new Set(getNewArrivalProducts(products).map((p) => p.id)), [products]);

  // Filter & Sort Logic using server-side search results when searching, or catalog products
  const filteredProducts = useMemo(() => {
    const usingServerSearch = Boolean(filters.searchQuery.trim() && serverSearchResults !== null);
    const sourceProducts = usingServerSearch && serverSearchResults ? serverSearchResults : products;

    return sourceProducts.filter((product) => {
      if (product.status === 'inactive' || product.status === 'draft') return false;

      // Handle URL Filter parameter (?filter=best-seller or ?filter=new-arrivals)
      if (filterParam === 'best-seller' || filterParam === 'best-sellers') {
        if (!product.isBestSeller && product.badge !== 'Bestseller') return false;
      } else if (filterParam === 'new-arrivals' || filterParam === 'new-arrival') {
        if (!newArrivalIds.has(product.id)) return false;
      }

      if (!usingServerSearch && brandParam) {
        const brandName = product.brand || product.software || product.company || '';
        const nameKey = brandName.trim().toLowerCase();
        const isBrand =
          slugify(brandName) === brandParam ||
          nameKey === brandParam ||
          nameKey === selectedBrandName;
        if (!isBrand) return false;
      }
      if (!usingServerSearch && categoryParam) {
        const categorySlug = (product.categorySlug || slugify(product.category || '')).toLowerCase();
        const catMatch = categorySlug === categoryParam || (product.category || '').trim().toLowerCase() === categoryParam;
        const softMatch = (product.software || '').trim().toLowerCase() === categoryParam;
        const brandMatch = (product.brand || '').trim().toLowerCase() === categoryParam;
        if (!catMatch && !softMatch && !brandMatch) {
          return false;
        }
      }

      // Category filter
      if (filters.categories.length > 0 && !filters.categories.includes(product.category)) {
        return false;
      }
      // Software filter
      if (filters.software.length > 0 && !filters.software.includes(product.software)) {
        return false;
      }
      // File Format filter
      if (filters.fileFormats.length > 0) {
        const hasFormat = filters.fileFormats.some((fmt) =>
          product.format.toUpperCase().includes(fmt.toUpperCase())
        );
        if (!hasFormat) return false;
      }
      // Price range
      if (product.price > filters.maxPrice) {
        return false;
      }
      // Rating filter
      if (filters.minRating > 0 && product.rating < filters.minRating) {
        return false;
      }
      // Fallback local search filter if server search hasn't returned yet
      if (!usingServerSearch && filters.searchQuery.trim()) {
        const q = filters.searchQuery.toLowerCase();
        const matchesName = product.name.toLowerCase().includes(q);
        const matchesCategory = product.category.toLowerCase().includes(q);
        const matchesSoftware = product.software.toLowerCase().includes(q);
        const matchesBrand = (product.brand || '').toLowerCase().includes(q);
        if (!matchesName && !matchesCategory && !matchesSoftware && !matchesBrand) return false;
      }
      return true;
    }).sort((a, b) => {
      if (filters.sortBy === 'price-low') return a.price - b.price;
      if (filters.sortBy === 'price-high') return b.price - a.price;
      if (filters.sortBy === 'rating') return b.rating - a.rating;
      if (filters.sortBy === 'newest') {
        const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return dateB - dateA;
      }
      return 0; // featured default order
    });
  }, [products, serverSearchResults, filters, filterParam, brandParam, selectedBrandName, categoryParam, newArrivalIds]);

  const activeCategoryPill =
    filters.categories.length === 1 ? filters.categories[0] : 'All';

  if (routeSlug && !routeName && !productsLoading && !brandsLoading) return <NotFoundPage />;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans selection:bg-[#F5A623] selection:text-white">
      {routeName && (
        <Helmet>
          <title>{`${routeName} | Civil DigitalStore`}</title>
          <meta name="description" content={`Browse ${routeName} products at Civil DigitalStore with instant digital delivery.`} />
          <link rel="canonical" href={`${window.location.origin}${categoryPath(routeBrand?.slug || routeSlug)}`} />
        </Helmet>
      )}
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 w-full shadow-sm">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>

      {/* Hero Header Banner */}
      <div className="w-full bg-white border-b border-slate-200 py-6 sm:py-8 px-4 md:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto space-y-3">
          {/* Breadcrumb */}
          <nav className="flex items-center space-x-2 text-xs font-semibold text-slate-500">
            <Link to="/" className="hover:text-[#F5A623] transition-colors">Home</Link>
            <span>/</span>
            {listingName ? (
              <>
                <Link to="/products" className="hover:text-[#F5A623] transition-colors">Products</Link>
                <span>/</span>
                <span className="text-[#F5A623] font-bold">
                  {listingName}
                </span>
              </>
            ) : (
              <span className="text-[#F5A623] font-bold">All Products</span>
            )}
          </nav>

          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl sm:text-4xl font-extrabold text-slate-900 tracking-tight">
                {filters.searchQuery.trim()
                  ? `Search: "${filters.searchQuery.trim()}"`
                  : selectedCategory
                  ? selectedCategory.name
                  : selectedBrand
                  ? selectedBrand.name
                  : routeName
                  ? routeName
                  : filterParam === 'best-seller' || filterParam === 'best-sellers'
                  ? 'Best Sellers Collection'
                  : filterParam === 'new-arrivals' || filterParam === 'new-arrival'
                  ? 'Newly Arrived Releases'
                  : 'All Software Products'}
              </h1>
              <p className="text-slate-500 text-xs sm:text-sm mt-1">
                {filters.searchQuery.trim()
                  ? isSearchingServer
                    ? 'Searching catalog on server...'
                    : `Showing ${filteredProducts.length} matching product${filteredProducts.length === 1 ? '' : 's'}.`
                  : selectedCategory
                  ? `Products in ${selectedBrand ? `${selectedBrand.name} / ` : ''}${selectedCategory.name}.`
                  : selectedBrand
                  ? `Products published under ${selectedBrand.name}.`
                  : routeName
                  ? `Products in ${routeName}.`
                  : filterParam === 'best-seller' || filterParam === 'best-sellers'
                  ? 'Top-rated digital software packages and CAD/BIM libraries trusted by engineers.'
                  : filterParam === 'new-arrivals' || filterParam === 'new-arrival'
                  ? 'Explore the latest added CAD drawings, Revit families, and civil calculation tools.'
                  : 'Explore the products currently published in the catalog.'}
              </p>
            </div>

            {/* Mobile Filter Button */}
            <button
              type="button"
              onClick={() => setIsMobileFilterOpen(true)}
              className="lg:hidden w-full sm:w-auto bg-[#F5A623] hover:bg-amber-500 text-white font-extrabold text-sm px-5 py-2.5 rounded-xl shadow-md flex items-center justify-center gap-2 cursor-pointer"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
              </svg>
              <span>Filter Products</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Filter & Product Grid Content */}
      <main className="flex-grow max-w-7xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* Desktop Filter Sidebar (3 cols lg) */}
          <div className="hidden lg:block lg:col-span-3">
            <FilterSidebar
              filters={filters}
              onFilterChange={handleFilterChange}
              onClearFilters={handleClearFilters}
            />
          </div>

          {/* Product Area (9 cols lg) */}
          <div className="lg:col-span-9 space-y-6">
            {/* Top Toolbar: Search + Quick Category Pills + Sort Dropdown */}
            <div className="bg-white border border-slate-200 rounded-2xl shadow-sm divide-y divide-slate-100">
              {/* Category Quick Pills */}
              <div className="flex items-center gap-2 overflow-x-auto no-scrollbar px-4 py-3">
                {CATEGORY_PILLS.map((pill) => (
                  <button
                    key={pill.label}
                    type="button"
                    onClick={() => handleQuickCategorySelect(pill.value)}
                    className={`text-xs font-bold px-4 py-2 rounded-xl transition-all cursor-pointer whitespace-nowrap ${
                      activeCategoryPill === pill.value
                        ? 'bg-[#F5A623] text-white shadow-md shadow-amber-500/20'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {pill.label}
                  </button>
                ))}
              </div>

              {/* Count & Sort Selector */}
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <span className="text-xs font-semibold text-slate-500 whitespace-nowrap">
                  Showing <strong className="text-slate-900">{filteredProducts.length}</strong>{' '}
                  {filteredProducts.length === 1 ? 'product' : 'products'}
                </span>

                <div className="flex items-center gap-3 sm:gap-4">
                <ProductGridViewToggle value={gridView} onChange={handleGridViewChange} />

                <div className="flex items-center gap-2 text-xs">
                  <span className="text-slate-500 font-medium hidden sm:inline">Sort by:</span>
                  <select
                    value={filters.sortBy}
                    onChange={(e) =>
                      handleFilterChange({
                        sortBy: e.target.value as FilterState['sortBy']
                      })
                    }
                    className="bg-white text-slate-900 font-bold px-3 py-2 rounded-xl border border-slate-300 focus:outline-none focus:border-[#F5A623] cursor-pointer shadow-sm"
                  >
                    <option value="featured">Featured</option>
                    <option value="price-low">Price: Low to High</option>
                    <option value="price-high">Price: High to Low</option>
                    <option value="rating">Rating</option>
                    <option value="newest">Newest</option>
                  </select>
                </div>
                </div>
              </div>
            </div>

            {/* Product Cards Grid */}
            {filteredProducts.length > 0 ? (
              <div className={`grid ${PRODUCT_GRID_CLASSES[gridView]} gap-3 sm:gap-6`}>
                {filteredProducts.map((prod) => (
                  <ProductCard
                    key={prod.id}
                    product={prod}
                    compact={gridView === '4'}
                    layout={gridView === 'list' ? 'list' : 'grid'}
                  />
                ))}
              </div>
            ) : (
              <div className="w-full bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4 shadow-sm">
                <div className="text-4xl">{products.length === 0 ? '📦' : '🔍'}</div>
                <h3 className="text-lg font-bold text-slate-900">{products.length === 0 ? 'No products available' : 'No products found matching your filters'}</h3>
                <p className="text-xs text-slate-500 max-w-sm mx-auto">
                  {products.length === 0 ? 'There are currently no products available in the store. Please check back later.' : 'Try clearing your filter selection or searching for a different software keyword.'}
                </p>
                {products.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="bg-[#F5A623] text-white font-bold text-xs px-6 py-2.5 rounded-xl shadow-md hover:bg-amber-500 transition-colors cursor-pointer"
                >
                  Clear All Filters
                </button>
                )}
              </div>
            )}
          </div>
        </div>
      </main>

      {/* Mobile Filter Drawer */}
      <MobileFilterDrawer
        isOpen={isMobileFilterOpen}
        onClose={() => setIsMobileFilterOpen(false)}
        filters={filters}
        onFilterChange={handleFilterChange}
        onClearFilters={handleClearFilters}
        resultsCount={filteredProducts.length}
      />

      {/* Reusable Footer */}
      <Footer />

      {/* Floating WhatsApp Button */}
      <WhatsAppButton />
    </div>
  );
};

export default ProductListingPage;
