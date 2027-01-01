/** Languages in the switch at the top of the store. Keep in step with backend/src/services/contentTranslator.ts. */
export const LANGUAGES = [
  { code: 'en', label: 'English' },
  { code: 'ta', label: 'தமிழ்' },
  { code: 'hi', label: 'हिन्दी' },
] as const;

export type Language = (typeof LANGUAGES)[number]['code'];

/** English text to its translation. `{0}` stands for any text and `{n0}` for a number. */
export type Dictionary = Record<string, string>;

export const loadDictionary = async (language: Exclude<Language, 'en'>): Promise<Dictionary> => {
  const file = language === 'ta' ? await import('./locales/ta.json') : await import('./locales/hi.json');
  return file.default;
};
