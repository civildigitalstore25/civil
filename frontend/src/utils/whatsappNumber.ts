import {
  getCountries,
  getCountryCallingCode,
  isSupportedCountry,
  parsePhoneNumberFromString,
  type CountryCode,
} from 'libphonenumber-js/min';

export interface WhatsAppNumberValue {
  /** ISO country code, '' until the customer picks one. */
  country: CountryCode | '';
  /** What the customer typed, without the country code. */
  number: string;
}

const regionNames =
  typeof Intl.DisplayNames === 'function' ? new Intl.DisplayNames(['en'], { type: 'region' }) : null;

/** Every country with its dialling code: India first, then A to Z. */
export const COUNTRY_OPTIONS = getCountries()
  .map((code) => ({ code, name: regionNames?.of(code) || code, dialCode: getCountryCallingCode(code) }))
  .sort((a, b) => (a.code === 'IN' ? -1 : b.code === 'IN' ? 1 : a.name.localeCompare(b.name)));

export const toCountryCode = (value: string): CountryCode | '' => (isSupportedCountry(value) ? value : '');

/** Splits a full "+91..." number into country and number. Anything else is kept as typed, country unchanged. */
export const splitWhatsAppNumber = (raw: string, country: CountryCode | '' = ''): WhatsAppNumberValue => {
  const parsed = raw.trim().startsWith('+') ? parsePhoneNumberFromString(raw) : undefined;
  return parsed?.country && parsed.isValid()
    ? { country: parsed.country, number: parsed.nationalNumber }
    : { country, number: raw };
};

/** The number as +<country code><number>, or a message saying what to fix. */
export const readWhatsAppNumber = ({ country, number }: WhatsAppNumberValue): { full: string } | { error: string } => {
  if (!country) return { error: 'Select the country of your WhatsApp number.' };
  if (!number.trim()) return { error: 'Enter your WhatsApp number.' };
  const parsed = parsePhoneNumberFromString(number, country);
  // Outside India only the length is checked, so a newly issued number range never blocks a sale.
  const ok = parsed && (country === 'IN' ? parsed.isValid() : parsed.isPossible());
  return ok ? { full: parsed.number } : { error: 'This number does not match the selected country. Please check it.' };
};
