import type { Order, OrderStatus } from '../types/order';
import { getDateRangeBounds, isCustomRange, type DateRangeValue } from './dateRange';

/** Numbers behind the admin dashboard graphs. Pure functions, so they follow whatever period is selected. */

export interface TimeBucket {
  start: Date;
  /** Exclusive end. */
  end: Date;
  /** Short axis label, e.g. "12 Dec". */
  label: string;
  /** Full label for the tooltip and table. */
  title: string;
  /** Starts after now (the rest of the current week / month / year). */
  isFuture: boolean;
  /** Still running, so its total is not final. */
  isCurrent: boolean;
}

type BucketUnit = 'hour' | 'day' | 'week' | 'month';

const DAY_MS = 24 * 60 * 60 * 1000;
const MAX_BUCKETS = 400;

const timeOf = (value: string | Date | undefined): number => (value ? new Date(value).getTime() : Number.NaN);

/** An order that brought in money (or a free download that completed). Unfinished checkouts do not count. */
export const isPaidOrder = (order: Order): boolean => order.paymentStatus === 'Paid' && order.status !== 'Cancelled';

export const sumSales = (orders: Order[]): number =>
  orders.reduce((total, order) => (isPaidOrder(order) ? total + order.totalAmount : total), 0);

const addUnit = (date: Date, unit: BucketUnit, by = 1): Date => {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  switch (unit) {
    case 'hour':
      return new Date(y, m, d, date.getHours() + by);
    case 'day':
      return new Date(y, m, d + by);
    case 'week':
      return new Date(y, m, d + 7 * by);
    default:
      return new Date(y, m + by, 1);
  }
};

const startOfUnit = (date: Date, unit: BucketUnit): Date => {
  const y = date.getFullYear();
  const m = date.getMonth();
  const d = date.getDate();
  switch (unit) {
    case 'hour':
      return new Date(y, m, d, date.getHours());
    case 'day':
      return new Date(y, m, d);
    case 'week':
      return new Date(y, m, d - ((date.getDay() + 6) % 7));
    default:
      return new Date(y, m, 1);
  }
};

const dayMonth = (date: Date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
const fullDay = (date: Date) => date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const hourLabel = (date: Date) => date.toLocaleTimeString('en-IN', { hour: 'numeric', hour12: true });

const describe = (start: Date, end: Date, unit: BucketUnit): { label: string; title: string } => {
  switch (unit) {
    case 'hour':
      return { label: hourLabel(start), title: `${hourLabel(start)} to ${hourLabel(end)}` };
    case 'day':
      return { label: dayMonth(start), title: fullDay(start) };
    case 'week':
      return { label: dayMonth(start), title: `${dayMonth(start)} to ${fullDay(new Date(end.getTime() - 1))}` };
    default:
      return {
        label: start.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' }),
        title: start.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }),
      };
  }
};

/** First and last moment the graphs cover. Presets run to the end of the period so the time axis stays put. */
const getSpan = (range: DateRangeValue, dates: number[], now: Date): { from: Date; to: Date } => {
  const known = dates.filter(Number.isFinite);
  const bounds = getDateRangeBounds(range);
  const earliest = known.length ? new Date(known.reduce((a, b) => Math.min(a, b))) : now;
  const from = bounds.from ?? (bounds.to && earliest > bounds.to ? bounds.to : earliest);

  if (isCustomRange(range)) {
    const to = bounds.to ?? now;
    return { from, to: to < from ? from : to };
  }
  const lastMoment = (next: Date) => new Date(next.getTime() - 1);
  switch (range) {
    case 'today':
      return { from, to: lastMoment(addUnit(from, 'day')) };
    case 'week':
      return { from, to: lastMoment(addUnit(from, 'week')) };
    case 'month':
      return { from, to: lastMoment(addUnit(from, 'month')) };
    case 'year':
      return { from, to: lastMoment(new Date(from.getFullYear() + 1, 0, 1)) };
    default:
      return { from, to: now };
  }
};

const pickUnit = (from: Date, to: Date): BucketUnit => {
  const days = (to.getTime() - from.getTime()) / DAY_MS;
  if (days <= 1.05) return 'hour';
  if (days <= 45) return 'day';
  if (days <= 190) return 'week';
  return 'month';
};

/** Splits the selected period into hours, days, weeks or months, whichever suits its length. */
export const buildBuckets = (
  range: DateRangeValue,
  dates: Array<string | undefined>,
  now: Date = new Date(),
): { buckets: TimeBucket[]; unit: BucketUnit } => {
  const { from, to } = getSpan(range, dates.map(timeOf), now);
  const unit = pickUnit(from, to);
  const buckets: TimeBucket[] = [];
  let start = startOfUnit(from, unit);
  while (start <= to && buckets.length < MAX_BUCKETS) {
    const end = addUnit(start, unit);
    buckets.push({ start, end, ...describe(start, end, unit), isFuture: start > now, isCurrent: start <= now && end > now });
    start = end;
  }
  return { buckets, unit };
};

/** Adds up `valueOf` for the items that fall in each bucket. */
export const sumByBucket = <T extends { createdAt?: string }>(
  items: T[],
  buckets: TimeBucket[],
  valueOf: (item: T) => number,
): number[] => {
  const totals = buckets.map(() => 0);
  for (const item of items) {
    const time = timeOf(item.createdAt);
    if (!Number.isFinite(time)) continue;
    const index = buckets.findIndex((bucket) => time >= bucket.start.getTime() && time < bucket.end.getTime());
    if (index >= 0) totals[index] += valueOf(item);
  }
  return totals;
};

export interface TopProduct {
  key: string;
  title: string;
  sales: number;
  units: number;
}

/** Best earning products. Item prices are before GST and coupons. Free products are left out. */
export const getTopProducts = (orders: Order[], limit = 5): TopProduct[] => {
  const byProduct = new Map<string, TopProduct>();
  for (const order of orders) {
    if (!isPaidOrder(order)) continue;
    for (const item of order.items) {
      const key = item.productId || item.title;
      const entry = byProduct.get(key) ?? { key, title: item.title, sales: 0, units: 0 };
      entry.sales += item.price * item.quantity;
      entry.units += item.quantity;
      byProduct.set(key, entry);
    }
  }
  return [...byProduct.values()]
    .filter((product) => product.sales > 0)
    .sort((a, b) => b.sales - a.sales)
    .slice(0, limit);
};

export const ORDER_STATUSES: OrderStatus[] = ['Completed', 'Processing', 'Pending', 'Cancelled'];

export const countByStatus = (orders: Order[]): Record<OrderStatus, number> => {
  const counts: Record<OrderStatus, number> = { Completed: 0, Processing: 0, Pending: 0, Cancelled: 0 };
  for (const order of orders) counts[order.status] = (counts[order.status] ?? 0) + 1;
  return counts;
};

/**
 * Sales change against the same stretch of the previous period (1st to 12th of this month against
 * 1st to 12th of last month). Null when there is nothing fair to compare with.
 */
export const getSalesChange = (
  allOrders: Order[],
  range: DateRangeValue,
  now: Date = new Date(),
): { percent: number; label: string } | null => {
  if (isCustomRange(range) || range === 'all') return null;
  const { from } = getDateRangeBounds(range);
  if (!from) return null;

  let previousFrom: Date;
  let label: string;
  switch (range) {
    case 'today':
      previousFrom = addUnit(from, 'day', -1);
      label = 'yesterday by this time';
      break;
    case 'week':
      previousFrom = addUnit(from, 'week', -1);
      label = 'the same days last week';
      break;
    case 'month':
      previousFrom = addUnit(from, 'month', -1);
      label = 'the same days last month';
      break;
    default:
      previousFrom = new Date(from.getFullYear() - 1, 0, 1);
      label = 'the same days last year';
  }
  const previousTo = Math.min(previousFrom.getTime() + (now.getTime() - from.getTime()), from.getTime() - 1);
  const salesBetween = (start: number, end: number) =>
    sumSales(allOrders.filter((order) => timeOf(order.createdAt) >= start && timeOf(order.createdAt) <= end));

  const previous = salesBetween(previousFrom.getTime(), previousTo);
  if (previous <= 0) return null;
  const current = salesBetween(from.getTime(), now.getTime());
  return { percent: Math.round(((current - previous) / previous) * 100), label };
};

/** Round axis steps: 0 up to a clean number at or above `max`. */
export const niceTicks = (max: number, count = 4): number[] => {
  const rough = Math.max(max, 1) / count;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = Math.max(1, ([1, 2, 2.5, 5, 10].find((n) => n * power >= rough) ?? 10) * power);
  const whole = max <= 20 ? Math.ceil(step) : step;
  const ticks = [0];
  while (ticks[ticks.length - 1] < max || ticks.length < 2) ticks.push(ticks[ticks.length - 1] + whole);
  return ticks;
};

export const formatRupees = (value: number): string => `₹${Math.round(value).toLocaleString('en-IN')}`;

/** Axis form: ₹500, ₹25K, ₹1.5L, ₹2Cr. */
export const formatRupeesShort = (value: number): string => {
  const trim = (n: number) => String(Math.round(n * 100) / 100);
  if (value >= 1e7) return `₹${trim(value / 1e7)}Cr`;
  if (value >= 1e5) return `₹${trim(value / 1e5)}L`;
  if (value >= 1e3) return `₹${trim(value / 1e3)}K`;
  return `₹${trim(value)}`;
};
