import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2, Package } from 'lucide-react';
import AnnouncementBar from '../components/layout/AnnouncementBar';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import ReviewForm, { type ReviewFormResult } from '../components/review/ReviewForm';
import {
  reviewRequestApi,
  ReviewRequestError,
  type OrderToReview,
  type ProductToReview,
} from '../services/reviewRequestApi';
import type { ReviewInput } from '../types/review';

const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.');

const Thumb: React.FC<{ product: ProductToReview }> = ({ product }) =>
  product.image ? (
    <img src={product.image} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 object-cover" />
  ) : (
    <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#B45309]">
      <Package className="h-6 w-6" />
    </span>
  );

const Notice: React.FC<{ ok?: boolean; title: string; children?: React.ReactNode }> = ({ ok, title, children }) => (
  <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-8 text-center">
    {ok ? (
      <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
    ) : (
      <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
    )}
    <h1 className="text-xl font-extrabold">{title}</h1>
    {children}
    <Link
      to="/products"
      className="inline-block rounded-xl bg-[#F5A623] px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-[#e0951a]"
    >
      Browse products
    </Link>
  </div>
);

const StopEmails: React.FC<{ token: string }> = ({ token }) => {
  const [state, setState] = useState<'ask' | 'saving' | 'done'>('ask');
  const [error, setError] = useState('');

  if (state === 'done') return <Notice ok title="You will not get review emails again" />;
  const stop = async () => {
    setState('saving');
    setError('');
    try {
      await reviewRequestApi.stop(token);
      setState('done');
    } catch (err) {
      setError(messageOf(err));
      setState('ask');
    }
  };
  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-8 text-center">
      <h1 className="text-xl font-extrabold">Stop review emails?</h1>
      <p className="text-sm text-slate-600">You will still get emails about your orders and downloads.</p>
      {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
      <button
        type="button"
        onClick={() => void stop()}
        disabled={state === 'saving'}
        className="h-11 rounded-xl bg-slate-900 px-6 text-sm font-extrabold text-white hover:bg-slate-700 disabled:opacity-60"
      >
        {state === 'saving' ? 'Saving...' : 'Stop review emails'}
      </button>
    </div>
  );
};

const OrderReviews: React.FC<{ token: string; firstProduct: string; firstRating: number }> = ({
  token,
  firstProduct,
  firstRating,
}) => {
  const [order, setOrder] = useState<OrderToReview | null>(null);
  const [selected, setSelected] = useState(firstProduct);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    reviewRequestApi.getOrder(token).then(
      (result) => active && setOrder(result),
      (err: unknown) => active && setError(messageOf(err)),
    );
    return () => {
      active = false;
    };
  }, [token]);

  if (error) return <Notice title="We could not open this page"><p className="text-sm text-slate-600">{error}</p></Notice>;
  if (!order) return <div aria-label="Loading" className="h-96 animate-pulse rounded-2xl bg-slate-200" />;
  if (!order.products.length) return <Notice title="These products can no longer be reviewed" />;

  const open = order.products.filter((product) => !product.reviewed);
  const current = open.find((product) => product.id === selected) ?? open[0];
  const others = order.products.filter((product) => product !== current);

  if (!current) {
    return (
      <Notice ok title="Thank you for your review">
        <p className="text-sm text-slate-600">
          {order.preview ? 'This was a test, so nothing was saved.' : 'It will appear in the store after we check it.'}
        </p>
      </Notice>
    );
  }

  const submit = async (input: ReviewInput): Promise<ReviewFormResult> => {
    try {
      await reviewRequestApi.submit(token, current.id, input);
    } catch (err) {
      const field = err instanceof ReviewRequestError ? err.field : undefined;
      return { ok: false, message: messageOf(err), ...(field ? { field } : {}) };
    }
    setOrder({
      ...order,
      products: order.products.map((product) => (product === current ? { ...product, reviewed: true } : product)),
    });
    window.scrollTo({ top: 0 });
    return { ok: true };
  };

  return (
    <>
      <div className="space-y-1">
        <h1 className="text-2xl font-extrabold">Review your purchase</h1>
        <p className="text-sm text-slate-600">Tell other buyers what worked for you and what did not.</p>
      </div>
      {order.preview && (
        <p className="rounded-xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-900">
          This is a test page. Nothing you send here is saved.
        </p>
      )}
      <div className="flex items-center gap-3">
        <Thumb product={current} />
        <p className="text-base font-bold">{current.name}</p>
      </div>
      <ReviewForm
        key={current.id}
        heading="Your review"
        submitLabel="Send review"
        autoFocus={false}
        initial={current.id === firstProduct ? { rating: firstRating } : undefined}
        note={
          <>
            Shown as <strong>{order.displayName}</strong> with a Verified Buyer badge, after we check it.
          </>
        }
        onSubmit={submit}
      />
      {others.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold text-slate-700">Also in this order</h2>
          <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white px-4">
            {others.map((product) => (
              <li key={product.id} className="flex items-center gap-3 py-3">
                <Thumb product={product} />
                <p className="min-w-0 flex-1 text-sm font-bold">{product.name}</p>
                {product.reviewed ? (
                  <span className="flex items-center gap-1 text-sm font-bold text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" /> Reviewed
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setSelected(product.id);
                      window.scrollTo({ top: 0 });
                    }}
                    className="h-10 shrink-0 rounded-xl border border-[#B45309] px-4 text-sm font-bold text-[#B45309] hover:bg-amber-50"
                  >
                    Review
                  </button>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
};

/** Opened from the review email (/review-order?token=...). No login needed: the link proves the purchase. */
export const ReviewOrderPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const rating = Number(params.get('rating'));

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 font-sans text-slate-900">
      <header className="sticky top-0 z-50 w-full shadow-sm">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>
      <main className="mx-auto w-full max-w-xl flex-grow space-y-5 px-4 py-8 md:py-12">
        {params.get('stop') ? (
          <StopEmails token={token} />
        ) : (
          <OrderReviews
            token={token}
            firstProduct={params.get('product') || ''}
            firstRating={rating >= 1 && rating <= 5 ? Math.floor(rating) : 0}
          />
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ReviewOrderPage;
