import React, { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Check, Download, Loader2, Mail } from 'lucide-react';
import WhatsAppIcon from '../common/WhatsAppIcon';
import type { Order } from '../../types/order';
import {
  CopyButton, ItemThumb, SUPPORT_WHATSAPP, accessType, inr, isFreeOrder, itemName, orderRef, useOrderDownload,
} from './orderUi';

const whatsAppLink = (message: string) => `https://wa.me/${SUPPORT_WHATSAPP}?text=${encodeURIComponent(message)}`;

/**
 * Thank you page after a confirmed payment (or free checkout), with a download button for every product.
 * An order without items is the short answer for a browser that cannot prove the order is its own.
 */
export const ThankYouOrder: React.FC<{ order: Order; guestToken?: string; isSignedIn: boolean }> = ({
  order, guestToken, isSignedIn,
}) => {
  const dl = useOrderDownload(guestToken);
  const ref = orderRef(order);
  const verified = order.items.length > 0;
  const firstName = order.customerName.trim().split(/\s+/)[0];
  const orderPage = guestToken
    ? `/order/${encodeURIComponent(ref)}?token=${encodeURIComponent(guestToken)}`
    : `/account/orders/${encodeURIComponent(ref)}`;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // A refunded or cancelled order stays "Paid", but its files are locked.
  if (order.status === 'Cancelled') {
    return (
      <main className="mx-auto w-full max-w-2xl flex-grow space-y-4 px-4 py-16 text-center">
        <h1 className="text-2xl font-extrabold text-slate-900">This order was cancelled</h1>
        <p className="text-sm text-slate-600">Its files can no longer be downloaded. Message us if you think this is a mistake.</p>
        <a href={whatsAppLink(`Hi, I need help with my order ${ref}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-700 hover:underline">
          <WhatsAppIcon className="h-4 w-4 fill-current" /> <span>Get help on WhatsApp</span>
        </a>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-2xl flex-grow space-y-5 px-4 py-8 sm:py-12">
      <div className="space-y-3 text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-600 text-white">
          <Check className="h-8 w-8" strokeWidth={3} />
        </div>
        <h1 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
          <span>Thank you for your purchase</span>
          {firstName && <span translate="no">, {firstName}</span>}
        </h1>
        <p className="text-sm text-slate-600">
          {verified && isFreeOrder(order) ? 'Your order is confirmed.' : 'Your payment is received and your order is confirmed.'}
        </p>
        <div className="inline-flex max-w-full items-center gap-1 rounded-xl border border-slate-200 bg-white py-1.5 pl-3 pr-1.5 text-xs">
          <span className="shrink-0 text-slate-500">Order number</span>
          <span className="min-w-0 break-all font-mono font-bold text-slate-900">{ref}</span>
          <CopyButton value={ref} />
        </div>
      </div>

      {dl.error && (
        <div role="alert" className="flex items-start justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs font-semibold text-rose-800">
          <span>{dl.error}</span>
          <button type="button" onClick={() => dl.setError(null)} className="font-bold">Dismiss</button>
        </div>
      )}

      {verified ? (
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-xs sm:p-6">
          <h2 className="text-lg font-extrabold text-slate-900">Your downloads</h2>
          <ul className="divide-y divide-slate-100">
            {order.items.map((item, index) => {
              const busy = dl.busyKey === `${ref}-${item.productId}`;
              return (
                <li key={item.id || `${item.productId}-${index}`} className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center">
                  <div className="flex min-w-0 flex-1 items-center gap-3">
                    <ItemThumb item={item} size="h-14 w-14" />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-slate-900">{itemName(item)}</p>
                      <p className="text-xs text-slate-500">{accessType(item)}</p>
                      {!item.hasDownload && (
                        <p className="mt-1 text-xs font-semibold text-amber-800">
                          This file is not ready to download here yet. Message us on WhatsApp and we will help you get it.
                        </p>
                      )}
                    </div>
                  </div>
                  {item.hasDownload ? (
                    <button
                      type="button"
                      onClick={() => void dl.download(order, item)}
                      disabled={busy}
                      className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#F5A623] px-5 py-3 text-sm font-extrabold text-slate-900 transition-colors hover:bg-[#e0951a] disabled:cursor-wait disabled:opacity-70 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 sm:w-auto"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                      <span>{busy ? 'Preparing...' : 'Download'}</span>
                    </button>
                  ) : (
                    <a
                      href={whatsAppLink(`Hi, I bought "${itemName(item)}" (order ${ref}). Please send me the download link.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex w-full shrink-0 items-center justify-center gap-2 rounded-xl border border-emerald-600 px-5 py-3 text-sm font-extrabold text-emerald-700 transition-colors hover:bg-emerald-50 sm:w-auto"
                    >
                      <WhatsAppIcon className="h-4 w-4 fill-current" /> <span>Get my file</span>
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
          <div className="flex items-center justify-between border-t border-slate-200 pt-4 text-sm font-extrabold text-slate-900">
            <span>{isFreeOrder(order) ? 'Total' : 'Total paid (with GST)'}</span>
            <span>{isFreeOrder(order) ? 'Free' : inr(order.totalAmount)}</span>
          </div>
        </section>
      ) : (
        <section className="space-y-3 rounded-3xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900 sm:p-6">
          <h2 className="text-lg font-extrabold">Open your download link from your email</h2>
          <p>To keep your files safe, we show them only to the buyer. Use the link in your order email. If you can't find it, check your spam folder.</p>
          {!isSignedIn && (
            <p>
              <span>Did you buy with an account?</span>{' '}
              <Link to="/login" state={{ from: { pathname: orderPage } }} className="font-extrabold underline">Sign in to download</Link>
            </p>
          )}
        </section>
      )}

      {verified && (
        <div className="flex items-start gap-3 rounded-2xl border border-slate-200 bg-white p-4 text-sm text-slate-600">
          <Mail className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" />
          <div className="min-w-0 space-y-1">
            <p>
              <span>We are also sending the order details to</span>{' '}
              <strong className="break-all text-slate-900" translate="no">{order.customerEmail}</strong>
            </p>
            <p>
              {guestToken
                ? 'You can download again any time from the private link in that email, no login needed.'
                : 'You can download again any time from My Orders.'}
            </p>
          </div>
        </div>
      )}

      <div className="flex flex-col items-center justify-center gap-x-6 gap-y-3 pt-1 text-sm font-bold sm:flex-row">
        {verified && (
          <Link to={orderPage} className="text-slate-700 underline underline-offset-4 hover:text-slate-900">View order details</Link>
        )}
        <a href={whatsAppLink(`Hi, I need help with my order ${ref}.`)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 text-emerald-700 hover:underline">
          <WhatsAppIcon className="h-4 w-4 fill-current" /> <span>Get help on WhatsApp</span>
        </a>
        <Link to="/products" className="text-slate-700 underline underline-offset-4 hover:text-slate-900">Continue shopping</Link>
      </div>
    </main>
  );
};

export default ThankYouOrder;
