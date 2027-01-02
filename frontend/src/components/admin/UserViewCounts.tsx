import React from 'react';
import { Eye, Users, type LucideIcon } from 'lucide-react';
import { useSeen } from '../../hooks/useSeen';
import { AnimatedNumber } from './AnimatedNumber';

interface UserViewCountsProps {
  /** One entry per period, all time first. Views are null until they have loaded. */
  counts: { label: string; users: number; views: number | null }[];
  note: string;
}

const formatCount = (value: number) => value.toLocaleString('en-IN');

interface CountGraphProps {
  title: string;
  subtitle: string;
  icon: LucideIcon;
  iconClass: string;
  barClass: string;
  /** All time first, then one column per period. */
  values: { label: string; value: number | null }[];
}

const CountGraph: React.FC<CountGraphProps> = ({ title, subtitle, icon: Icon, iconClass, barClass, values }) => {
  const { ref, seen } = useSeen<HTMLDivElement>();
  const [allTime, ...periods] = values;
  const top = Math.max(1, ...periods.map(({ value }) => value ?? 0));

  return (
    <div ref={ref} className={`min-w-0 ${seen ? '' : 'chart-waiting'}`}>
      <div className="flex items-center gap-3">
        <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${iconClass}`}>
          <Icon className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <h4 className="text-sm font-extrabold text-slate-900">{title}</h4>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        <p className="shrink-0 text-right">
          <span className="block text-2xl font-black leading-tight text-slate-900">
            {allTime.value === null ? '–' : <AnimatedNumber value={allTime.value} format={formatCount} />}
          </span>
          <span className="text-xs text-slate-500">{allTime.label}</span>
        </p>
      </div>
      <dl className="mt-4 grid grid-cols-4">
        {periods.map(({ label, value }, i) => (
          <div key={label} className="flex min-w-0 flex-col-reverse text-center">
            <dt className="border-t border-slate-300 pt-2 text-xs font-semibold text-slate-500">{label}</dt>
            <dd className="flex h-40 flex-col items-center justify-end">
              <span className="mb-1.5 text-base font-black text-slate-900">
                {value === null ? '–' : <AnimatedNumber value={value} format={formatCount} />}
              </span>
              {/* The number above keeps its own room, so the tallest column fills what is left. */}
              {value !== null && value > 0 && (
                <span
                  className={`chart-column chart-column-live w-8 rounded-t ${barClass}`}
                  style={{ height: `${Math.max(2, (value / top) * 80)}%`, animationDelay: `${i * 90}ms` }}
                />
              )}
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
};

/** New accounts and product views as two graphs: today, this week, this month and this year, with all time on top. */
export const UserViewCounts: React.FC<UserViewCountsProps> = ({ counts, note }) => (
  <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs">
    <h3 className="text-base font-extrabold text-slate-900">Users and views</h3>
    <p className="text-xs text-slate-500">Updates every minute. {note}</p>
    <div className="mt-5 grid grid-cols-1 gap-8 lg:grid-cols-2 lg:gap-12">
      <CountGraph
        title="Users"
        subtitle="New accounts"
        icon={Users}
        iconClass="bg-violet-50 text-violet-600"
        barClass="bg-violet-600"
        values={counts.map(({ label, users }) => ({ label, value: users }))}
      />
      <CountGraph
        title="Views"
        subtitle="Product pages opened"
        icon={Eye}
        iconClass="bg-blue-50 text-blue-600"
        barClass="bg-blue-600"
        values={counts.map(({ label, views }) => ({ label, value: views }))}
      />
    </div>
  </section>
);

export default UserViewCounts;
