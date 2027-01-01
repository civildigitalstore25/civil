import { apiRequest } from './apiClient';

export interface Subscriber {
  id: string;
  email: string;
  /** The product page the address was left on. */
  productName: string;
  productSlug: string;
  createdAt: string;
}

type SubscriberResponse = { success?: boolean; message?: string; subscribers?: Subscriber[] };

const request = async (path: string, fallback: string, options?: RequestInit): Promise<SubscriberResponse> => {
  let result: { response: Response; data: SubscriberResponse };
  try {
    result = await apiRequest<SubscriberResponse>(path, options);
  } catch {
    throw new Error(fallback);
  }
  if (!result.response.ok || !result.data.success) throw new Error(result.data.message || fallback);
  return result.data;
};

export const subscriberApi = {
  async subscribe(email: string, productId: string): Promise<void> {
    await request('/subscribers', 'We could not save your email. Please try again.', {
      method: 'POST',
      body: JSON.stringify({ email, productId }),
    });
  },

  async list(): Promise<Subscriber[]> {
    return (await request('/subscribers', 'Could not load the email list.')).subscribers || [];
  },

  async remove(id: string): Promise<void> {
    await request(`/subscribers/${encodeURIComponent(id)}`, 'Could not remove this email.', { method: 'DELETE' });
  },
};
