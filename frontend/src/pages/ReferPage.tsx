import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import BlogLayout from '../components/blog/BlogLayout';
import { useAuth } from '../hooks/useAuth';
import { salesOffersApi, type MyReferral, type StoreOffers } from '../services/salesOffersApi';

const PRIMARY =
  'inline-flex h-12 cursor-pointer items-center justify-center rounded-xl bg-[#0D1B2A] px-6 text-sm font-bold text-white hover:bg-[#1B2D50]';
const STATES = { ready: 'Ready to use', used: 'Used', expired: 'Expired' } as const;

const day = (value: string) =>
  new Date(value).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** The customer's own friend link, how it works and what it has earned. */
export const ReferPage: React.FC = () => {
  const { isAuthenticated } = useAuth();
  const [offer, setOffer] = useState<StoreOffers['referral'] | undefined>(undefined);
  const [mine, setMine] = useState<MyReferral | null>(null);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let active = true;
    void salesOffersApi.get().then((offers) => active && setOffer(offers.referral));
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !offer) return;
    let active = true;
    salesOffersApi
      .mine()
      .then((found) => active && setMine(found))
      .catch((err: unknown) => active && setError(err instanceof Error ? err.message : 'Could not load your link. Please try again.'));
    return () => {
      active = false;
    };
  }, [isAuthenticated, offer]);

  const copy = async () => {
    if (!mine) return;
    try {
      await navigator.clipboard.writeText(mine.url);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    } catch {
      // The link stays selectable in the box.
    }
  };

  const message = mine && `I buy civil engineering files from Civil DigitalStore. This link gives you ${mine.friendPercent}% off your first order: ${mine.url}`;

  return (
    <BlogLayout>
      <Helmet>
        <title>Refer a friend | Civil DigitalStore</title>
        <meta name="description" content="Share your Civil DigitalStore link. Your friend gets a discount on the first order, and you get a coupon when they buy." />
        <link rel="canonical" href="https://www.civildigitalstore.com/refer" />
      </Helmet>
      <div className="mx-auto w-full max-w-3xl px-4 py-10 sm:px-6 sm:py-14">
        <h1 className="font-display! text-4xl font-extrabold leading-none text-[#0D1B2A] sm:text-5xl">Refer a friend</h1>

        {offer === undefined && <p className="mt-6 text-sm text-slate-500">Loading...</p>}
        {offer === null && (
          <p className="mt-6 text-slate-700">Refer a friend is not available right now. Please check again later.</p>
        )}

        {offer && (
          <>
            <p className="mt-4 max-w-xl text-lg text-slate-700">
              {`Your friend gets ${offer.friendPercent}% off their first order. You get a ${offer.rewardPercent}% coupon when they buy.`}
            </p>

            <section className="mt-8 rounded-2xl border border-[#F5A623] bg-amber-50 p-5 sm:p-6">
              {!isAuthenticated ? (
                <>
                  <p className="font-bold text-slate-900">Sign in to get your link.</p>
                  <p className="mt-1 text-sm text-slate-600">Bought as a guest? Your link is in your order email.</p>
                  <Link to="/login" state={{ from: { pathname: '/refer', search: '' } }} className={`${PRIMARY} mt-4`}>
                    Sign in
                  </Link>
                </>
              ) : mine && message ? (
                <>
                  <label htmlFor="friend-link" className="text-sm font-bold text-slate-900">Your link</label>
                  <input
                    id="friend-link"
                    readOnly
                    value={mine.url}
                    onFocus={(event) => event.target.select()}
                    className="mt-2 h-12 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900"
                  />
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <a
                      href={`https://wa.me/?text=${encodeURIComponent(message)}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex h-12 items-center justify-center rounded-xl bg-[#0B7A40] px-6 text-sm font-bold text-white hover:bg-[#096434]"
                    >
                      Share on WhatsApp
                    </a>
                    <button type="button" onClick={() => void copy()} className={PRIMARY}>
                      {copied ? 'Link copied' : 'Copy link'}
                    </button>
                  </div>
                  <p className="mt-4 text-sm text-slate-700">
                    {`Friends who bought with your link: ${mine.friends}`}
                  </p>
                </>
              ) : (
                <p role={error ? 'alert' : undefined} className={`text-sm ${error ? 'font-semibold text-rose-700' : 'text-slate-500'}`}>
                  {error || 'Loading...'}
                </p>
              )}
            </section>

            {mine && mine.rewards.length > 0 && (
              <section className="mt-8">
                <h2 className="text-xl font-extrabold text-slate-900">Your coupons</h2>
                <ul className="mt-3 divide-y divide-slate-200 border-y border-slate-200">
                  {mine.rewards.map((reward) => (
                    <li key={reward.code} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
                      <span translate="no" className="font-mono font-bold text-slate-900">{reward.code}</span>
                      <span>{`${reward.percent}% off`}</span>
                      <span className="text-slate-500">{`Until ${day(reward.validTo)}`}</span>
                      <span className={`ml-auto font-bold ${reward.state === 'ready' ? 'text-emerald-700' : 'text-slate-500'}`}>
                        {STATES[reward.state]}
                      </span>
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <section className="mt-8">
              <h2 className="text-xl font-extrabold text-slate-900">How it works</h2>
              <ul className="mt-3 list-disc space-y-2 pl-5 text-slate-700">
                <li>Share your link with a friend who has not bought from us before.</li>
                <li>They open it and order. The discount is taken off at checkout.</li>
                <li>We email you a coupon when their payment goes through. You can use it once within 90 days.</li>
                <li>You get a coupon for each new friend who buys. Your own link does not work for your own orders.</li>
                <li>One coupon or friend discount can be used in an order. Free products do not count.</li>
              </ul>
            </section>
          </>
        )}
      </div>
    </BlogLayout>
  );
};

export default ReferPage;
