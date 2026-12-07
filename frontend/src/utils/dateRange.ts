/**
 * Shared period filter for admin pages: All time, Today, This week, This month, This year,
 * or a custom From / To date range. Presets run from the start of the period (local time) up to now.
 * Weeks start on Monday.
 */
export type DateRangePreset = 'all' | 'today' | 'week' | 'month' | 'year';

/** Custom range as yyyy-mm-dd strings (the value of <input type="date">). Either end may be empty. */
export interface CustomDateRange {
  from: string;
  to: string;
}

export type DateRangeValue = DateRangePreset | CustomDateRange;

export const DATE_RANGE_OPTIONS: { value: DateRangePreset; label: string }[] = [
  { value: 'all', label: 'All time' },
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'year', label: 'This year' },
];

export const isCustomRange = (value: DateRangeValue): value is CustomDateRange => typeof value === 'object';

/** yyyy-mm-dd for a local date (what <input type="date"> expects). */
export const toDateInputValue = (date: Date): string => {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
};

/** Parses yyyy-mm-dd as a local date (not UTC). */
const parseDateInput = (value: string): Date | null => {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
};

/** Start of a preset period, or null for "All time". */
export const getDateRangeStart = (range: DateRangePreset, now: Date = new Date()): Date | null => {
  const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  switch (range) {
    case 'today':
      return start;
    case 'week': {
      const daysSinceMonday = (start.getDay() + 6) % 7;
      start.setDate(start.getDate() - daysSinceMonday);
      return start;
    }
    case 'month':
      return new Date(now.getFullYear(), now.getMonth(), 1);
    case 'year':
      return new Date(now.getFullYear(), 0, 1);
    default:
      return null;
  }
};

/**
 * Inclusive bounds of the selected period. `to` is the last millisecond of the "To" day.
 * A null bound means "open" on that side.
 */
export const getDateRangeBounds = (value: DateRangeValue): { from: Date | null; to: Date | null } => {
  if (!isCustomRange(value)) return { from: getDateRangeStart(value), to: null };
  const from = parseDateInput(value.from);
  const toDay = parseDateInput(value.to);
  const to = toDay ? new Date(toDay.getFullYear(), toDay.getMonth(), toDay.getDate(), 23, 59, 59, 999) : null;
  return { from, to };
};

/** True when the selection actually narrows the list. */
export const isDateRangeActive = (value: DateRangeValue): boolean =>
  isCustomRange(value) ? Boolean(value.from || value.to) : value !== 'all';

/** True when the date falls in the selected period. Records without a date only show under "All time". */
export const isWithinDateRange = (
  value: string | number | Date | null | undefined,
  range: DateRangeValue,
): boolean => {
  if (!isDateRangeActive(range)) return true;
  if (value === null || value === undefined || value === '') return false;
  const time = new Date(value).getTime();
  if (!Number.isFinite(time)) return false;
  const { from, to } = getDateRangeBounds(range);
  if (from && time < from.getTime()) return false;
  if (to && time > to.getTime()) return false;
  return true;
};

const formatDay = (value: string): string => {
  const date = parseDateInput(value);
  return date ? date.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : '';
};

export const dateRangeLabel = (range: DateRangeValue): string => {
  if (!isCustomRange(range)) {
    return DATE_RANGE_OPTIONS.find((option) => option.value === range)?.label ?? 'All time';
  }
  const from = formatDay(range.from);
  const to = formatDay(range.to);
  if (from && to) return from === to ? from : `${from} – ${to}`;
  if (from) return `From ${from}`;
  if (to) return `Until ${to}`;
  return 'All time';
};
