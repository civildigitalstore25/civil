import { apiRequest } from './apiClient';

/** A coupon the checkout accepts right now. */
export interface CommunityOffer {
  code: string;
  /** "10%" or "₹50". */
  discount: string;
  selectedProductsOnly: boolean;
}

export interface CommunityPopupForm {
  inviteUrl: string;
  couponCode: string;
  isActive: boolean;
}

export type CommunityPopupSettings = CommunityPopupForm & { offer: CommunityOffer | null };

type PopupResponse = Partial<CommunityPopupSettings> & { success?: boolean; message?: string };

const readSettings = (
  { response, data }: { response: Response; data: PopupResponse },
  fallback: string,
): CommunityPopupSettings => {
  if (!response.ok || !data.success) throw new Error(data.message || fallback);
  return {
    inviteUrl: data.inviteUrl || '',
    couponCode: data.couponCode || '',
    isActive: Boolean(data.isActive),
    offer: data.offer || null,
  };
};

export const communityPopupApi = {
  /** What visitors see, or null while the popup is off. */
  async getPopup(): Promise<{ inviteUrl: string; offer: CommunityOffer | null } | null> {
    try {
      const { response, data } = await apiRequest<PopupResponse>('/community-popup');
      return response.ok && data.inviteUrl ? { inviteUrl: data.inviteUrl, offer: data.offer || null } : null;
    } catch {
      return null;
    }
  },

  async getSettings(): Promise<CommunityPopupSettings> {
    return readSettings(await apiRequest<PopupResponse>('/community-popup/manage'), 'Could not load the popup settings.');
  },

  async save(form: CommunityPopupForm): Promise<CommunityPopupSettings> {
    return readSettings(
      await apiRequest<PopupResponse>('/community-popup', { method: 'PUT', body: JSON.stringify(form) }),
      'Could not save the popup settings.',
    );
  },
};
