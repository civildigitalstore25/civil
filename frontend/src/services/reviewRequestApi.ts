import type { ReviewInput } from '../types/review';
import { apiRequest } from './apiClient';

export interface ProductToReview {
  id: string;
  name: string;
  image: string;
  reviewed: boolean;
}

export interface OrderToReview {
  /** Opened from a test email: nothing is saved. */
  preview: boolean;
  /** The name shown on this buyer's reviews. */
  displayName: string;
  products: ProductToReview[];
}

export interface ReviewRequestForm {
  isActive: boolean;
  delayDays: number;
}

export type ReviewRequestSettings = ReviewRequestForm & {
  waiting: number;
  sent: number;
  email: { subject: string; html: string };
};

/** A refused request. `field` names the form field it is about, if any. */
export class ReviewRequestError extends Error {
  field?: string;

  constructor(message: string, field?: string) {
    super(message);
    this.field = field;
  }
}

const call = async <T>(path: string, options?: RequestInit): Promise<T> => {
  const result = await apiRequest<T & { success?: boolean; message?: string; field?: string }>(
    `/review-requests${path}`,
    options,
  ).catch(() => null);
  if (!result) throw new ReviewRequestError('Could not reach the store. Check your connection and try again.');
  const { response, data } = result;
  if (!response.ok || !data.success) {
    throw new ReviewRequestError(data.message || 'Something went wrong. Please try again.', data.field);
  }
  return data;
};

const post = (body: unknown): RequestInit => ({ method: 'POST', body: JSON.stringify(body) });

export const reviewRequestApi = {
  getOrder: (token: string) => call<OrderToReview>(`/order?token=${encodeURIComponent(token)}`),
  submit: (token: string, productId: string, input: ReviewInput) =>
    call<object>('/order', post({ ...input, token, productId })),
  stop: (token: string) => call<object>('/stop', post({ token })),

  getSettings: () => call<ReviewRequestSettings>('/manage'),
  save: (form: ReviewRequestForm) =>
    call<ReviewRequestSettings>('', { method: 'PUT', body: JSON.stringify(form) }),
  sendTest: () => call<{ message: string }>('/test', post({})),
};
