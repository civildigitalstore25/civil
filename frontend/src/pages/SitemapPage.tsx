import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import BlogLayout from '../components/blog/BlogLayout';
import { useProducts } from '../context/ProductContext';
import { useBackendBrands } from '../hooks/useBackendBrands';
import { blogApi, type BlogPostSummary } from '../services/blogApi';
import { categoryPath } from '../utils/categoryPath';
import type { Product } from '../types/product';

const STORE_PAGES = [
  { name: 'Home', path: '/' },
  { name: 'All Products', path: '/products' },
  { name: 'Customer Reviews', path: '/reviews' },
  { name: 'Blog', path: '/blog' },
  { name: 'Refer a friend', path: '/refer' },
  { name: 'Contact Us', path: '/contact-us' },
  { name: 'Privacy Policy', path: '/privacy-policy' },
  { name: 'Refund Policy', path: '/return-and-refund-policy' },
];

const LINK_CLASS = 'inline-block py-1 leading-snug text-slate-700 hover:text-[#B45309] hover:underline';
const SECTION_TITLE_CLASS = 'border-b border-slate-200 pb-2 text-xl font-extrabold';

interface CategoryGroup {
  name: string;
  slug: string;
  products: Product[];
}

interface BrandGroup {
  name: string;
  categories: CategoryGroup[];
}

const byName = (a: { name: string }, b: { name: string }) =>
  a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' });

/** Brand, then category, then product. Products without a brand or category go last. */
const groupProducts = (products: Product[]): BrandGroup[] => {
  const brands = new Map<string, Map<string, CategoryGroup>>();
  for (const product of products) {
    if (!product.slug || (product.status && product.status !== 'active')) continue;
    const brandName = product.software || '';
    const categoryName = product.category || '';
    const categories = brands.get(brandName) ?? new Map<string, CategoryGroup>();
    const group = categories.get(categoryName) ?? { name: categoryName, slug: product.categorySlug || '', products: [] };
    group.products.push(product);
    categories.set(categoryName, group);
    brands.set(brandName, categories);
  }
  const unnamedLast = (a: { name: string }, b: { name: string }) =>
    Number(!a.name) - Number(!b.name) || byName(a, b);
  return [...brands]
    .map(([name, categories]) => ({
      name,
      categories: [...categories.values()]
        .map((group) => ({ ...group, products: group.products.sort(byName) }))
        .sort(unnamedLast),
    }))
    .sort(unnamedLast);
};

/** Every public page of the store in one list, kept current from the live catalogue and blog. */
export const SitemapPage: React.FC = () => {
  const { products, loading } = useProducts();
  const { allBrands } = useBackendBrands();
  const [posts, setPosts] = useState<BlogPostSummary[]>([]);

  useEffect(() => {
    blogApi.listPublished().then(setPosts).catch((error) => console.error('Failed to load blog posts:', error));
  }, []);

  const groups = useMemo(() => groupProducts(products), [products]);

  return (
    <BlogLayout>
      <Helmet>
        <title>Sitemap | Civil DigitalStore</title>
        <meta name="description" content="All pages, product categories, products and blog posts of Civil DigitalStore in one list." />
        <link rel="canonical" href={`${window.location.origin}/sitemap`} />
      </Helmet>

      <div className="mx-auto max-w-6xl space-y-10 px-4 py-8 md:py-14">
        <div>
          <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Sitemap</h1>
          <p className="mt-2 text-slate-600">Every page and product in our store, in one list.</p>
        </div>

        <section aria-labelledby="sitemap-pages">
          <h2 id="sitemap-pages" className={SECTION_TITLE_CLASS}>Store pages</h2>
          <ul className="mt-3 grid grid-cols-2 gap-x-6 text-sm sm:grid-cols-3 lg:grid-cols-4">
            {STORE_PAGES.map((page) => (
              <li key={page.path}>
                <Link to={page.path} className={LINK_CLASS}>{page.name}</Link>
              </li>
            ))}
          </ul>
        </section>

        {loading && <p role="status" className="text-slate-500">Loading products...</p>}
        {!loading && groups.length === 0 && (
          <p className="text-slate-600">We couldn't load the products. Please refresh the page.</p>
        )}

        {groups.map((brand) => {
          const brandSlug = allBrands.find((item) => item.name === brand.name)?.slug;
          return (
            <section key={brand.name || 'other'}>
              <h2 className={SECTION_TITLE_CLASS}>
                {brandSlug ? (
                  <Link to={categoryPath(brandSlug)} className="hover:text-[#B45309] hover:underline">{brand.name}</Link>
                ) : (
                  brand.name || 'Other products'
                )}
              </h2>
              <div className="mt-4 gap-x-8 sm:columns-2 lg:columns-3">
                {brand.categories.map((category) => (
                  <div key={category.name || 'other'} className="mb-5 break-inside-avoid">
                    {category.name ? (
                      <h3 className="text-sm font-bold text-slate-900">
                        {category.slug ? (
                          <Link to={categoryPath(category.slug)} className="hover:text-[#B45309] hover:underline">
                            {category.name}
                          </Link>
                        ) : (
                          category.name
                        )}
                      </h3>
                    ) : (
                      brand.categories.length > 1 && <h3 className="text-sm font-bold text-slate-900">More</h3>
                    )}
                    <ul className="mt-1 text-sm">
                      {category.products.map((product) => (
                        <li key={product.id}>
                          <Link to={`/${product.slug}/`} className={LINK_CLASS}>{product.name}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </section>
          );
        })}

        {posts.length > 0 && (
          <section aria-labelledby="sitemap-blog">
            <h2 id="sitemap-blog" className={SECTION_TITLE_CLASS}>Blog posts</h2>
            <ul className="mt-3 grid gap-x-8 text-sm sm:grid-cols-2">
              {posts.map((post) => (
                <li key={post.id}>
                  <Link to={`/blog/${post.slug}`} className={LINK_CLASS}>{post.title}</Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </BlogLayout>
  );
};

export default SitemapPage;
