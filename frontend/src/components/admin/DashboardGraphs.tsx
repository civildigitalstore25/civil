import React, { useMemo, useState } from 'react';
import { BarChart3, Table2, TrendingDown, TrendingUp } from 'lucide-react';
import type { Order, OrderStatus } from '../../types/order';
import type { User } from '../../types/user';
import type { DateRangeValue } from '../../utils/dateRange';
import {
  ORDER_STATUSES,
  buildBuckets,
  countByStatus,
  formatRupees,
  formatRupeesShort,
  getSalesChange,
  getTopProducts,
  isPaidOrder,
  sumByBucket,
  sumSales,
} from '../../utils/dashboardStats';
import type { ViewPoint } from '../../services/productApi';
import { useSeen } from '../../hooks/useSeen';
import { AnimatedNumber } from './AnimatedNumber';
import { TimeChart } from './TimeChart';

const COLORS = { sales: '#D97706', paid: '#059669', unpaid: '#CBD5E1', users: '#7C3AED', views: '#2563EB' } as const;

const STATUS_COLORS: Record<OrderStatus, string> = {
  Completed: '#059669',
  Processing: '#2563EB',
  Pending: '#F5A000',
  Cancelled: '#E11D48',
};

const UNIT_LABELS = { hour: 'by hour', day: 'by day', week: 'by week', month: 'by month' } as const;

const formatCount = (value: number) => value.toLocaleString('en-IN');

interface GraphCardProps {
  title: string;
  subtitle: string;
  className?: string;
  figure?: React.ReactNode;
  /** Shown instead of the graph when the period has nothing to draw. */
  emptyText?: string | null;
  table: { head: string[]; rows: string[][] };
  children: React.ReactNode;
}

const GraphCard: React.FC<GraphCardProps> = ({ title, subtitle, className = '', figure, emptyText, table, children }) => {
  const [showTable, setShowTable] = useState(false);
  const { ref, seen } = useSeen<HTMLElement>();
  const Icon = showTable ? BarChart3 : Table2;
  const toggleLabel = showTable ? `Show ${title} as a graph` : `Show ${title} as a table`;

  return (
    <section
      ref={ref}
      className={`flex min-w-0 flex-col rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs ${seen ? '' : 'chart-waiting'} ${className}`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="text-base font-extrabold text-slate-900">{title}</h3>
          <p className="text-xs text-slate-500">{subtitle}</p>
        </div>
        {!emptyText && (
          <button
            type="button"
            onClick={() => setShowTable((shown) => !shown)}
            aria-label={toggleLabel}
            title={toggleLabel}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
          >
            <Icon className="h-4 w-4" />
          </button>
        )}
      </div>
      {figure}
      <div className="mt-4 flex flex-1 flex-col justify-center">
        {emptyText ? (
          <p className="py-12 text-center text-xs font-medium text-slate-500">{emptyText}</p>
        ) : showTable ? (
          <div className="max-h-64 overflow-auto">
            <table className="w-full text-left text-xs">
              <thead className="sticky top-0 bg-white text-slate-500">
                <tr>
                  {table.head.map((cell, i) => (
                    <th key={cell} className={`py-2 font-bold ${i ? 'pl-3 text-right' : ''}`}>
                      {cell}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-slate-700">
                {table.rows.map((row, r) => (
                  <tr key={r}>
                    {row.map((cell, i) => (
                      <td key={i} className={`py-2 ${i ? 'pl-3 text-right font-semibold tabular-nums text-slate-900' : ''}`}>
                        {cell}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </section>
  );
};

const LegendKey: React.FC<{ color: string; children: React.ReactNode }> = ({ color, children }) => (
  <span className="flex items-center gap-1.5">
    <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: color }} />
    {children}
  </span>
);

interface DashboardGraphsProps {
  /** Every order, for comparing with the previous period. */
  allOrders: Order[];
  /** Orders in the selected period. */
  orders: Order[];
  /** Accounts created in the selected period. */
  users: User[];
  /** Product views in the selected period. Null while loading or when they could not be loaded. */
  views: ViewPoint[] | null;
  viewsNote: string;
  dateRange: DateRangeValue;
  loading?: boolean;
}

/** Sales, orders, best earning products and sign-ups for the selected period. */
export const DashboardGraphs: React.FC<DashboardGraphsProps> = ({ allOrders, orders, users, views, viewsNote, dateRange, loading = false }) => {
  const stats = useMemo(() => {
    const { buckets, unit } = buildBuckets(dateRange, [...orders, ...users].map((item) => item.createdAt));
    const paidOrders = orders.filter(isPaidOrder);
    return {
      buckets,
      unit: UNIT_LABELS[unit],
      paidOrders,
      sales: sumSales(orders),
      salesByBucket: sumByBucket(paidOrders, buckets, (order) => order.totalAmount),
      paidByBucket: sumByBucket(paidOrders, buckets, () => 1),
      unpaidByBucket: sumByBucket(orders.filter((order) => !isPaidOrder(order)), buckets, () => 1),
      usersByBucket: sumByBucket(users, buckets, () => 1),
      views: (views ?? []).reduce((total, point) => total + point.views, 0),
      viewsByBucket: sumByBucket(
        (views ?? []).map((point) => ({ createdAt: point.at, views: point.views })),
        buckets,
        (point) => point.views,
      ),
      topProducts: getTopProducts(orders),
      statusCounts: countByStatus(orders),
    };
  }, [orders, users, views, dateRange]);
  const change = useMemo(() => getSalesChange(allOrders, dateRange), [allOrders, dateRange]);

  const { buckets, unit, paidOrders, sales, topProducts, statusCounts } = stats;
  const past = buckets.map((bucket, i) => ({ bucket, i })).filter(({ bucket }) => !bucket.isFuture).reverse();
  const paying = paidOrders.filter((order) => order.totalAmount > 0).length;
  const noOrders = orders.length === 0 ? 'No orders in this period.' : null;
  const share = (count: number) => `${Math.round((count / Math.max(1, orders.length)) * 100)}%`;
  const topSales = topProducts[0]?.sales ?? 1;
  const ChangeIcon = change && change.percent < 0 ? TrendingDown : TrendingUp;

  return (
    <div
      aria-busy={loading}
      className={`grid grid-cols-1 gap-6 transition-opacity lg:grid-cols-12 ${loading ? 'opacity-60' : ''}`}
    >
      <GraphCard
        title="Sales"
        subtitle={`Paid orders ${unit}, including GST`}
        className="lg:col-span-8"
        emptyText={sales > 0 ? null : 'No paid sales in this period.'}
        figure={
          sales > 0 && (
            <div className="mt-3 flex flex-wrap items-baseline gap-x-6 gap-y-1">
              <p className="text-4xl font-black tracking-tight text-slate-900 sm:text-5xl">
                <AnimatedNumber value={sales} format={formatRupees} />
              </p>
              {change && (
                <p className="flex items-center gap-1.5 text-xs text-slate-500">
                  <span className={`flex items-center gap-1 font-bold ${change.percent < 0 ? 'text-rose-700' : 'text-emerald-700'}`}>
                    <ChangeIcon className="h-4 w-4" />
                    {change.percent > 0 ? '+' : ''}
                    {change.percent}%
                  </span>
                  vs {change.label}
                </p>
              )}
              <p className="text-xs text-slate-500">
                <span className="font-bold text-slate-900">{formatRupees(sales / Math.max(1, paying))}</span> average order
              </p>
            </div>
          )
        }
        table={{
          head: ['Period', 'Sales'],
          rows: past.map(({ bucket, i }) => [bucket.title, formatRupees(stats.salesByBucket[i])]),
        }}
      >
        <TimeChart
          kind="area"
          height={250}
          buckets={buckets}
          series={[{ name: 'Sales', color: COLORS.sales, values: stats.salesByBucket }]}
          formatValue={formatRupees}
          formatTick={formatRupeesShort}
          ariaLabel={`Sales ${unit}, ${formatRupees(sales)} in total. Use the arrow keys to read each value.`}
        />
      </GraphCard>

      <GraphCard
        title="Order status"
        subtitle="Where orders stand now"
        className="lg:col-span-4"
        emptyText={noOrders}
        table={{
          head: ['Status', 'Orders', 'Share'],
          rows: ORDER_STATUSES.map((status) => [status, formatCount(statusCounts[status]), share(statusCounts[status])]),
        }}
      >
        <div className="chart-bar flex h-3 gap-0.5 overflow-hidden rounded-full" aria-hidden="true">
          {ORDER_STATUSES.filter((status) => statusCounts[status] > 0).map((status) => (
            <span key={status} style={{ flexGrow: statusCounts[status], backgroundColor: STATUS_COLORS[status] }} />
          ))}
        </div>
        <ul className="mt-4 divide-y divide-slate-100">
          {ORDER_STATUSES.map((status) => (
            <li key={status} className="flex items-center gap-2.5 py-3 text-xs text-slate-600">
              <span className="h-2.5 w-2.5 shrink-0 rounded-sm" style={{ backgroundColor: STATUS_COLORS[status] }} />
              <span className="flex-1 font-semibold">{status}</span>
              <span className="text-base font-extrabold text-slate-900">{formatCount(statusCounts[status])}</span>
              <span className="w-10 text-right tabular-nums">{share(statusCounts[status])}</span>
            </li>
          ))}
        </ul>
      </GraphCard>

      <GraphCard
        title="Orders"
        subtitle={`Paid and unpaid ${unit}`}
        className="lg:col-span-6"
        emptyText={noOrders}
        table={{
          head: ['Period', 'Paid', 'Not paid'],
          rows: past.map(({ bucket, i }) => [
            bucket.title,
            formatCount(stats.paidByBucket[i]),
            formatCount(stats.unpaidByBucket[i]),
          ]),
        }}
      >
        <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-600">
          <LegendKey color={COLORS.paid}>
            Paid <b className="text-slate-900">{formatCount(paidOrders.length)}</b>
          </LegendKey>
          <LegendKey color={COLORS.unpaid}>
            Not paid or cancelled <b className="text-slate-900">{formatCount(orders.length - paidOrders.length)}</b>
          </LegendKey>
        </div>
        <TimeChart
          kind="columns"
          height={200}
          buckets={buckets}
          series={[
            { name: 'paid', color: COLORS.paid, values: stats.paidByBucket },
            { name: 'not paid', color: COLORS.unpaid, values: stats.unpaidByBucket },
          ]}
          formatValue={formatCount}
          ariaLabel={`Orders ${unit}, ${orders.length} in total. Use the arrow keys to read each value.`}
        />
      </GraphCard>

      <GraphCard
        title="Top products"
        subtitle="By sales, before GST and coupons"
        className="lg:col-span-6"
        emptyText={topProducts.length > 0 ? null : 'No paid sales in this period.'}
        table={{
          head: ['Product', 'Sold', 'Sales'],
          rows: topProducts.map((product) => [product.title, formatCount(product.units), formatRupees(product.sales)]),
        }}
      >
        <ol className="space-y-3.5">
          {topProducts.map((product) => (
            <li key={product.key} title={`${product.title}: ${formatRupees(product.sales)}, ${product.units} sold`}>
              <div className="flex items-baseline justify-between gap-3 text-xs">
                <span className="truncate font-semibold text-slate-700">{product.title}</span>
                <span className="shrink-0 font-extrabold text-slate-900">{formatRupees(product.sales)}</span>
              </div>
              <div
                className="chart-bar mt-1.5 h-2 min-w-1 rounded-r"
                style={{ width: `${(product.sales / topSales) * 100}%`, backgroundColor: COLORS.sales }}
              />
            </li>
          ))}
        </ol>
      </GraphCard>

      <GraphCard
        title="Product views"
        subtitle={`Product pages opened ${unit}. ${viewsNote}`}
        className="lg:col-span-8"
        emptyText={stats.views > 0 ? null : views ? 'No product views counted in this period.' : 'Product views are not available right now.'}
        figure={
          stats.views > 0 && (
            <p className="mt-3 text-3xl font-black tracking-tight text-slate-900">
              <AnimatedNumber value={stats.views} format={formatCount} />
            </p>
          )
        }
        table={{
          head: ['Period', 'Product views'],
          rows: past.map(({ bucket, i }) => [bucket.title, formatCount(stats.viewsByBucket[i])]),
        }}
      >
        <TimeChart
          kind="columns"
          height={200}
          buckets={buckets}
          series={[{ name: 'views', color: COLORS.views, values: stats.viewsByBucket }]}
          formatValue={formatCount}
          ariaLabel={`Product views ${unit}, ${stats.views} in total. Use the arrow keys to read each value.`}
        />
      </GraphCard>

      <GraphCard
        title="New users"
        subtitle={`Accounts created ${unit}`}
        className="lg:col-span-4"
        emptyText={users.length > 0 ? null : 'No new accounts in this period.'}
        table={{
          head: ['Period', 'New users'],
          rows: past.map(({ bucket, i }) => [bucket.title, formatCount(stats.usersByBucket[i])]),
        }}
      >
        <TimeChart
          kind="columns"
          height={226}
          buckets={buckets}
          series={[{ name: 'new users', color: COLORS.users, values: stats.usersByBucket }]}
          formatValue={formatCount}
          ariaLabel={`New users ${unit}, ${users.length} in total. Use the arrow keys to read each value.`}
        />
      </GraphCard>
    </div>
  );
};

export default DashboardGraphs;
