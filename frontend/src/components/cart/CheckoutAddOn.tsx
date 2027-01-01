import React, { useEffect, useState } from 'react';
import { useCart } from '../../context/CartContext';
import { useProducts } from '../../context/ProductContext';
import { useQuickBuy } from '../../hooks/useQuickBuy';
import { salesOffersApi, type StoreOffers } from '../../services/salesOffersApi';
import type { Product } from '../../types/product';
import { canBeAddOn, isOwnSheet } from '../../utils/addOn';
import { rupees } from '../home/homeKit';

/** One more product, added to the order with a tick just before payment. */
export const CheckoutAddOn: React.FC = () => {
  const { products } = useProducts();
  const { removeItem, cartItems } = useCart();
  const { addOnce, inCart, priceOf } = useQuickBuy();
  const [addOn, setAddOn] = useState<StoreOffers['addOn']>(null);
  // Kept once shown, so ticking the box does not swap the offer for another product.
  const [offeredId, setOfferedId] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void salesOffersApi.get().then((offers) => active && setAddOn(offers.addOn));
    return () => {
      active = false;
    };
  }, []);

  if (!addOn) return null;
  const usable = products.filter(canBeAddOn);
  const notInCart = usable.filter((product) => !inCart(product));
  const offered: Product | undefined =
    usable.find((product) => product.id === offeredId) ??
    notInCart.find((product) => product.id === addOn.productId) ??
    notInCart.find(isOwnSheet);
  if (!offered) return null;
  const ticked = inCart(offered);

  const toggle = () => {
    setOfferedId(offered.id);
    if (!ticked) {
      addOnce([offered]);
      return;
    }
    const line = cartItems.find((item) => item.productId.split('::')[0] === offered.id);
    if (line) removeItem(line.id);
  };

  return (
    <label
      className={`flex cursor-pointer items-center gap-3 rounded-2xl border-2 p-3.5 transition-colors ${
        ticked ? 'border-emerald-600 bg-emerald-50' : 'border-dashed border-[#F5A623] bg-amber-50/60 hover:bg-amber-50'
      }`}
    >
      <input type="checkbox" checked={ticked} onChange={toggle} className="h-5 w-5 shrink-0 accent-emerald-700" />
      {offered.images[0] && (
        <img src={offered.images[0]} alt="" className="h-14 w-14 shrink-0 rounded-xl border border-slate-200 bg-white object-contain" />
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-sm font-extrabold text-slate-900">
          {ticked ? 'Added to your order' : `Add this for ${rupees(priceOf(offered))}`}
        </span>
        <span className="mt-0.5 line-clamp-2 block text-xs font-semibold text-slate-700">{offered.name}</span>
        <span className="mt-0.5 block text-xs text-slate-500">18% GST is added to the total</span>
      </span>
    </label>
  );
};

export default CheckoutAddOn;
