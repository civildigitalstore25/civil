/**
 * Secret guest-order access tokens, kept in this browser after a guest checkout.
 * A token unlocks the order page and downloads without an account (the same token is in the order email link).
 */
const KEY = 'civil_guest_order_tokens';

const read = (): Record<string, string> => {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || '{}');
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
};

export const guestOrderTokens = {
  get(orderId?: string): string | undefined {
    return orderId ? read()[orderId] : undefined;
  },
  save(orderId: string, token: string): void {
    if (!orderId || !token) return;
    try {
      localStorage.setItem(KEY, JSON.stringify({ ...read(), [orderId]: token }));
    } catch {
      // Storage unavailable: the emailed link still works.
    }
  },
};

export default guestOrderTokens;
