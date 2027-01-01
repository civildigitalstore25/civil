import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import type { Product } from '../types/product';
import { buildAccessPlans, cheapestPlan } from '../utils/productDisplay';

/** Price of the lowest priced plan, the one a quick buy adds. */
export const lowestPriceOf = (product: Product) => cheapestPlan(buildAccessPlans(product))?.priceINR ?? 0;

/** Add a product to the cart on its lowest priced plan, the same line a product card adds. */
export const useQuickBuy = () => {
  const { cartItems, addToCart } = useCart();
  const navigate = useNavigate();

  const cartIdOf = (product: Product) => {
    const plan = cheapestPlan(buildAccessPlans(product));
    return plan ? `${product.id}::${plan.id}` : '';
  };

  const inCart = (product: Product) => cartItems.some((item) => item.id === cartIdOf(product));

  /** Adds each product once; ones already in the cart, out of stock or without a price are left alone. */
  const addOnce = (products: Product[]) => {
    products.forEach((product) => {
      const plans = buildAccessPlans(product);
      const plan = cheapestPlan(plans);
      if (!plan || product.isOutOfStock || inCart(product)) return;
      addToCart(
        {
          ...product,
          id: cartIdOf(product),
          name: plans.length > 1 ? `${product.name} (${plan.label})` : product.name,
          license: plan.label,
          price: plan.priceINR,
          oldPrice: plan.compareINR && plan.compareINR > plan.priceINR ? plan.compareINR : 0,
        } as Product & { license?: string },
        1,
      );
    });
  };

  const goToCheckout = useCallback(() => navigate('/checkout'), [navigate]);

  return { addOnce, inCart, priceOf: lowestPriceOf, goToCheckout };
};
