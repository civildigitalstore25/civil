import React, { useState } from 'react';
import { X } from 'lucide-react';
import logo from '../../assets/logo.png';
import type { CommunityOffer } from '../../services/communityPopupApi';
import WhatsAppIcon from './WhatsAppIcon';

interface CommunityPopupCardProps {
  inviteUrl: string;
  offer: CommunityOffer | null;
  /** "join" asks the visitor to join, "offer" shows the coupon afterwards. */
  step: 'join' | 'offer';
  onJoin: () => void;
  onAlreadyJoined: () => void;
  onClose: () => void;
  headingId?: string;
}

const BUTTON =
  'flex h-13 w-full cursor-pointer items-center justify-center gap-2.5 rounded-lg text-base font-bold transition-colors focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623]';

const OfferStep: React.FC<{ offer: CommunityOffer; headingId?: string; onClose: () => void }> = ({
  offer,
  headingId,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(offer.code);
      setCopied(true);
    } catch {
      // Clipboard blocked: the code is on screen to type in.
    }
  };

  return (
    <>
      <h2 id={headingId} className="font-display! text-[2.1rem] font-extrabold leading-none sm:text-[2.4rem]">
        Your {offer.discount} discount
      </h2>
      <p className="mt-3 text-[#4A566C]">
        Enter this coupon code in your cart or at checkout{offer.selectedProductsOnly ? '. It works on selected products.' : '.'}
      </p>
      <div className="mt-5 flex items-center justify-between gap-3 rounded-xl border-2 border-dashed border-[#0D1B2A] bg-[#FFF4D6] py-2 pl-4 pr-2">
        <span className="font-display! min-w-0 break-all text-left text-4xl font-extrabold leading-tight">{offer.code}</span>
        <button
          type="button"
          onClick={() => void copy()}
          className="h-11 shrink-0 cursor-pointer rounded-lg px-3 font-bold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-[#F5A623]"
        >
          <span aria-live="polite">{copied ? 'Copied' : 'Copy'}</span>
        </button>
      </div>
      <button type="button" onClick={onClose} className={`${BUTTON} mt-4 bg-[#0D1B2A] text-white hover:bg-[#1B2D50]`}>
        Start shopping
      </button>
    </>
  );
};

/** The popup's contents, also shown as the preview in the admin panel. */
export const CommunityPopupCard: React.FC<CommunityPopupCardProps> = ({
  inviteUrl,
  offer,
  step,
  onJoin,
  onAlreadyJoined,
  onClose,
  headingId,
}) => (
  <div className="relative w-full overflow-hidden rounded-3xl bg-white text-center text-[#0D1B2A] shadow-2xl">
    <div
      className="flex h-36 items-center justify-center bg-[#0B7038] sm:h-40"
      style={{
        backgroundImage:
          'radial-gradient(circle at 92% 110%, #FFB81C 0, #FFB81C00 48%), radial-gradient(circle at 15% 0, #2FAE67 0, #2FAE6700 55%)',
      }}
    >
      <div className="relative flex h-28 w-28 items-center justify-center rounded-full border-3 border-[#FFB81C] bg-white">
        <img src={logo} alt="Civil DigitalStore" className="-ml-1 w-[5.75rem]" />
        <span className="absolute -bottom-1 -right-4 flex h-11 w-11 items-center justify-center rounded-full bg-white text-[#0B7A40] shadow-md">
          <WhatsAppIcon className="h-6 w-6" />
        </span>
      </div>
    </div>

    <div className="px-5 pb-6 pt-6 sm:px-7">
      {step === 'offer' && offer ? (
        <OfferStep offer={offer} headingId={headingId} onClose={onClose} />
      ) : (
        <>
          <h2 id={headingId} className="font-display! text-[2.1rem] font-extrabold leading-none sm:text-[2.4rem]">
            Join our WhatsApp community
          </h2>
          <p className="mt-3 font-bold">Civil DigitalStore Community</p>
          <p className="mt-1 text-[#4A566C]">{offer
              ? `Join for our offers and new Excel sheets, and get ${offer.discount} off.`
              : 'Get our offers and new Excel sheets on WhatsApp. It is free to join.'}</p>
          <a
            href={inviteUrl || undefined}
            target="_blank"
            rel="noreferrer"
            onClick={onJoin}
            className={`${BUTTON} mt-5 bg-[#0B7A40] text-white hover:bg-[#096434]`}
          >
            <WhatsAppIcon className="h-5 w-5" />
            Join now
          </a>
          <button
            type="button"
            onClick={onAlreadyJoined}
            className={`${BUTTON} mt-3 border-2 border-[#0D1B2A] hover:bg-[#EDF1F7]`}
          >
            I have already joined
          </button>
        </>
      )}
    </div>

    <button
      type="button"
      onClick={onClose}
      aria-label="Close"
      className="absolute right-3 top-3 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-black/45 text-white transition-colors hover:bg-black/65 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-white"
    >
      <X className="h-5 w-5" aria-hidden="true" />
    </button>
  </div>
);

export default CommunityPopupCard;
