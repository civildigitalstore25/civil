import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Gift } from 'lucide-react';
import { salesOffersApi, type ReferralOffer } from '../../services/salesOffersApi';

/** Points signed-in customers to their friend link. Hidden while refer a friend is off. */
export const ReferFriendCard: React.FC = () => {
  const [offer, setOffer] = useState<ReferralOffer | null>(null);

  useEffect(() => {
    let active = true;
    void salesOffersApi.get().then((offers) => active && setOffer(offers.referral));
    return () => {
      active = false;
    };
  }, []);

  if (!offer) return null;
  return (
    <section className="flex flex-col gap-4 rounded-2xl border border-amber-200 bg-amber-50 p-5 sm:flex-row sm:items-center">
      <Gift className="h-8 w-8 shrink-0 text-[#B45309]" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h2 className="text-base font-extrabold text-slate-900">Refer a friend</h2>
        <p className="mt-0.5 text-sm text-slate-600">
          {`Your friend gets ${offer.friendPercent}% off their first order. You get a ${offer.rewardPercent}% coupon when they buy.`}
        </p>
      </div>
      <Link
        to="/refer"
        className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-[#0D1B2A] px-5 text-sm font-bold text-white hover:bg-[#1B2D50]"
      >
        Get my link
      </Link>
    </section>
  );
};

export default ReferFriendCard;
