import React, { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { Download, Eye, ShieldCheck, Zap } from 'lucide-react';
import type { Product } from '../../types/product';
import { useCart } from '../../context/CartContext';
import ProductAccessPicker from './ProductAccessPicker';
import ProductShareButtons from './ProductShareButtons';
import {
  buildAccessPlans,
  dealState,
  displayText,
  formatIstDateTime,
  freeOfferState,
  hasLiveWindow,
  plainText,
  reviewStats,
} from '../../utils/productDisplay';
import { productWhatsAppUrl } from '../../utils/productEnquiry';
import { useNow } from '../../hooks/useNow';
import OfferCountdown from './OfferCountdown';
import WhatsAppIcon from '../common/WhatsAppIcon';

interface ProductInfoSectionProps {
  product: Product;
  /** Live view total from session-deduped tracking (SoftzCart-style). */
  totalViews?: number;
  /** Told the WhatsApp link for the picked plan and quantity, so the floating chat button sends the same. */
  onWhatsAppUrlChange?: (url: string) => void;
}

export const ProductInfoSection: React.FC<ProductInfoSectionProps> = ({ product, totalViews = 0, onWhatsAppUrlChange }) => {
  const { addToCart } = useCart();
  const navigate = useNavigate();
  const [quantity, setQuantity] = useState(1);
  const [addedToCart, setAddedToCart] = useState(false);
  // Live free/deal state (civil-ecommerce useProductDetailDealFree): re-evaluated every second while a
  // window is upcoming/active so prices flip exactly at start/end. The interval is cleaned up by useNow.
  const now = useNow(hasLiveWindow(product));
  const free = freeOfferState(product, now);
  const deal = dealState(product, now);
  const freeOn = free.status === 'active';
  const dealOn = !freeOn && deal.status === 'active';
  const plans = useMemo(() => buildAccessPlans(product), [product, free.status, deal.status]); // eslint-disable-line react-hooks/exhaustive-deps
  const [selectedId, setSelectedId] = useState(plans[0]?.id || '');
  const selected = plans.find((plan) => plan.id === selectedId) || plans[0];
  const whatsAppUrl = productWhatsAppUrl(product, { plan: selected, quantity });
  useEffect(() => onWhatsAppUrlChange?.(whatsAppUrl), [onWhatsAppUrlChange, whatsAppUrl]);
  const reviews = reviewStats(product);
  const brand = displayText(product.brand || product.company);
  const category = displayText(product.category);
  const version = displayText(product.version);
  const summary = plainText(product.shortDescription);
  const showSummary = summary && summary !== product.name.trim();
  const format = displayText(product.format);
  const fileSize = displayText(product.fileSize);
  const savings = selected?.compareINR && selected.compareINR > selected.priceINR ? selected.compareINR - selected.priceINR : 0;

  const purchase = () => {
    if (!selected || product.isOutOfStock) return;
    addToCart(
      {
        ...product,
        id: `${product.id}::${selected.id}`,
        name: plans.length > 1 ? `${product.name} (${selected.label})` : product.name,
        license: selected.label,
        price: selected.priceINR,
        oldPrice: selected.compareINR || 0,
      } as typeof product & { license?: string },
      quantity,
    );
  };

  const handleAddToCart = () => {
    purchase();
    setAddedToCart(true);
    setTimeout(() => setAddedToCart(false), 3000);
  };

  return (
    <div className="flex flex-col space-y-3 text-slate-900">
      {(brand || category || version) && (
        <div className="flex flex-wrap items-center gap-1.5">
          {(brand || category) && (
            <span className="rounded-md border border-[#F5A623]/30 bg-[#F5A623]/15 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-[#D97706]">
              {brand || category}
            </span>
          )}
          {version && <span className="text-xs font-semibold text-slate-500">v{version}</span>}
          {product.badge && displayText(product.badge) && (
            <span className="rounded-md border border-emerald-200 bg-emerald-100 px-2.5 py-1 text-xs font-bold uppercase tracking-wide text-emerald-800">
              {product.badge}
            </span>
          )}
        </div>
      )}

      <h1 className="text-xl font-bold leading-snug text-slate-900 sm:text-2xl">{product.name}</h1>

      <ProductShareButtons productName={product.name} variant="inline" />

      <div className="flex flex-wrap items-center gap-2 text-xs">
          {reviews ? (
            <a
              href="#reviews"
              title="See customer reviews"
              className="flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-100 px-3 py-1 transition-colors hover:border-[#F5A623]"
            >
              <span className="text-amber-500">{'\u2605'.repeat(Math.round(reviews.rating))}{'\u2606'.repeat(5 - Math.round(reviews.rating))}</span>
              <span className="font-extrabold text-slate-900">{reviews.rating.toFixed(1)}</span>
              <span className="text-xs text-slate-500">({reviews.count} {reviews.count === 1 ? 'review' : 'reviews'})</span>
            </a>
          ) : (
            <a href="#reviews" className="text-xs font-semibold text-[#D97706] hover:underline">
              No reviews yet &middot; Write a review
            </a>
          )}
          {totalViews > 0 && (
            <span
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#F5A623]/40 bg-[#F5A623]/10 px-3 py-1 font-semibold text-[#B45309]"
              title="Total product page views"
            >
              <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {totalViews.toLocaleString('en-IN')}
              <span className="font-medium text-[#B45309]/80">{totalViews === 1 ? 'view' : 'views'}</span>
            </span>
          )}
          {(product.downloadsCount || 0) > 0 && (
            <span
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-1 font-semibold text-slate-700"
              title="Total successful downloads"
            >
              <Download className="h-3.5 w-3.5 shrink-0" aria-hidden />
              {(product.downloadsCount || 0).toLocaleString('en-IN')}
              <span className="font-medium text-slate-500">
                {(product.downloadsCount || 0) === 1 ? 'download' : 'downloads'}
              </span>
            </span>
          )}
      </div>

      {freeOn && free.endMs !== null && (
        <OfferCountdown variant="featured" tone="free" targetMs={free.endMs} label="Free for a limited time - claim it before it ends" />
      )}
      {freeOn && free.endMs === null && (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">Free for a limited time</p>
      )}
      {dealOn && deal.endMs !== null && (
        <OfferCountdown variant="featured" tone="deal" targetMs={deal.endMs} label="Limited time offer - grab it before it ends" />
      )}
      {!freeOn && free.status === 'upcoming' && free.startMs !== null && (
        <div className="space-y-2">
          <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
            This product will be FREE from {formatIstDateTime(free.startMs)}
            {free.endMs !== null ? ` to ${formatIstDateTime(free.endMs)}` : ''}.
          </p>
          <OfferCountdown tone="upcoming" targetMs={free.startMs} label="Free offer starts in" />
        </div>
      )}
      {!freeOn && !dealOn && deal.status === 'upcoming' && deal.startMs !== null && (
        <OfferCountdown tone="upcoming" targetMs={deal.startMs} label="Deal starts in" />
      )}

      {freeOn && selected && (
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="text-2xl font-black text-emerald-600">FREE</span>
          {selected.compareINR ? (
            <span className="text-sm font-medium text-slate-400 line-through">₹{selected.compareINR.toLocaleString('en-IN')}</span>
          ) : null}
          <span className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">100% OFF</span>
        </div>
      )}

      {selected && selected.priceINR > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap items-baseline gap-3">
            {selected.isDeal && (
              <span className="rounded-md bg-rose-600 px-2 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-white">Deal</span>
            )}
            <span className="text-2xl font-bold text-slate-900">₹{(selected.priceINR * quantity).toLocaleString()}</span>
            {savings > 0 && selected.compareINR && (
              <span className="text-sm font-medium text-slate-400 line-through">₹{(selected.compareINR * quantity).toLocaleString()}</span>
            )}
          </div>
          {savings > 0 && selected.compareINR && (
            <span className="ml-1 rounded-md border border-[#F5A623]/30 bg-[#F5A623]/15 px-2 py-0.5 text-xs font-bold text-[#D97706]">
              -{Math.round((savings / selected.compareINR) * 100)}% OFF
            </span>
          )}
          {savings > 0 && (
            <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800">
              You save ₹{(savings * quantity).toLocaleString()}
            </p>
          )}
        </div>
      )}

      <ProductAccessPicker plans={plans} selectedId={selected?.id || ''} onSelect={setSelectedId} />

      {(format || fileSize) && (
        <div className="flex flex-wrap gap-2">
          {format && <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800">{format}</span>}
          {fileSize && <span className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-bold text-slate-800">{fileSize}</span>}
        </div>
      )}

      {showSummary && <p className="text-sm leading-relaxed text-slate-600">{summary}</p>}

      {product.isOutOfStock ? (
        <p className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-bold text-rose-700">Out of stock</p>
      ) : (
        selected && (
          <>
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">Quantity</span>
              <div className="flex items-center rounded-lg border border-slate-200 bg-slate-100 p-0.5">
                <button type="button" onClick={() => setQuantity((value) => Math.max(1, value - 1))} className="h-7 w-7 cursor-pointer rounded-md border border-slate-200 bg-white text-sm font-semibold">-</button>
                <span className="w-8 text-center text-xs font-bold">{quantity}</span>
                <button type="button" onClick={() => setQuantity((value) => value + 1)} className="h-7 w-7 cursor-pointer rounded-md border border-slate-200 bg-white text-sm font-semibold">+</button>
              </div>
            </div>

            {/* Desktop / tablet actions */}
            <div className="hidden sm:flex sm:flex-col sm:gap-2">
              <a
                href={whatsAppUrl}
                target="_blank"
                rel="noreferrer"
                className="flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#25D366] hover:bg-[#20bd5a] py-3 text-sm font-extrabold text-white shadow-sm shadow-[#25D366]/25 transition-all"
              >
                <WhatsAppIcon className="w-5 h-5 fill-white shrink-0" />
                <span>Order on WhatsApp</span>
              </a>
              {freeOn ? (
                <button type="button" onClick={() => { purchase(); navigate('/checkout'); }} className="w-full cursor-pointer rounded-lg bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-700">
                  Get it Free
                </button>
              ) : (
                <div className="flex gap-2">
                  <button type="button" onClick={handleAddToCart} className={`flex-1 cursor-pointer rounded-xl border-2 border-[#F5A623] bg-white py-3 text-sm font-bold text-[#B45309] ${addedToCart ? 'border-emerald-600 text-emerald-700' : ''}`}>
                    {addedToCart ? 'Added to cart' : 'Add to cart'}
                  </button>
                  <button type="button" onClick={() => { purchase(); navigate('/checkout'); }} className="flex-1 cursor-pointer rounded-xl bg-gradient-to-r from-[#F5A623] to-[#FFAA00] py-3 text-sm font-bold text-white">
                    Buy now →
                  </button>
                </div>
              )}
            </div>

            {/* Mobile sticky action bar — portaled to body so it sits flush on the viewport */}
            {typeof document !== 'undefined' &&
              createPortal(
                <div
                  className="sm:hidden border-t border-slate-200 bg-white px-3 pt-2 shadow-[0_-6px_20px_rgba(15,23,42,0.1)]"
                  style={{
                    position: 'fixed',
                    left: 0,
                    right: 0,
                    bottom: 0,
                    zIndex: 40,
                    margin: 0,
                    paddingBottom: 'max(0.5rem, env(safe-area-inset-bottom, 0px))',
                  }}
                >
                  {freeOn ? (
                    <button type="button" onClick={() => { purchase(); navigate('/checkout'); }} className="w-full cursor-pointer rounded-xl bg-emerald-600 py-3 text-sm font-extrabold text-white">
                      Get it Free
                    </button>
                  ) : (
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={handleAddToCart}
                        className={`flex-1 cursor-pointer rounded-xl border-2 py-3 text-sm font-extrabold ${
                          addedToCart
                            ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                            : 'border-[#F5A623] bg-white text-[#B45309]'
                        }`}
                      >
                        {addedToCart ? 'Added' : 'Add to Cart'}
                      </button>
                      <button
                        type="button"
                        onClick={() => { purchase(); navigate('/checkout'); }}
                        className="flex-1 cursor-pointer rounded-xl bg-gradient-to-r from-[#F5A623] to-[#FFAA00] py-3 text-sm font-extrabold text-white"
                      >
                        Buy Now →
                      </button>
                    </div>
                  )}
                </div>,
                document.body,
              )}
          </>
        )
      )}

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-2 pb-20 sm:pb-0">
        {[
          { title: 'Secure payment', text: 'Safe checkout', icon: ShieldCheck },
          { title: 'Instant delivery', text: 'Digital download', icon: Zap },
        ].map((item) => (
          <div key={item.title} className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-2">
            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white text-amber-600 shadow-sm">
              <item.icon className="h-4 w-4" />
            </span>
            <span>
              <span className="block text-xs font-bold text-slate-900">{item.title}</span>
              <span className="block text-[11px] text-slate-500">{item.text}</span>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ProductInfoSection;
