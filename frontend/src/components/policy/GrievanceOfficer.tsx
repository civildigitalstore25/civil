import React from 'react';
import { STORE_CONTACT } from '../../constants/storeContact';

/** Who to complain to, and how fast the store must answer (48 hours / one month by law). */
export const GrievanceOfficer: React.FC = () => (
  <div className="space-y-2">
    <p>
      <span className="font-bold text-slate-900">Grievance officer: </span>
      {STORE_CONTACT.grievanceOfficer || (
        <mark className="bg-amber-200 px-1.5 py-0.5 rounded font-semibold">name to be added</mark>
      )}
    </p>
    <p>
      Email{' '}
      <a href={`mailto:${STORE_CONTACT.email}`} className="font-semibold text-[#B45309] underline break-all">
        {STORE_CONTACT.email}
      </a>{' '}
      or call{' '}
      <a href={STORE_CONTACT.phoneHref} className="font-semibold text-[#B45309] underline whitespace-nowrap">
        {STORE_CONTACT.phone}
      </a>
      . We confirm your complaint within 48 hours and settle it within one month.
    </p>
  </div>
);

export default GrievanceOfficer;
