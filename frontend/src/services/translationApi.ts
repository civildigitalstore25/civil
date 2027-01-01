import type { Dictionary } from '../i18n/languages';
import { apiRequest } from './apiClient';

export type ContentKind = 'product' | 'post' | 'store';

interface TranslationResponse {
  success: boolean;
  texts?: Dictionary;
  /** More is being translated: ask again shortly. */
  pending?: boolean;
}

export const translationApi = {
  get: async (language: string, kind: ContentKind, slug = ''): Promise<{ texts: Dictionary; pending: boolean }> => {
    const path = `/translations/${language}/${kind}${slug ? `/${encodeURIComponent(slug)}` : ''}`;
    const { response, data } = await apiRequest<TranslationResponse>(path);
    return response.ok && data.texts ? { texts: data.texts, pending: Boolean(data.pending) } : { texts: {}, pending: false };
  },
};
