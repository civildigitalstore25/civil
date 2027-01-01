import React from 'react';
import CountryPicker from './CountryPicker';
import { splitWhatsAppNumber, type WhatsAppNumberValue } from '../../utils/whatsappNumber';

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
        <span id="whatsapp-country-label" className="block mb-1.5">Country *</span>
        <CountryPicker
          id="whatsapp-country"
          labelId="whatsapp-country-label"
          value={value.country}
          onChange={(country) => onChange({ ...value, country })}
          invalid={Boolean(error) && !value.country}
          describedBy="whatsapp-number-error"
          className={fieldClass(Boolean(error) && !value.country)}
        />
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
          aria-invalid={Boolean(error) && Boolean(value.country)}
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
