import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowRight, BadgeCheck, Loader2, Package } from 'lucide-react';
import BlogLayout from '../components/blog/BlogLayout';
import ReviewCard from '../components/review/ReviewCard';
import { StarRating } from '../components/review/StarRating';
import { REVIEW_EVENTS, reviewApi } from '../services/reviewApi';
import {
  EMPTY_REVIEW_SUMMARY,
  type ReviewedProduct,
  type ReviewSort,
  type ReviewSummary,
  type StoreReview,
} from '../types/review';

const PAGE_SIZE = 12;

const SORT_OPTIONS: { value: ReviewSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'oldest', label: 'Oldest' },
  { value: 'highest', label: 'Highest rating' },
  { value: 'lowest', label: 'Lowest rating' },
];

const SELECT_CLASS =
  'h-11 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-800 outline-none focus-visible:border-[#F5A623] focus-visible:ring-2 focus-visible:ring-[#F5A623]/40';

/** The product a review is about; the whole row opens the product page. */
const ReviewedProductLink: React.FC<{ product: StoreReview['product'] }> = ({ product }) => {
  const [imageFailed, setImageFailed] = useState(false);
  return (
    <Link
      to={`/${product.slug}/`}
      className="group flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 p-2.5 transition hover:border-[#F5A623] hover:bg-amber-50"
    >
      <span className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-white">
        {product.image && !imageFailed ? (
          <img src={product.image} alt="" loading="lazy" onError={() => setImageFailed(true)} className="h-full w-full object-contain" />
        ) : (
          <Package className="h-5 w-5 text-slate-400" />
        )}
      </span>
      <span className="min-w-0 flex-1">
        <span className="line-clamp-2 text-sm font-bold leading-snug text-slate-900">{product.name}</span>
        <span className="mt-0.5 flex items-center gap-1 text-xs font-bold text-[#B45309] group-hover:underline">
          View product <ArrowRight className="h-3.5 w-3.5" />
        </span>
      </span>
    </Link>
  );
};

/** All approved customer reviews in the store, each linked to its product. */
export const ReviewsPage: React.FC = () => {
  const [params, setParams] = useSearchParams();
  const product = params.get('product') || '';

  const [reviews, setReviews] = useState<StoreReview[]>([]);
  const [summary, setSummary] = useState<ReviewSummary>(EMPTY_REVIEW_SUMMARY);
  const [products, setProducts] = useState<ReviewedProduct[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [sort, setSort] = useState<ReviewSort>('newest');
  const [rating, setRating] = useState(0);
  const [verifiedOnly, setVerifiedOnly] = useState(false);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState('');
  const latestRequest = useRef(0);
  const failedPage = useRef(1);

  const load = useCallback(
    async (nextPage: number) => {
      const append = nextPage > 1;
      const requestId = ++latestRequest.current;
      setError('');
      setLoading(!append);
      setLoadingMore(append);
      const result = await reviewApi.getAll({ page: nextPage, limit: PAGE_SIZE, sort, rating, verifiedOnly, product });
      if (requestId !== latestRequest.current) return; // a newer filter choice replaced this request
      setLoading(false);
      setLoadingMore(false);
      if (!result.ok) {
        failedPage.current = nextPage;
        if (!append) setReviews([]);
        setError(result.message);
        return;
      }
      setSummary(result.summary);
      setProducts(result.products);
      setTotal(result.pagination.total);
      setPage(result.pagination.page);
      setHasMore(result.pagination.hasMore);
      setReviews((prev) =>
        append ? [...prev, ...result.reviews.filter((r) => !prev.some((p) => p.id === r.id))] : result.reviews,
      );
    },
    [sort, rating, verifiedOnly, product],
  );

  useEffect(() => {
    void load(1);
    const refresh = () => void load(1);
    window.addEventListener(REVIEW_EVENTS.changed, refresh);
    return () => window.removeEventListener(REVIEW_EVENTS.changed, refresh);
  }, [load]);

  const chooseProduct = (slug: string) => setParams(slug ? { product: slug } : {}, { replace: true });

  const filtered = Boolean(product || rating || verifiedOnly);
  const clearFilters = () => {
    setRating(0);
    setVerifiedOnly(false);
    chooseProduct('');
  };

  const all = summary.totalReviews;
  const verified = summary.verifiedReviews ?? 0;

  return (
    <BlogLayout>
      <Helmet>
        <title>Customer Reviews | Civil DigitalStore</title>
        <meta name="description" content="Read customer reviews of Civil DigitalStore products, with a link to each product." />
        <link rel="canonical" href={`${window.location.origin}/reviews`} />
      </Helmet>

      <div className="mx-auto max-w-6xl px-4 py-8 md:py-14">
        <h1 className="text-3xl font-extrabold tracking-tight md:text-4xl">Customer Reviews</h1>
        <p className="mt-2 max-w-2xl text-slate-600">
          Every published review in our store. Open the product under a review to see its details and price.
        </p>

        {all > 0 && (
          <section aria-label="Ratings and filters" className="mt-7 grid gap-6 rounded-2xl border border-slate-200 bg-slate-50 p-5 md:grid-cols-[auto_1fr_1fr] md:gap-10 md:p-6">
            <div className="flex items-center gap-4 md:flex-col md:items-start md:justify-center md:gap-2">
              <p className="text-5xl font-black leading-none">{summary.averageRating.toFixed(1)}</p>
              <div className="space-y-1">
                <StarRating rating={summary.averageRating} size="lg" />
                <p className="text-sm font-semibold text-slate-600">
                  {all} {all === 1 ? 'review' : 'reviews'}
                </p>
                {verified > 0 && (
                  <p className="flex items-center gap-1 text-xs font-bold text-emerald-700">
                    <BadgeCheck className="h-3.5 w-3.5" /> {verified} {verified === 1 ? 'from verified buyer' : 'from verified buyers'}
                  </p>
                )}
              </div>
            </div>

            <div className="space-y-1">
              {([5, 4, 3, 2, 1] as const).map((star) => {
                const count = summary.distribution[`${star}`];
                const active = rating === star;
                return (
                  <button
                    key={star}
                    type="button"
                    disabled={!count}
                    aria-pressed={active}
                    aria-label={`${star} star: ${count} review${count === 1 ? '' : 's'}`}
                    onClick={() => setRating(active ? 0 : star)}
                    className={`flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-xs transition ${
                      active ? 'bg-amber-100 ring-1 ring-amber-300' : count ? 'hover:bg-white' : 'cursor-default'
                    }`}
                  >
                    <span className="w-11 shrink-0 text-left font-bold text-slate-700">{star} star</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-slate-200">
                      <span className="block h-full rounded-full bg-amber-400" style={{ width: `${(count / all) * 100}%` }} />
                    </span>
                    <span className="w-8 shrink-0 text-right font-bold text-slate-600">{count}</span>
                  </button>
                );
              })}
            </div>

            <div className="space-y-3">
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Product</span>
                <select value={product} onChange={(event) => chooseProduct(event.target.value)} className={SELECT_CLASS}>
                  <option value="">All products</option>
                  {product && !products.some((item) => item.slug === product) && <option value={product}>{product}</option>}
                  {products.map((item) => (
                    <option key={item.slug} value={item.slug}>
                      {item.name} ({item.reviewCount})
                    </option>
                  ))}
                </select>
              </label>
              <label className="block space-y-1.5">
                <span className="text-xs font-bold text-slate-700">Sort by</span>
                <select value={sort} onChange={(event) => setSort(event.target.value as ReviewSort)} className={SELECT_CLASS}>
                  {SORT_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              {verified > 0 && (
                <label className="flex cursor-pointer items-center gap-2 text-sm font-semibold text-slate-800">
                  <input
                    type="checkbox"
                    checked={verifiedOnly}
                    onChange={(event) => setVerifiedOnly(event.target.checked)}
                    className="h-4 w-4 accent-[#D97706]"
                  />
                  Verified buyers only
                </label>
              )}
            </div>
          </section>
        )}

        {filtered && !loading && !error && (
          <p className="mt-6 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600" role="status">
            Showing {total} of {all} reviews
            <button type="button" onClick={clearFilters} className="font-bold text-[#B45309] hover:underline">
              Clear filters
            </button>
          </p>
        )}

        {loading && reviews.length === 0 && (
          <p role="status" className="mt-10 flex items-center gap-2 text-slate-600">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading reviews...
          </p>
        )}

        {!loading && !error && reviews.length === 0 && (
          <p className="mt-10 text-slate-600">{filtered ? 'No reviews match these filters.' : 'No reviews yet.'}</p>
        )}

        {reviews.length > 0 && (
          <ul
            aria-busy={loading}
            className={`mt-6 grid items-start gap-4 md:grid-cols-2 lg:gap-5 ${loading ? 'opacity-50' : ''}`}
          >
            {reviews.map((review) => (
              <li key={review.id} className="min-w-0">
                <ReviewCard review={review} footer={<ReviewedProductLink product={review.product} />} />
              </li>
            ))}
          </ul>
        )}

        {error && (
          <div role="alert" className="mt-8 rounded-2xl border border-rose-200 bg-rose-50 p-5 text-sm text-rose-900">
            <p>{error}</p>
            <button
              type="button"
              onClick={() => void load(failedPage.current)}
              className="mt-3 h-10 rounded-xl border border-rose-300 bg-white px-4 font-bold hover:bg-rose-100"
            >
              Try again
            </button>
          </div>
        )}

        {hasMore && !loading && !error && (
          <div className="mt-8 text-center">
            <button
              type="button"
              disabled={loadingMore}
              onClick={() => void load(page + 1)}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#F5A623] bg-white px-6 text-sm font-bold text-[#B45309] transition hover:bg-[#F5A623] hover:text-slate-900 disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
              Show more reviews
            </button>
          </div>
        )}
      </div>
    </BlogLayout>
  );
};

export default ReviewsPage;
