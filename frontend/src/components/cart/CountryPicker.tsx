import React, { useEffect, useRef, useState } from 'react';
import { ChevronDown, Search } from 'lucide-react';
import type { CountryCode } from 'libphonenumber-js/min';
import { COUNTRY_OPTIONS } from '../../utils/whatsappNumber';

interface CountryPickerProps {
  id: string;
  labelId: string;
  value: CountryCode | '';
  onChange: (country: CountryCode) => void;
  invalid?: boolean;
  describedBy?: string;
  className: string;
}

/** Image files, because Windows shows flag emoji as two letters. */
const Flag: React.FC<{ code: string }> = ({ code }) => (
  <img
    src={`/flags/${code}.svg`}
    alt=""
    loading="lazy"
    width={24}
    height={16}
    className="h-4 w-6 shrink-0 rounded-[2px] object-cover ring-1 ring-slate-200"
  />
);

/** Country list with flags, dialling codes and search. */
export const CountryPicker: React.FC<CountryPickerProps> = ({
  id,
  labelId,
  value,
  onChange,
  invalid,
  describedBy,
  className,
}) => {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const rootRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLUListElement>(null);

  const selected = COUNTRY_OPTIONS.find((c) => c.code === value);
  const q = query.trim().toLowerCase().replace(/^\+/, '');
  const matches = q
    ? COUNTRY_OPTIONS.filter(
        (c) => c.name.toLowerCase().includes(q) || c.dialCode.startsWith(q) || c.code.toLowerCase() === q,
      )
    : COUNTRY_OPTIONS;

  useEffect(() => {
    if (!open) return;
    const closeOutside = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', closeOutside);
    return () => document.removeEventListener('pointerdown', closeOutside);
  }, [open]);

  useEffect(() => {
    if (open) listRef.current?.children[active]?.scrollIntoView({ block: 'nearest' });
  }, [open, active]);

  const openList = () => {
    setQuery('');
    setActive(Math.max(0, COUNTRY_OPTIONS.findIndex((c) => c.code === value)));
    setOpen(true);
  };

  const close = () => {
    setOpen(false);
    buttonRef.current?.focus();
  };

  const choose = (code: CountryCode) => {
    onChange(code);
    close();
  };

  const handleSearchKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => Math.min(Math.max(i + (e.key === 'ArrowDown' ? 1 : -1), 0), Math.max(matches.length - 1, 0)));
    } else if (e.key === 'Enter') {
      // Never submit the checkout form from the search box.
      e.preventDefault();
      if (matches[active]) choose(matches[active].code);
    } else if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Tab') {
      setOpen(false);
    }
  };

  return (
    <div ref={rootRef} className="relative">
      <button
        ref={buttonRef}
        id={id}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-labelledby={`${labelId} ${id}`}
        aria-describedby={invalid ? describedBy : undefined}
        onClick={() => (open ? close() : openList())}
        className={`${className} flex items-center gap-2 text-left cursor-pointer`}
      >
        {selected && <Flag code={selected.code} />}
        <span className={`flex-grow truncate ${selected ? '' : 'text-slate-500'}`}>
          {selected ? `${selected.name} (+${selected.dialCode})` : 'Select country'}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
      </button>

      {open && (
        <div className="absolute inset-x-0 top-full z-20 mt-1 rounded-xl border border-slate-200 bg-white shadow-lg overflow-hidden font-normal">
          <div className="flex items-center gap-2 border-b border-slate-100 px-3.5">
            <Search className="h-3.5 w-3.5 shrink-0 text-slate-400" aria-hidden="true" />
            <input
              autoFocus
              type="text"
              role="combobox"
              aria-label="Search country or code"
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-activedescendant={matches[active] ? `${id}-${matches[active].code}` : undefined}
              autoComplete="off"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setActive(0);
              }}
              onKeyDown={handleSearchKey}
              placeholder="Search country or code"
              className="w-full min-w-0 py-2.5 bg-transparent focus:outline-none"
            />
          </div>
          <ul ref={listRef} id={`${id}-list`} role="listbox" aria-labelledby={labelId} className="max-h-60 overflow-y-auto py-1">
            {matches.map((c, i) => (
              <li
                key={c.code}
                id={`${id}-${c.code}`}
                role="option"
                aria-selected={c.code === value}
                onClick={() => choose(c.code)}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 cursor-pointer hover:bg-amber-50 ${
                  i === active ? 'bg-amber-50' : ''
                } ${c.code === value ? 'font-bold' : ''}`}
              >
                <Flag code={c.code} />
                <span className="flex-grow min-w-0 truncate">{c.name}</span>
                <span className="shrink-0 text-slate-500">+{c.dialCode}</span>
              </li>
            ))}
          </ul>
          {matches.length === 0 && <p className="px-3.5 pb-3 text-slate-500">No country found.</p>}
        </div>
      )}
    </div>
  );
};

export default CountryPicker;
