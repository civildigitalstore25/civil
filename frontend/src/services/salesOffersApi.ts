import { apiRequest } from './apiClient';

export interface ReferralOffer {
  friendPercent: number;
  rewardPercent: number;
}

export interface StoreOffers {
  /** Null while the checkout add-on is off. An empty productId lets the store pick an Excel sheet. */
  addOn: { productId: string } | null;
  referral: ReferralOffer | null;
}

export interface MyReferral extends ReferralOffer {
  active: boolean;
  url: string;
  /** Friends who have paid for an order. */
  friends: number;
  rewards: { code: string; percent: number; validTo: string; state: 'ready' | 'used' | 'expired' }[];
}

export interface OfferSettings {
  addOnActive: boolean;
  addOnProductId: string;
  nextOrderActive: boolean;
  nextOrderPercent: number;
  nextOrderDays: number;
  referralActive: boolean;
  friendPercent: number;
  rewardPercent: number;
}

export interface OfferResults {
  nextGiven: number;
  nextUsed: number;
  links: number;
  friendOrders: number;
  rewardsGiven: number;
  rewardsUsed: number;
}

type Reply<T> = Partial<T> & { success?: boolean; message?: string };
type Manage = { settings: OfferSettings; results: OfferResults };

const request = async <T>(path: string, fallback: string, options?: RequestInit): Promise<T> => {
  const { response, data } = await apiRequest<Reply<T>>(`/sales-offers${path}`, options);
  if (!response.ok || !data.success) throw new Error(data.message || fallback);
  return data as T;
};

const NO_OFFERS: StoreOffers = { addOn: null, referral: null };

export const salesOffersApi = {
  /** What is on now. Nothing when it cannot be loaded, so checkout never waits for it. */
  get: (): Promise<StoreOffers> => request<StoreOffers>('', '').catch(() => NO_OFFERS),

  /** The discount behind a friend's link, or null when the link is not valid. */
  checkFriend: (code: string): Promise<number | null> =>
    request<{ percent: number | null }>(`/friend/${encodeURIComponent(code)}`, '')
      .then((reply) => reply.percent)
      .catch(() => null),

  mine: () => request<MyReferral>('/mine', 'Could not load your link. Please try again.'),
  getSettings: () => request<Manage>('/manage', 'Could not load the sales offers.'),
  save: (settings: OfferSettings) =>
    request<Manage>('', 'Could not save the sales offers.', { method: 'PUT', body: JSON.stringify(settings) }),
};
