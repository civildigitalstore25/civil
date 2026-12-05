import React from 'react';

const BENEFITS = ['Instant download after payment', 'Lifetime access - no expiry', '24/7 WhatsApp support'];

/** Small trust list for the first column of the login / register card (desktop only). */
export const AuthBenefits: React.FC = () => (
  <ul className="hidden lg:block space-y-2.5 border-t border-slate-200/70 pt-5 text-xs font-medium text-slate-600">
    {BENEFITS.map((b) => (
      <li key={b} className="flex items-center gap-2.5">
        <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-amber-100 text-[#D97706]">
          <svg className="h-3 w-3" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="3" d="M5 13l4 4L19 7" />
          </svg>
        </span>
        {b}
      </li>
    ))}
  </ul>
);

export default AuthBenefits;
