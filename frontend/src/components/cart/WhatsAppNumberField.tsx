import React from 'react';
import {
  COUNTRY_OPTIONS,
  splitWhatsAppNumber,
  toCountryCode,
  type WhatsAppNumberValue,
} from '../../utils/whatsappNumber';

interface WhatsAppNumberFieldProps {
  value: WhatsAppNumberValue;
  onChange: (value: WhatsAppNumberValue) => void;
  error?: string | null;
}

const fieldClass = (invalid: boolean) =>
  `w-full min-w-0 px-3.5 py-2.5 bg-slate-50 border rounded-xl font-normal focus:outline-none focus:ring-2 focus:ring-[#F5A623]/20 ${
    invalid ? 'border-rose-400' : 'border-slate-200'
  }`;

/** Required country picker + WhatsApp number. */
export const WhatsAppNumberField: React.FC<WhatsAppNumberFieldProps> = ({ value, onChange, error }) => (
  <div>
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <div>
        <label htmlFor="whatsapp-country" className="block mb-1.5">Country *</label>
        <select
          id="whatsapp-country"
          required
          autoComplete="country"
          value={value.country}
          onChange={(e) => onChange({ ...value, country: toCountryCode(e.target.value) })}
          className={`${fieldClass(Boolean(error) && !value.country)} cursor-pointer`}
        >
          <option value="">Select country</option>
          {COUNTRY_OPTIONS.map(({ code, name, dialCode }) => (
            <option key={code} value={code}>{`${name} (+${dialCode})`}</option>
          ))}
        </select>
      </div>
      <div>
        <label htmlFor="whatsapp-number" className="block mb-1.5">WhatsApp Number *</label>
        <input
          id="whatsapp-number"
          type="tel"
          required
          autoComplete="tel"
          value={value.number}
          onChange={(e) => onChange({ ...value, number: e.target.value })}
          // A pasted or autofilled "+91..." number also sets the country.
          onBlur={() => onChange(splitWhatsAppNumber(value.number, value.country))}
          placeholder="98765 43210"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'whatsapp-number-error' : undefined}
          className={fieldClass(Boolean(error) && Boolean(value.country))}
        />
      </div>
    </div>
    {error && (
      <p id="whatsapp-number-error" role="alert" className="mt-1.5 text-[11px] font-semibold text-rose-600">{error}</p>
    )}
  </div>
);

export default WhatsAppNumberField;
