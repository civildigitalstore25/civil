import { ChevronDown, Globe } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { LANGUAGES, type Language } from '../../i18n/languages';

/** Each language is listed in its own script, so it can be found from any other. */
export const LanguageSwitch = () => {
  const { language, setLanguage } = useLanguage();
  return (
    <label translate="no" className="relative inline-flex shrink-0 items-center text-slate-100">
      <span className="sr-only">Language</span>
      <Globe aria-hidden="true" className="pointer-events-none absolute left-2 h-3.5 w-3.5 text-[#F5A623]" />
      <select
        value={language}
        onChange={(event) => setLanguage(event.target.value as Language)}
        className="h-7 cursor-pointer appearance-none rounded-md border border-slate-600 bg-[#16283F] pl-7 pr-6 text-xs font-semibold text-slate-100 outline-none hover:border-[#F5A623] focus-visible:ring-2 focus-visible:ring-[#F5A623]"
      >
        {LANGUAGES.map((item) => (
          <option key={item.code} value={item.code} lang={item.code}>
            {item.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute right-1.5 h-3.5 w-3.5 text-slate-400" />
    </label>
  );
};

export default LanguageSwitch;
