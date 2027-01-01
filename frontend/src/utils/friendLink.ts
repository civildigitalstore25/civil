/** The friend link a visitor arrived with, kept in this browser until they order, remove it or 30 days pass. */
const KEY = 'civil_friend_link';
const KEEP_MS = 30 * 24 * 60 * 60 * 1000;
export const FRIEND_LINK_EVENT = 'civil-friend-link';

export const saveFriendCode = (code: string): void => {
  try {
    localStorage.setItem(KEY, JSON.stringify({ code, at: Date.now() }));
  } catch {
    // Storage is blocked: the friend can still type the code at checkout.
  }
  window.dispatchEvent(new Event(FRIEND_LINK_EVENT));
};

export const readFriendCode = (): string | null => {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) || 'null') as { code?: string; at?: number } | null;
    return saved?.code && Date.now() - (saved.at ?? 0) < KEEP_MS ? saved.code : null;
  } catch {
    return null;
  }
};

export const forgetFriendCode = (): void => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nothing was saved.
  }
};
