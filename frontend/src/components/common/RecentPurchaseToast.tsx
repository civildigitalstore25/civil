import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { X } from 'lucide-react';
import { fetchRecentPurchases, type RecentPurchase } from '../../services/recentPurchasesApi';
import { formatTimeAgo } from '../../utils/formatTimeAgo';

const VISIBLE_MS = 5500;
const GAP_MS = 3500;
const REFRESH_MS = 5 * 60 * 1000;

const HIDDEN_PREFIXES = ['/payment', '/admin', '/login', '/register', '/forgot-password', '/reset-password', '/change-password', '/review-order'];

const shouldHide = (pathname: string) =>
  HIDDEN_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));

/** Healargo-style toast that cycles real paid purchases. Compact on mobile so it clears the sticky cart bar. */
export const RecentPurchaseToast: React.FC = () => {
  const { pathname } = useLocation();
  const hidden = shouldHide(pathname);

  const [purchases, setPurchases] = useState<RecentPurchase[]>([]);
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);

  const clearTimers = useCallback(() => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);

  const schedule = useCallback((fn: () => void, ms: number) => {
    const id = setTimeout(fn, ms);
    timers.current.push(id);
  }, []);

  const scheduleHide = useCallback(() => {
    schedule(() => {
      setVisible(false);
      schedule(() => {
        setIndex((i) => (i + 1) % Math.max(purchases.length, 1));
      }, GAP_MS);
    }, VISIBLE_MS);
  }, [purchases.length, schedule]);

  useEffect(() => {
    if (hidden) return;
    let cancelled = false;

    const load = async () => {
      const rows = await fetchRecentPurchases(12);
      if (!cancelled) {
        setPurchases(rows);
        setIndex(0);
      }
    };

    void load();
    const refreshId = setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(refreshId);
    };
  }, [hidden]);

  useEffect(() => {
    clearTimers();
    if (hidden || purchases.length === 0) {
      setVisible(false);
      return;
    }

    setVisible(true);
    scheduleHide();

    return clearTimers;
  }, [hidden, purchases, index, clearTimers, scheduleHide]);

  // Keep the toast up while someone points at it or tabs into it, so the link does not vanish mid-click.
  const pause = () => {
    if (visible) clearTimers();
  };
  const resume = () => {
    if (!visible) return;
    clearTimers();
    scheduleHide();
  };

  const dismiss = () => {
    clearTimers();
    setVisible(false);
    schedule(() => {
      setIndex((i) => (i + 1) % Math.max(purchases.length, 1));
    }, GAP_MS);
  };

  if (hidden || purchases.length === 0) return null;

  const item = purchases[index % purchases.length];
  if (!item) return null;

  const thumb = item.productImage ? (
    <img src={item.productImage} alt="" className="h-full w-full object-contain" />
  ) : (
    <span className="text-[10px] font-extrabold text-[#F5A623] sm:text-sm">CDS</span>
  );

  const productPath = item.productSlug ? `/${item.productSlug}/` : '';
  const body = (className: string, children: React.ReactNode) =>
    productPath ? (
      <Link
        to={productPath}
        onClick={dismiss}
        className={`group rounded-2xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#F5A623] ${className}`}
      >
        {children}
      </Link>
    ) : (
      <div className={className}>{children}</div>
    );

  return (
    <div
      className={`pointer-events-none fixed bottom-[max(4.75rem,calc(3.75rem+env(safe-area-inset-bottom,0px)))] left-3 z-50 w-[min(calc(100%-5.5rem),18rem)] transition-all duration-500 sm:bottom-6 sm:w-[min(100%-1.5rem,20rem)] ${
        visible ? 'visible translate-y-0 opacity-100' : 'invisible translate-y-2 opacity-0'
      }`}
      aria-live="polite"
      onPointerEnter={(e) => e.pointerType === 'mouse' && pause()}
      onPointerLeave={(e) => e.pointerType === 'mouse' && resume()}
      onFocus={pause}
      onBlur={resume}
    >
      {/* Mobile: compact two-line chip */}
      <div className="pointer-events-auto relative rounded-2xl border border-slate-200 bg-white shadow-md sm:hidden">
        {body(
          'flex items-center gap-2 py-1.5 pl-1.5 pr-8',
          <>
            <div className="flex h-8 w-8 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-slate-100">
              {thumb}
            </div>
            <div className="min-w-0">
              <p className="truncate text-[11px] leading-tight text-slate-800">
                <span className="font-extrabold">{item.buyerName}</span>
                {' bought '}
                <span className="font-semibold">{item.productTitle}</span>
              </p>
              <p className="mt-0.5 truncate text-[10px] font-medium leading-tight text-slate-500">
                {formatTimeAgo(item.purchasedAt)}
                {productPath && <span className="font-bold text-[#B45309]"> · View product</span>}
              </p>
            </div>
          </>,
        )}
        <button
          type="button"
          onClick={dismiss}
          className="absolute inset-y-0 right-0 flex w-8 items-center justify-center rounded-r-2xl text-slate-400 hover:text-slate-700"
          aria-label="Dismiss"
        >
          <X className="h-3 w-3" />
        </button>
      </div>

      {/* Desktop / tablet: original card */}
      <div className="pointer-events-auto relative hidden rounded-2xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10 sm:block">
        {body(
          'flex items-center gap-3 p-3',
          <>
            <div className="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100">
              {thumb}
            </div>
            <div className="min-w-0 pr-3">
              <p className="text-xs font-semibold leading-snug text-slate-900">
                <span className="font-extrabold">{item.buyerName}</span>
                {' purchased '}
                <span className="font-bold text-slate-800 group-hover:underline">{item.productTitle}</span>
              </p>
              <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                {formatTimeAgo(item.purchasedAt)}
                {productPath && <span className="font-bold text-[#B45309]"> · View product</span>}
              </p>
            </div>
          </>,
        )}
        <button
          type="button"
          onClick={dismiss}
          className="absolute -right-1.5 -top-1.5 flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-slate-500 shadow-sm hover:text-slate-800"
          aria-label="Dismiss"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>
    </div>
  );
};

export default RecentPurchaseToast;
