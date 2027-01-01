import React, { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { Gift, X } from 'lucide-react';
import { salesOffersApi } from '../../services/salesOffersApi';
import { saveFriendCode } from '../../utils/friendLink';

/** Greets a visitor who opened a friend's link, and keeps the link so that checkout applies the discount. */
export const FriendWelcome: React.FC = () => {
  const { pathname, search, hash } = useLocation();
  const navigate = useNavigate();
  const [percent, setPercent] = useState<number | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(search);
    const code = params.get('ref')?.trim().toUpperCase();
    if (!code || !/^FRIEND-[A-Z0-9]{8}$/.test(code)) return;
    params.delete('ref');
    const rest = params.toString();
    // The address is cleaned, so copying it does not pass the friend's link on by accident.
    navigate({ pathname, search: rest ? `?${rest}` : '', hash }, { replace: true });
    void salesOffersApi.checkFriend(code).then((found) => {
      if (!found) return;
      saveFriendCode(code);
      setPercent(found);
    });
  }, [pathname, search, hash, navigate]);

  if (percent === null) return null;
  return (
    <div role="status" className="flex items-center justify-center gap-3 bg-[#F5A623] px-4 py-2.5 text-sm text-[#0D1B2A]">
      <Gift className="h-5 w-5 shrink-0" aria-hidden="true" />
      <p className="font-bold">
        {`Your friend gave you ${percent}% off your first order. We take it off at checkout.`}
      </p>
      <button
        type="button"
        onClick={() => setPercent(null)}
        aria-label="Close"
        className="flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg hover:bg-black/10"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};

export default FriendWelcome;
