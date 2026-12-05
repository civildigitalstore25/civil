import React, { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { AlertCircle, ShieldCheck } from 'lucide-react';
import AnnouncementBar from '../components/layout/AnnouncementBar';
import Header from '../components/layout/Header';
import Navbar from '../components/layout/Navbar';
import Footer from '../components/layout/Footer';
import WhatsAppIcon from '../components/common/WhatsAppIcon';
import { orderService } from '../services/orderService';
import { guestOrderTokens } from '../services/guestOrderTokens';
import { useAuth } from '../hooks/useAuth';
import type { Order } from '../types/order';
import {
  CopyButton, ItemAction, ItemThumb, PaymentBadge, StatusBadge, SUPPORT_WHATSAPP, accessType, formatIst, inr,
  isFreeOrder, itemName, orderRef, useOrderDownload,
} from '../components/orders/orderUi';

/**
 * Order page for guest checkout, opened from the private link in the order email
 * (/order/:orderId?token=...). No login needed: the secret token proves access.
 */
export const GuestOrderPage: React.FC = () => {
  const { orderId = '' } = useParams();
  const [params] = useSearchParams();
  const token = params.get('token') || guestOrderTokens.get(orderId) || '';
  const { isAuthenticated } = useAuth();
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const dl = useOrderDownload(token);

  useEffect(() => {
    let active = true;
    if (!token) {
      setError('This order link is incomplete. Please open the link from your order email.');
      setLoading(false);
      return;
    }
    setLoading(true);
    void orderService.fetchGuestOrder(orderId, token).then(({ order: o, error: e }) => {
      if (!active) return;
      setOrder(o);
      setError(o ? null : e || 'Could not load this order.');
      setLoading(false);
      // Remember the token in this browser so the payment page / later visits work too.
      if (o) guestOrderTokens.save(orderId, token);
    });
    return () => {
      active = false;
    };
  }, [orderId, token]);

  const chrome = (body: React.ReactNode) => (
    <div className="flex min-h-screen flex-col bg-slate-50 font-sans text-slate-900">
      <header className="sticky top-0 z-50 w-full shadow-sm">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>
      <main className="mx-auto w-full max-w-4xl flex-grow space-y-6 px-4 py-8 sm:px-6 md:py-12">{body}</main>
      <Footer />
    </div>
  );

  if (loading) {
    return chrome(
      <div className="animate-pulse space-y-4">
        <div className="h-8 w-64 rounded bg-slate-200" />
        <div className="h-56 rounded-3xl bg-slate-200" />
      </div>
    );
  }

  if (!order) {
    return chrome(
      <div className="mx-auto max-w-lg space-y-4 rounded-3xl border border-rose-200 bg-white p-10 text-center">
        <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
        <p className="text-sm font-semibold text-slate-700">{error}</p>
        <p className="text-xs text-slate-500">
          Need help? Contact us on WhatsApp with your order ID and the email you used at checkout.
        </p>
        <a
          href={`https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(`Hi, I need my download link for order ${orderId}.`)}`}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#25D366] px-4 py-2 text-xs font-extrabold text-white"
        >
          <WhatsAppIcon className="h-4 w-4 fill-white" /> WhatsApp Support
        </a>
      </div>
    );
  }

  const ref = orderRef(order);
  const discount = order.couponDiscount || 0;

  return chrome(
    <>
      <div className="space-y-1">
        <div className="flex items-center gap-1">
          <h1 className="font-mono text-xl font-extrabold text-slate-900 sm:text-2xl">{ref}</h1>
          <CopyButton value={ref} />
        </div>
        <p className="text-xs text-slate-500">
          Placed {formatIst(order.createdAt)} &middot; {order.customerName} ({order.customerEmail})
        </p>
        <div className="flex flex-wrap gap-2 pt-1">
          <PaymentBadge order={order} />
          <StatusBadge order={order} />
        </div>
      </div>

      <div className="flex items-start gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900">
        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-600" />
        <span>
          This is your private order page. Bookmark it or keep the order email: you can download your files any time
          with this link, no login needed. Do not share it.
        </span>
      </div>

      {dl.error && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          <span>{dl.error}</span>
          <button type="button" onClick={() => dl.setError(null)} className="font-bold">Dismiss</button>
        </div>
      )}

      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs">
        <h2 className="mb-4 text-sm font-extrabold uppercase tracking-wide text-slate-700">Items ({order.items.length})</h2>
        <div className="divide-y divide-slate-100">
          {order.items.map((item) => (
            <div key={item.id || item.productId} className="flex flex-wrap items-center gap-x-4 gap-y-3 py-3 sm:flex-nowrap">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <ItemThumb item={item} />
                <div className="min-w-0">
                  <p className="text-sm font-bold text-slate-900">{itemName(item)}</p>
                  <p className="text-[11px] font-semibold text-slate-500">
                    {accessType(item)} &middot; {item.fileFormat || 'ZIP Download'} &middot; {inr(item.price)} x {item.quantity}
                  </p>
                </div>
              </div>
              <span className="shrink-0 text-sm font-extrabold">{item.price > 0 ? inr(item.price * item.quantity) : 'Free'}</span>
              <div className="flex w-full *:flex-1 *:justify-center sm:w-auto sm:*:flex-none">
                <ItemAction
                  order={order}
                  item={item}
                  busy={dl.busyKey === `${ref}-${item.productId}`}
                  onDownload={() => void dl.download(order, item)}
                />
              </div>
            </div>
          ))}
        </div>
        <dl className="ml-auto mt-4 max-w-sm space-y-1 border-t border-slate-200 pt-3 text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Subtotal</dt><dd className="font-semibold">{inr(order.subtotal)}</dd></div>
          {discount > 0 && (
            <div className="flex justify-between"><dt className="text-slate-500">Coupon{order.couponCode ? ` (${order.couponCode})` : ''}</dt><dd className="font-semibold text-emerald-700">-{inr(discount)}</dd></div>
          )}
          <div className="flex justify-between"><dt className="text-slate-500">GST (18%)</dt><dd className="font-semibold">{inr(order.gst)}</dd></div>
          <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold">
            <span>Total</span>
            <span>{isFreeOrder(order) ? `${inr(0)} (Free)` : inr(order.totalAmount)}</span>
          </div>
        </dl>
      </section>

      {!isAuthenticated && (
        <div className="rounded-3xl border border-amber-200 bg-amber-50 p-5 text-xs text-amber-900 space-y-2">
          <p className="font-extrabold text-sm">Keep all your purchases in one place</p>
          <p>
            Create a free account with <strong>{order.customerEmail}</strong>. Then open <strong>My Orders</strong> and click
            <strong> "Add past guest orders"</strong> to see this order there too.
          </p>
          <Link
            to="/register"
            className="inline-block rounded-xl bg-[#F5A623] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#e0951a]"
          >
            Create Account
          </Link>
        </div>
      )}
    </>
  );
};

export default GuestOrderPage;
