import React, { useEffect, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import AnnouncementBar from '../components/layout/AnnouncementBar';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import ThankYouOrder from '../components/orders/ThankYouOrder';
import { useCart } from '../context/CartContext';
import { paymentService, type PaymentStatusOrder } from '../services/paymentService';
import { mapBackendOrder, orderService } from '../services/orderService';
import { guestOrderTokens } from '../services/guestOrderTokens';
import { useAuth } from '../hooks/useAuth';
import { trackPurchase } from '../utils/storeAnalytics';
import posthog, { isPostHogEnabled } from '../posthog';
import { posthogLog } from '../posthogLogs';

const MAX_PENDING_CHECKS = 10;
const CHECK_INTERVAL_MS = 3000;

/** True the first time only: this page can be reopened later, when the cart already holds new products. */
const firstVisitAfterPayment = (orderId: string): boolean => {
  const key = `cart_cleared_${orderId}`;
  try {
    if (localStorage.getItem(key)) return false;
    localStorage.setItem(key, '1');
  } catch {
    // Without storage the cart is emptied on every visit, as before.
  }
  return true;
};

export const PaymentResultPage: React.FC = () => {
  const { merchantOrderId = '' } = useParams();
  const { clearCart } = useCart();
  const { isAuthenticated } = useAuth();
  const guestToken = guestOrderTokens.get(merchantOrderId);
  const [order, setOrder] = useState<PaymentStatusOrder | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [checks, setChecks] = useState(0);
  const clearedRef = useRef(false);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const check = async (attempt: number) => {
      try {
        const latest = await paymentService.getStatus(merchantOrderId);
        if (cancelled) return;
        setOrder(latest);
        setError(null);
        setChecks(attempt);
        if (latest.paymentStatus === 'Paid' && !clearedRef.current) {
          clearedRef.current = true;
          trackPurchase(latest);
          const itemCount = latest.items?.length ?? 0;
          const analyticsKey = `posthog_order_completed_${merchantOrderId}`;
          let shouldCaptureAnalytics = true;
          try {
            shouldCaptureAnalytics = !sessionStorage.getItem(analyticsKey);
            if (shouldCaptureAnalytics) sessionStorage.setItem(analyticsKey, 'true');
          } catch {
            // Keep payment confirmation working when browser storage is unavailable.
          }
          if (shouldCaptureAnalytics) {
            if (isPostHogEnabled) {
              posthog.capture('order_completed', {
                item_count: itemCount,
              });
            }
            posthogLog.info('payment confirmed', { item_count: itemCount });
          }
          if (firstVisitAfterPayment(merchantOrderId)) clearCart();
          // Keep the local order cache for signed-in users only (shared computers + guests).
          if (isAuthenticated) {
            try {
              const existing = orderService.getOrders();
              const exists = existing.some((o) => o.id === latest.orderId || o.orderId === latest.orderId);
              if (!exists) {
                orderService.saveOrders([latest as any, ...existing]);
              }
            } catch {
              // ignore localStorage error
            }
          }
        }
        if (latest.paymentStatus === 'Pending' && attempt < MAX_PENDING_CHECKS) {
          timer = setTimeout(() => void check(attempt + 1), CHECK_INTERVAL_MS);
        }
      } catch (err: any) {
        if (!cancelled) setError(err?.message || 'Unable to confirm payment status.');
      }
    };

    void check(1);
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [merchantOrderId]);

  const paid = order?.paymentStatus === 'Paid';
  const failed = order?.paymentStatus === 'Failed';
  const pending = !error && (!order || order.paymentStatus === 'Pending');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      <header className="sticky top-0 z-50 w-full shadow-sm">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>

      {paid && order ? (
        <ThankYouOrder order={mapBackendOrder(order)} guestToken={guestToken} isSignedIn={isAuthenticated} />
      ) : (
      <main className="flex-grow max-w-xl mx-auto w-full px-4 py-16 text-center space-y-6">
        {pending && (
          <>
            <div className="w-12 h-12 border-4 border-[#F5A623] border-t-transparent rounded-full animate-spin mx-auto" />
            <h2 className="text-2xl font-extrabold">Confirming your payment...</h2>
            <p className="text-xs text-slate-500">
              {checks >= MAX_PENDING_CHECKS
                ? 'PhonePe has not confirmed this payment yet. If money was debited, it will update shortly; check My Orders.'
                : 'Please wait while we confirm your PhonePe payment. Do not close this page.'}
            </p>
          </>
        )}

        {(failed || error) && (
          <>
            <div className="w-20 h-20 bg-rose-50 rounded-full flex items-center justify-center mx-auto text-4xl text-rose-600">
              &#10007;
            </div>
            <h2 className="text-2xl font-extrabold">{failed ? 'Payment Failed' : 'Could not confirm payment'}</h2>
            <p className="text-xs text-slate-500">
              {error || 'Your PhonePe payment was not completed. No order has been placed; your cart is still saved.'}
            </p>
            <Link to={isAuthenticated ? '/checkout' : '/checkout?guest=1'} className="inline-block bg-[#F5A623] text-white font-extrabold text-xs px-6 py-3 rounded-xl shadow-md">
              Try Again
            </Link>
          </>
        )}
      </main>
      )}

      <Footer />
    </div>
  );
};

export default PaymentResultPage;
