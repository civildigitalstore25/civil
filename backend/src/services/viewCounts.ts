import Product from '../models/Product.js';
import ViewCount from '../models/ViewCount.js';

const INDIA_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/** "2027-01-02T14" in India time. The first 10 characters are the day. */
export const indiaHour = (at: Date): string => new Date(at.getTime() + INDIA_OFFSET_MS).toISOString().slice(0, 13);

/** Adds one view to the current day and hour. */
export const recordView = async (at: Date = new Date()): Promise<void> => {
  const hour = indiaHour(at);
  const add = (period: string, unit: 'day' | 'hour') =>
    ViewCount.updateOne({ period }, { $inc: { views: 1 }, $setOnInsert: { period, unit } }, { upsert: true });
  await add(hour.slice(0, 10), 'day');
  await add(hour, 'hour');
};

export interface ViewPoint {
  /** A moment inside the day or hour, so it falls in the right period on the dashboard. */
  at: string;
  views: number;
}

export interface ViewStats {
  /** Every view ever counted, including those from before views were dated. */
  total: number;
  days: ViewPoint[];
  /** The hours of `day`, when one is asked for. */
  hours: ViewPoint[];
}

export const getViewStats = async (day?: string): Promise<ViewStats> => {
  const [products, days, hours] = await Promise.all([
    Product.find({}).select('viewCount'),
    ViewCount.find({ unit: 'day' }).sort({ period: 1 }),
    day ? ViewCount.find({ unit: 'hour', period: { $gte: `${day}T00`, $lte: `${day}T23` } }).sort({ period: 1 }) : [],
  ]);
  return {
    total: products.reduce((sum, product) => sum + (product.viewCount || 0), 0),
    days: days.map((row) => ({ at: `${row.period}T12:00:00+05:30`, views: row.views })),
    hours: hours.map((row) => ({ at: `${row.period}:30:00+05:30`, views: row.views })),
  };
};
