import React from 'react';

interface GuestCheckoutPromptProps {
  onContinue: () => void;
  /** Highlighted box when the visitor is in the middle of buying; a plain button otherwise. */
  highlight?: boolean;
}

const Arrow = () => (
  <svg className="h-3.5 w-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M13 7l5 5-5 5M6 12h12" />
  </svg>
);

export const GuestCheckoutPrompt: React.FC<GuestCheckoutPromptProps> = ({ onContinue, highlight = false }) => {
  if (!highlight) {
    return (
      <button
        type="button"
        onClick={onContinue}
        className="w-full inline-flex items-center justify-center gap-2 rounded-full border border-slate-300 bg-white py-2.5 text-sm font-semibold text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50 cursor-pointer"
      >
        Continue as Guest <Arrow />
      </button>
    );
  }
  return (
    <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
      <p className="text-sm font-extrabold text-slate-900">Buying now? No account needed</p>
      <p className="mt-0.5 text-xs text-slate-600">Check out as a guest - your download link is emailed to you.</p>
      <button
        type="button"
        onClick={onContinue}
        className="mt-3 w-full inline-flex items-center justify-center gap-1.5 rounded-full bg-slate-900 py-2.5 text-sm font-bold text-white transition-colors hover:bg-slate-700 cursor-pointer"
      >
        Continue as Guest <Arrow />
      </button>
    </div>
  );
};

export default GuestCheckoutPrompt;
