import React, { useEffect, useState } from 'react';
import { communityPopupApi, type CommunityPopupDay, type CommunityPopupStats as Stats } from '../../services/communityPopupApi';

const PERIODS = [
  { label: 'Today', days: 1 },
  { label: '7 days', days: 7 },
  { label: '30 days', days: 30 },
  { label: 'All time', days: Infinity },
];
const REFRESH_MS = 60_000;
const DAY_MS = 24 * 60 * 60 * 1000;
const ROWS = 30;

const formatCount = (value: number) => value.toLocaleString('en-IN');
const clickRate = ({ shown, joinClicks }: Pick<CommunityPopupDay, 'shown' | 'joinClicks'>) =>
  shown > 0 ? `${((joinClicks / shown) * 100).toFixed(1)}%` : '–';
const formatDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' });

/** How often the WhatsApp popup was shown and tapped. Days follow India time. */
export const CommunityPopupStats: React.FC = () => {
  const [stats, setStats] = useState<Stats | null>(null);
  const [failed, setFailed] = useState(false);
  const [period, setPeriod] = useState(PERIODS[1]);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      communityPopupApi
        .getStats()
        .then((result) => {
          if (cancelled) return;
          setStats(result);
          setFailed(false);
        })
        .catch(() => {
          if (!cancelled) setFailed(true);
        });
    void load();
    const timer = setInterval(() => void load(), REFRESH_MS);
    return () => {
      cancelled = true;
      clearInterval(timer);
    };
  }, []);

  const days = stats
    ? stats.days.filter(({ day }) => (Date.parse(stats.today) - Date.parse(day)) / DAY_MS < period.days)
    : [];
  const sum = (key: 'shown' | 'joinClicks' | 'alreadyJoined' | 'closed') => days.reduce((total, day) => total + day[key], 0);
  const totals = { shown: sum('shown'), joinClicks: sum('joinClicks') };
  const tiles = [
    { label: 'Times shown', value: formatCount(totals.shown) },
    { label: 'Join now clicks', value: formatCount(totals.joinClicks) },
    { label: 'Click rate', value: clickRate(totals) },
  ];

  return (
    <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900">Popup views and clicks</h2>
          <p className="mt-1 text-sm text-slate-500">Updates every minute. Your own visits as admin are not counted.</p>
        </div>
        <div role="group" aria-label="Period" className="inline-flex gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
          {PERIODS.map((option) => (
            <button
              key={option.label}
              type="button"
              aria-pressed={option === period}
              onClick={() => setPeriod(option)}
              className={`cursor-pointer whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-bold ${
                option === period ? 'bg-[#0D1B2A] text-white' : 'text-slate-600 hover:bg-white'
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>

      {failed && (
        <p role="alert" className="mt-4 text-sm font-semibold text-rose-600">
          Could not load the latest numbers. Trying again in a minute.
        </p>
      )}

      {stats && (
        <>
          <dl className="mt-5 grid grid-cols-3 divide-x divide-slate-200">
            {tiles.map(({ label, value }) => (
              <div key={label} className="flex min-w-0 flex-col-reverse justify-end px-3 first:pl-0 sm:px-5">
                <dt className="text-xs font-semibold text-slate-500">{label}</dt>
                <dd className="text-2xl font-black text-slate-900 sm:text-3xl">{value}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-sm text-slate-600">
            {formatCount(sum('alreadyJoined'))} tapped “I have already joined” and {formatCount(sum('closed'))} closed it without joining.
          </p>

          {days.length === 0 ? (
            <p className="mt-4 text-sm text-slate-500">Nothing counted in this period yet.</p>
          ) : (
            <div className="mt-4 max-h-72 overflow-y-auto border-t border-slate-200">
              <table className="w-full text-right text-sm tabular-nums">
                <thead className="sticky top-0 bg-white text-xs text-slate-500">
                  <tr>
                    <th scope="col" className="py-2 text-left font-semibold">Day</th>
                    <th scope="col" className="py-2 font-semibold">Shown</th>
                    <th scope="col" className="py-2 font-semibold">Clicks</th>
                    <th scope="col" className="py-2 font-semibold">Click rate</th>
                  </tr>
                </thead>
                <tbody className="text-slate-700">
                  {days.slice(0, ROWS).map((day) => (
                    <tr key={day.day} className="border-t border-slate-100">
                      <th scope="row" className="py-2 text-left font-semibold">{formatDay(day.day)}</th>
                      <td>{formatCount(day.shown)}</td>
                      <td>{formatCount(day.joinClicks)}</td>
                      <td>{clickRate(day)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {days.length > ROWS && <p className="mt-2 text-xs text-slate-500">The list shows the latest {ROWS} days.</p>}
        </>
      )}
    </section>
  );
};

export default CommunityPopupStats;
