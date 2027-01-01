import React from 'react';
import { Eye, Users } from 'lucide-react';

interface UserViewCountsProps {
  /** One entry per period. Views are null until they have loaded. */
  counts: { label: string; users: number; views: number | null }[];
  note: string;
}

const show = (value: number | null) => (value === null ? '–' : value.toLocaleString('en-IN'));

/** New accounts and product views side by side for today, this week, this month, this year and all time. */
export const UserViewCounts: React.FC<UserViewCountsProps> = ({ counts, note }) => (
  <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
    <h3 className="text-base font-extrabold text-slate-900">Users and views</h3>
    <p className="text-xs text-slate-500">New accounts and product pages opened. {note}</p>
    <dl className="mt-4 grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-5 sm:divide-x sm:divide-y-0">
      {counts.map(({ label, users, views }) => (
        <div
          key={label}
          className="grid grid-cols-[1fr_auto_auto] items-center gap-x-5 py-3 sm:block sm:px-4 sm:py-0 sm:first:pl-0 sm:last:pr-0"
        >
          <dt className="text-xs font-bold text-slate-500">{label}</dt>
          <dd className="flex min-w-18 items-center justify-end gap-1.5 sm:mt-2 sm:justify-start">
            <Users className="h-4 w-4 shrink-0 text-violet-600" aria-hidden="true" />
            <span className="text-lg font-black tabular-nums text-slate-900">{show(users)}</span>
            <span className="sr-only sm:not-sr-only sm:text-xs sm:text-slate-500">users</span>
          </dd>
          <dd className="flex min-w-18 items-center justify-end gap-1.5 sm:mt-1 sm:justify-start">
            <Eye className="h-4 w-4 shrink-0 text-blue-600" aria-hidden="true" />
            <span className="text-lg font-black tabular-nums text-slate-900">{show(views)}</span>
            <span className="sr-only sm:not-sr-only sm:text-xs sm:text-slate-500">views</span>
          </dd>
        </div>
      ))}
    </dl>
  </section>
);

export default UserViewCounts;
