/** Digits-only phone for wa.me; 10-digit numbers without a "+" country code get the India one. */
export const normalizePhoneForWhatsApp = (phone?: string | null): string => {
  const digits = (phone ?? '').replace(/\D/g, '');
  if (!digits) return '';
  return digits.length === 10 && !phone?.trim().startsWith('+') ? `91${digits}` : digits;
};

/** wa.me link with a prefilled message, or '' when the phone number is unusable. */
export const buildWhatsAppUrl = (phone?: string | null, message = ''): string => {
  const normalized = normalizePhoneForWhatsApp(phone);
  if (!normalized) return '';
  return `https://wa.me/${normalized}${message ? `?text=${encodeURIComponent(message)}` : ''}`;
};
