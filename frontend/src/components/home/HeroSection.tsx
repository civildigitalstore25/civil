import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, IndianRupee, MessageCircle, Smartphone } from 'lucide-react';
import { useProducts } from '../../context/ProductContext';
import { lowestPriceOf, useQuickBuy } from '../../hooks/useQuickBuy';
import { fetchTopProductSlugs } from '../../services/topProductsApi';
import { BANNER_JOBS, rupees, withProducts } from './homeKit';

const BANNER_SIZE = 6;

const PROMISES = [
  { icon: Smartphone, text: 'Pay by UPI, card or net banking' },
  { icon: Download, text: 'Delivered online, nothing to courier' },
  { icon: MessageCircle, text: 'Ask us on WhatsApp before you buy' },
  { icon: IndianRupee, text: '18% GST is added at checkout' },
];

export const HeroSection: React.FC = () => {
  const { products, loading } = useProducts();
  const { addOnce, inCart, goToCheckout } = useQuickBuy();
  const [picked, setPicked] = useState('');
  /** The banner moves through the products by itself until the visitor touches it. */
  const [auto, setAuto] = useState(true);
  const [topSlugs, setTopSlugs] = useState<string[] | null>(null);

  useEffect(() => {
    let ignore = false;
    fetchTopProductSlugs().then((slugs) => {
      if (!ignore) setTopSlugs(slugs);
    });
    return () => {
      ignore = true;
    };
  }, []);

  // Highest paid sales value first, then the higher priced product.
  const jobs = useMemo(() => {
    if (!topSlugs) return [];
    const rankOf = (slug: string) => {
      const index = topSlugs.indexOf(slug);
      return index === -1 ? topSlugs.length : index;
    };
    return withProducts(BANNER_JOBS, products)
      .map((entry) => ({ ...entry, price: lowestPriceOf(entry.product) }))
      .filter((entry) => entry.price > 0)
      .sort((a, b) => rankOf(a.slug) - rankOf(b.slug) || b.price - a.price)
      .slice(0, BANNER_SIZE);
  }, [products, topSlugs]);
  const current = jobs.find((entry) => entry.slug === picked) ?? jobs[0];
  const lowest = jobs.length > 0 ? Math.min(...jobs.map((entry) => entry.price)) : 0;
  const added = current ? inCart(current.product) : false;

  const next = current && jobs[(jobs.indexOf(current) + 1) % jobs.length];
  const nextImage = next?.product.images[0];

  useEffect(() => {
    if (nextImage) new Image().src = nextImage;
  }, [nextImage]);

  const buyNow = () => {
    if (!current) return;
    addOnce([current.product]);
    goToCheckout();
  };

  return (
    <section className="w-full text-[#0D1B2A]">
      <div className="bg-[#FFB81C]">
        <div
          onPointerDown={() => setAuto(false)}
          onKeyDown={() => setAuto(false)}
          className="hero-picker mx-auto grid w-[92%] max-w-[1320px] items-center gap-7 py-8 sm:py-12 lg:grid-cols-[1.08fr_1fr] lg:gap-14 lg:py-14">
          <div className="min-w-0">
            <h1 className="font-display! max-w-[13ch] text-[2.6rem] font-extrabold leading-[0.95] sm:text-6xl lg:text-[4.75rem]">
              What are you working on?
            </h1>
            <p className="mt-3 max-w-[46ch] text-base sm:text-lg">
              Pick the job. We have the Excel sheet, template, plan or guide for it
              {lowest > 0 ? `, from ${rupees(lowest)}.` : '.'}
            </p>

            {jobs.length > 0 && (
              <div role="group" aria-label="Pick a job" className="mt-5 grid grid-cols-2 gap-2 sm:mt-7 sm:gap-2.5">
                {jobs.map((entry) => {
                  const active = entry.slug === current?.slug;
                  return (
                    <button
                      key={entry.slug}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setAuto(false);
                        setPicked(entry.slug);
                      }}
                      className={`relative flex min-h-14 cursor-pointer items-center justify-between gap-2 overflow-hidden rounded-lg px-3 py-2 text-left text-sm font-bold leading-tight transition duration-200 active:scale-[0.97] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0D1B2A] sm:min-h-16 sm:px-4 sm:text-lg ${
                        active ? 'bg-[#0D1B2A] text-white' : 'bg-white/55 hover:bg-white'
                      }`}
                    >
                      {entry.job}
                      <span className={`shrink-0 text-xs sm:text-base ${active ? 'text-[#FFB81C]' : ''}`}>
                        {rupees(entry.price)}
                      </span>
                      {active && auto && (
                        <span
                          aria-hidden="true"
                          onAnimationEnd={() => next && setPicked(next.slug)}
                          className="hero-progress absolute inset-x-0 bottom-0 h-1 bg-[#FFB81C]"
                        />
                      )}
                    </button>
                  );
                })}
              </div>
            )}

            <p className="mt-5 text-sm sm:text-base">
              Looking for software?{' '}
              <a href="#softwares" className="font-bold underline decoration-2 underline-offset-4">
                Shop by brand
              </a>
            </p>
          </div>

          {current ? (
            <article aria-live={auto ? 'off' : 'polite'} className="min-w-0 overflow-hidden rounded-2xl bg-white">
              <Link
                to={`/${current.product.slug}/`}
                className="flex aspect-[16/10] items-center justify-center bg-[#EDF1F7] p-4 sm:p-6"
              >
                {current.product.images[0] && (
                  <img
                    key={current.slug}
                    src={current.product.images[0]}
                    alt={current.product.name}
                    fetchPriority="high"
                    className="hero-product-in max-h-full max-w-full object-contain mix-blend-multiply"
                  />
                )}
              </Link>
              <div className="p-4 sm:p-6">
                <div key={current.slug} className="hero-text-in flex items-start justify-between gap-4">
                  <h2 className="line-clamp-2 min-h-[2.5em] text-base font-bold leading-tight sm:text-xl">
                    <Link to={`/${current.product.slug}/`} className="hover:underline">
                      {current.product.name}
                    </Link>
                  </h2>
                  <p className="font-display! shrink-0 text-4xl font-extrabold leading-none sm:text-5xl">
                    {rupees(current.price)}
                  </p>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2.5 sm:gap-3">
                  <button
                    type="button"
                    onClick={buyNow}
                    className="h-12 cursor-pointer rounded-lg bg-[#0D1B2A] text-base font-bold text-white transition-colors hover:bg-[#1B2D50] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
                  >
                    Buy now
                  </button>
                  {added ? (
                    <Link
                      to="/cart"
                      className="flex h-12 items-center justify-center gap-1.5 rounded-lg border-2 border-emerald-700 text-base font-bold text-emerald-800"
                    >
                      <Check className="h-5 w-5" aria-hidden="true" />
                      View cart
                    </Link>
                  ) : (
                    <button
                      type="button"
                      onClick={() => addOnce([current.product])}
                      className="h-12 cursor-pointer rounded-lg border-2 border-[#0D1B2A] text-base font-bold transition-colors hover:bg-[#EDF1F7] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]"
                    >
                      Add to cart
                    </button>
                  )}
                </div>
              </div>
            </article>
          ) : (
            (loading || !topSlugs) && <div className="aspect-[4/3] w-full rounded-2xl bg-white/50" aria-hidden="true" />
          )}
        </div>
      </div>

      <div className="bg-[#0D1B2A] text-white">
        <ul className="mx-auto grid w-[92%] max-w-[1320px] grid-cols-2 gap-x-4 gap-y-3 py-4 lg:grid-cols-4 lg:py-5">
          {PROMISES.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2.5 text-xs font-semibold leading-snug sm:text-sm">
              <Icon className="h-5 w-5 shrink-0 text-[#FFB81C]" aria-hidden="true" />
              {text}
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default HeroSection;
