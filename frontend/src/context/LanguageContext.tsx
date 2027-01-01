import React, { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { LANGUAGES, loadDictionary, type Dictionary, type Language } from '../i18n/languages';
import { translatePage, type PageTranslator } from '../i18n/pageTranslator';
import { translationApi, type ContentKind } from '../services/translationApi';

const STORAGE_KEY = 'civil_language';
/** Seconds between checks while new text is being translated. */
const RETRY_AFTER = [4, 8, 15, 30, 60];

interface LanguageContextValue {
  language: Language;
  setLanguage: (language: Language) => void;
  /** Gives the page translations of text that comes from the store's database. */
  addTexts: (texts: Dictionary) => void;
}

const LanguageContext = createContext<LanguageContextValue | null>(null);

const savedLanguage = (): Language => {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return LANGUAGES.find((item) => item.code === saved)?.code ?? 'en';
  } catch {
    return 'en';
  }
};

export const LanguageProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [language, setLanguageState] = useState<Language>(savedLanguage);
  const [loaded, setLoaded] = useState<{ language: Language; dictionary: Dictionary } | null>(null);
  const [translator, setTranslator] = useState<PageTranslator | null>(null);
  // The admin panel stays in English.
  const isAdminPage = useLocation().pathname.startsWith('/admin');
  const shown = isAdminPage ? 'en' : language;

  useEffect(() => {
    if (shown === 'en' || loaded?.language === shown) return undefined;
    let cancelled = false;
    loadDictionary(shown)
      .then((dictionary) => {
        if (!cancelled) setLoaded({ language: shown, dictionary });
      })
      .catch((error) => console.error('Could not load the language:', error));
    return () => {
      cancelled = true;
    };
  }, [shown, loaded]);

  useLayoutEffect(() => {
    // The whole body, because the phone buy bar and the pop-ups are drawn outside #root.
    const root = document.body;
    if (shown === 'en' || loaded?.language !== shown) return undefined;
    const started = translatePage(root, loaded.dictionary);
    document.documentElement.lang = shown;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setTranslator(started);
    return () => {
      started.stop();
      document.documentElement.lang = 'en';
      setTranslator(null);
    };
  }, [shown, loaded]);

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage: (next) => {
        try {
          localStorage.setItem(STORAGE_KEY, next);
        } catch {
          // Private browsing: the choice lasts until the page is closed.
        }
        setLanguageState(next);
      },
      addTexts: (texts) => translator?.add(texts),
    }),
    [language, translator],
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
};

export const useLanguage = (): LanguageContextValue => {
  const context = useContext(LanguageContext);
  if (!context) throw new Error('useLanguage must be used within a LanguageProvider');
  return context;
};

/** Shows a product's or post's own text in the chosen language. Text not translated yet stays in English. */
export const useContentTranslation = (kind: ContentKind, slug?: string): void => {
  const { language, addTexts } = useLanguage();
  useEffect(() => {
    if (language === 'en' || (kind !== 'store' && !slug)) return undefined;
    let cancelled = false;
    let timer = 0;
    const load = async (attempt: number) => {
      const { texts, pending } = await translationApi.get(language, kind, slug);
      if (cancelled) return;
      if (Object.keys(texts).length) addTexts(texts);
      if (pending && attempt < RETRY_AFTER.length) {
        timer = window.setTimeout(() => void load(attempt + 1).catch(() => undefined), RETRY_AFTER[attempt] * 1000);
      }
    };
    load(0).catch(() => undefined);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [language, kind, slug, addTexts]);
};
