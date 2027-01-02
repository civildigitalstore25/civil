import React, { useEffect, useRef, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { communityPopupApi, type CommunityOffer } from '../../services/communityPopupApi';
import CommunityPopupCard from './CommunityPopupCard';

const STORAGE_KEY = 'civil_community_popup';
const OPEN_AFTER_MS = 15_000;
const TYPING_RETRY_MS = 5_000;
const ASK_AGAIN_AFTER_MS = 7 * 24 * 60 * 60 * 1000;

/** Shown to every visitor, signed in or not, on all pages except the admin panel. */
// Not on the thank you page either: it would cover the buyer's download buttons.
const isHidden = (pathname: string) =>
  pathname === '/admin' || pathname.startsWith('/admin/') || pathname.startsWith('/payment/');

const readSaved = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

/**
 * Stored as "joined", or the time the visitor closed the popup. "code" means they tapped Join and have not
 * closed the coupon yet: phones may reload the page after WhatsApp opens, so the coupon is shown again.
 */
const alreadyAnswered = () => {
  const saved = readSaved();
  return saved === 'joined' || (saved !== null && Date.now() - Number(saved) < ASK_AGAIN_AFTER_MS);
};

const remember = (value: string) => {
  try {
    localStorage.setItem(STORAGE_KEY, value);
  } catch {
    // Private browsing: the popup may show again on the next visit.
  }
};

const isTyping = () => Boolean(document.activeElement?.matches('input, textarea, select, [contenteditable="true"]'));

export const CommunityPopup: React.FC = () => {
  const { pathname } = useLocation();
  const hidden = isHidden(pathname);
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [popup, setPopup] = useState<{ inviteUrl: string; offer: CommunityOffer | null } | null>(null);
  const [step, setStep] = useState<'join' | 'offer'>(() => (readSaved() === 'code' ? 'offer' : 'join'));
  const openNow = useRef(step === 'offer');
  const counted = useRef(false);
  const [answered, setAnswered] = useState(alreadyAnswered);

  useEffect(() => {
    if (answered || hidden || popup) return;
    let cancelled = false;
    void communityPopupApi.getPopup().then((result) => {
      if (!cancelled) setPopup(result);
    });
    return () => {
      cancelled = true;
    };
  }, [answered, hidden, popup]);

  useEffect(() => {
    if (answered || hidden || !popup) return;
    const dialog = dialogRef.current;
    let timer: ReturnType<typeof setTimeout>;
    const open = () => {
      if (isTyping()) {
        timer = setTimeout(open, TYPING_RETRY_MS);
        return;
      }
      if (!dialog || dialog.open) return;
      dialog.showModal();
      // Once per page load, and not when it only comes back to show the coupon.
      if (!counted.current && !openNow.current) {
        counted.current = true;
        communityPopupApi.count('shown');
      }
    };
    timer = setTimeout(open, openNow.current ? 0 : OPEN_AFTER_MS);
    return () => {
      clearTimeout(timer);
      dialog?.close();
    };
  }, [answered, hidden, popup]);

  if (answered || hidden || !popup) return null;

  const answer = (value: string) => {
    remember(value);
    setAnswered(true);
  };
  const close = () => {
    if (step === 'join') communityPopupApi.count('closed');
    answer(step === 'offer' ? 'joined' : String(Date.now()));
  };
  const join = () => {
    if (!popup.offer) {
      answer('joined');
      return;
    }
    remember('code');
    openNow.current = true;
    setStep('offer');
  };

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby="community-popup-title"
      onCancel={close}
      onClick={(event) => event.target === event.currentTarget && close()}
      className="m-auto w-[min(calc(100%-2rem),27.5rem)] max-w-none overflow-visible bg-transparent p-0 font-sans backdrop:bg-[#0D1B2A]/70"
    >
      <CommunityPopupCard
        headingId="community-popup-title"
        inviteUrl={popup.inviteUrl}
        offer={popup.offer}
        step={step}
        // After the click, so the link is still on the page when the browser follows it.
        onJoin={() => {
          communityPopupApi.count('joinClicks');
          window.setTimeout(join);
        }}
        onAlreadyJoined={() => {
          communityPopupApi.count('alreadyJoined');
          join();
        }}
        onClose={close}
      />
    </dialog>
  );
};

export default CommunityPopup;
