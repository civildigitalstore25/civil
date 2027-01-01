import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FileCode, FileSpreadsheet, FolderTree, Package, Plus, ShoppingBag, Sparkles, Star, Users } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import UserViewCounts from '../../components/admin/UserViewCounts';
import DashboardGraphs from '../../components/admin/DashboardGraphs';
import { AdminDateRangeFilter, adminButtonClass } from '../../components/admin/AdminPageToolbar';
import { useProducts } from '../../context/ProductContext';
import { useCategories } from '../../context/CategoryContext';
import { useAuth } from '../../hooks/useAuth';
import { authService } from '../../services/authService';
import { orderService } from '../../services/orderService';
import type { User } from '../../types/user';
import { downloadExcelSheets, downloadJson, exportDateStamp } from '../../utils/adminExport';
import { DATE_RANGE_OPTIONS, dateRangeLabel, isCustomRange, isWithinDateRange, toDateInputValue, type DateRangeValue } from '../../utils/dateRange';
import { productApi, type ViewStats } from '../../services/productApi';
import { getNewArrivalProducts } from '../../utils/productSelectors';

const REFRESH_MS = 60 * 1000;

/** The one day a period covers, which its graph splits into hours. */
const singleDay = (range: DateRangeValue): string | undefined => {
  const today = toDateInputValue(new Date());
  if (!isCustomRange(range)) return range === 'today' ? today : undefined;
  return range.from && (range.to || today) === range.from ? range.from : undefined;
};

export const AdminDashboardPage: React.FC = () => {
  const { products: allProducts } = useProducts();
  const { categories } = useCategories();
  const { users: signedInUsers } = useAuth();
  const [latestUsers, setLatestUsers] = useState<User[] | null>(null);
  const allUsers = latestUsers ?? signedInUsers;
  const [viewStats, setViewStats] = useState<ViewStats | null>(null);
  // Start from the copy saved in this browser, then replace it with every order from the server.
  const [allOrders, setAllOrders] = useState(() => orderService.getOrders());
  const [ordersState, setOrdersState] = useState<'loading' | 'ready' | 'failed'>('loading');
  const [dateRange, setDateRange] = useState<DateRangeValue>('all');

  useEffect(() => {
    let active = true;
    void orderService.fetchEveryAdminOrder().then((latest) => {
      if (!active) return;
      if (latest) setAllOrders(latest);
      setOrdersState(latest ? 'ready' : 'failed');
    });
    return () => {
      active = false;
    };
  }, []);

  const day = singleDay(dateRange);
  // Users and views keep up with the store while the page is open.
  useEffect(() => {
    let active = true;
    const loadViews = async () => {
      const latest = await productApi.getViewStats(day);
      if (active && latest) setViewStats(latest);
    };
    const loadUsers = async () => {
      const latest = await authService.getUsers();
      // The admin is always in the list, so an empty one means it could not be loaded.
      if (active && latest.length) setLatestUsers(latest);
    };
    void loadViews();
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void loadViews();
      void loadUsers();
    }, REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [day]);

  // Everything below (cards, graphs, recent lists, export) follows the selected period.
  const products = useMemo(
    () => allProducts.filter((p) => isWithinDateRange(p.createdAt, dateRange)),
    [allProducts, dateRange]
  );
  const users = useMemo(
    () => allUsers.filter((u) => isWithinDateRange(u.createdAt, dateRange)),
    [allUsers, dateRange]
  );
  const orders = useMemo(
    () => allOrders.filter((o) => isWithinDateRange(o.createdAt, dateRange)),
    [allOrders, dateRange]
  );
  const views = useMemo(
    () => viewStats && (day ? viewStats.hours : viewStats.days).filter((point) => isWithinDateRange(point.at, dateRange)),
    [viewStats, day, dateRange]
  );
  const periodCounts = useMemo(
    () =>
      DATE_RANGE_OPTIONS.map(({ value, label }) => {
        const dated = viewStats?.days.filter((point) => isWithinDateRange(point.at, value)).reduce((sum, point) => sum + point.views, 0);
        return {
          label,
          users: allUsers.filter((user) => isWithinDateRange(user.createdAt, value)).length,
          views: value === 'all' && viewStats ? Math.max(viewStats.total, dated ?? 0) : (dated ?? null),
        };
      }),
    [allUsers, viewStats]
  );
  const firstDay = viewStats?.days[0]?.at;
  const firstDayLabel =
    firstDay && new Date(firstDay).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const periodLabel = dateRangeLabel(dateRange);

  const totalProducts = products.length;
  const bestSellerCount = products.filter((p) => (p.isBestSeller || p.badge === 'Bestseller') && p.status !== 'inactive').length;
  const newArrivalCount = getNewArrivalProducts(products).length;
  const totalCategories = categories.length;
  const totalOrders = orders.length;
  const totalUsers = users.length;

  const recentOrders = orders.slice(0, 5);
  const recentUsers = users.slice(0, 5);

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'Completed':
        return 'bg-emerald-100 text-emerald-800 border-emerald-200';
      case 'Processing':
        return 'bg-blue-100 text-blue-800 border-blue-200';
      case 'Pending':
        return 'bg-amber-100 text-amber-800 border-amber-200';
      default:
        return 'bg-rose-100 text-rose-800 border-rose-200';
    }
  };

  const summaryRows = [
    { Metric: 'Period', Value: periodLabel },
    { Metric: 'Products', Value: totalProducts },
    { Metric: 'Best sellers', Value: bestSellerCount },
    { Metric: 'New arrivals', Value: newArrivalCount },
    { Metric: 'Categories', Value: totalCategories },
    { Metric: 'Orders', Value: totalOrders },
    { Metric: 'Users', Value: totalUsers },
  ];
  const countRows = periodCounts.map(({ label, users: newUsers, views: seen }) => ({
    Period: label,
    'New users': newUsers,
    'Product views': seen ?? '',
  }));
  const orderRows = orders.map((order) => ({
    OrderId: order.id,
    Customer: order.customerName,
    Email: order.customerEmail,
    Total: order.totalAmount,
    Status: order.status,
    Date: new Date(order.createdAt).toLocaleDateString(),
  }));
  const userRows = users.map((user) => ({
    Name: user.name,
    Email: user.email,
    Role: user.role,
    Joined: user.createdAt ? new Date(user.createdAt).toLocaleDateString() : '',
  }));

  const exportDashboard = (format: 'excel' | 'json') => {
    if (format === 'json') {
      downloadJson({ summary: summaryRows, usersAndViews: countRows, orders: orderRows, users: userRows }, `dashboard_${exportDateStamp()}`);
      return;
    }
    downloadExcelSheets(
      [
        { name: 'Summary', rows: summaryRows },
        { name: 'Users and views', rows: countRows },
        { name: 'Orders', rows: orderRows },
        { name: 'Users', rows: userRows },
      ],
      `dashboard_${exportDateStamp()}`,
    );
  };

  return (
    <AdminLayout title="Admin Overview">
      <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
        {/* Title + actions */}
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-lg font-extrabold tracking-tight text-slate-900">Store overview</h2>
            <p className="mt-1 text-xs text-slate-500">Catalogue, orders, and accounts at a glance.</p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap sm:justify-end">
            <button type="button" onClick={() => exportDashboard('excel')} className={adminButtonClass.excel}>
              <FileSpreadsheet className="h-4 w-4" />
              Export Excel
            </button>
            <button type="button" onClick={() => exportDashboard('json')} className={adminButtonClass.json}>
              <FileCode className="h-4 w-4" />
              Export JSON
            </button>
            <Link to="/admin/products/add" className={adminButtonClass.primary}>
              <Plus className="h-4 w-4" />
              Add product
            </Link>
          </div>
        </div>

        {/* Period filter */}
        <div className="flex flex-col gap-3 rounded-b-2xl border-t border-slate-100 bg-slate-50/60 px-5 py-3.5 lg:flex-row lg:items-center lg:justify-between">
          <AdminDateRangeFilter value={dateRange} onChange={setDateRange} />
          <p className="shrink-0 text-xs font-semibold text-slate-500">
            Showing <span className="font-extrabold text-slate-900">{periodLabel}</span>
          </p>
        </div>
      </section>

      <UserViewCounts counts={periodCounts} note={firstDayLabel ? `Views have dates from ${firstDayLabel}; earlier ones are only in All time.` : ''} />

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-4">
        {/* Total Products */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Products</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5">{totalProducts}</h3>
            <span className="text-[10px] font-semibold text-emerald-600">In catalogue</span>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-700">
            <Package className="h-5 w-5" />
          </div>
        </div>

        {/* Best Sellers */}
        <div className="bg-white p-4 rounded-2xl border border-amber-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-amber-600">Best Sellers</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5">{bestSellerCount}</h3>
            <span className="text-[10px] font-semibold text-amber-600">Highlighted</span>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-[#F5A000]">
            <Star className="h-5 w-5" />
          </div>
        </div>

        {/* New Arrivals */}
        <div className="bg-white p-4 rounded-2xl border border-blue-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-blue-600">New Arrivals</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5">{newArrivalCount}</h3>
            <span className="text-[10px] font-semibold text-blue-600">Latest items</span>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Sparkles className="h-5 w-5" />
          </div>
        </div>

        {/* Total Categories */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Categories</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5">{totalCategories}</h3>
            <span className="text-[10px] font-semibold text-blue-600">Active groupings</span>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-purple-50 text-purple-600">
            <FolderTree className="h-5 w-5" />
          </div>
        </div>

        {/* Total Orders */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Orders</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5">{totalOrders}</h3>
            <span className="text-[10px] font-semibold text-emerald-600">Recorded orders</span>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
            <ShoppingBag className="h-5 w-5" />
          </div>
        </div>

        {/* Total Users */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Total Users</p>
            <h3 className="text-2xl font-black text-slate-900 mt-0.5">{totalUsers}</h3>
            <span className="text-[10px] font-semibold text-purple-600">Registered</span>
          </div>
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
            <Users className="h-5 w-5" />
          </div>
        </div>
      </div>

      {ordersState === 'failed' && (
        <p role="alert" className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-semibold text-amber-900">
          Orders could not be loaded, so order numbers and graphs may be out of date. Refresh the page to try again.
        </p>
      )}
      <DashboardGraphs
        allOrders={allOrders}
        orders={orders}
        users={users}
        views={views}
        viewsNote={firstDayLabel ? `Counted by date from ${firstDayLabel}.` : ''}
        dateRange={dateRange}
        loading={ordersState === 'loading'}
      />

      {/* Main Content Grid: Recent Orders + Recent Users */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* Recent Orders Table (8 cols) */}
        <div className="lg:col-span-8 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Recent Orders</h3>
              <p className="text-xs text-slate-500">Latest transactions</p>
            </div>
            <Link to="/admin/orders" className="text-xs font-bold text-[#F5A000] hover:underline">
              View All →
            </Link>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-100 text-[11px] font-extrabold uppercase text-slate-400">
                  <th className="py-2.5 px-3">Order ID</th>
                  <th className="py-2.5 px-3">Customer</th>
                  <th className="py-2.5 px-3">Amount</th>
                  <th className="py-2.5 px-3">Status</th>
                  <th className="py-2.5 px-3 text-right">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {recentOrders.length > 0 ? (
                  recentOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-3 px-3 font-bold text-slate-900">{order.id}</td>
                      <td className="py-3 px-3 font-medium text-slate-700">
                        <div>{order.customerName}</div>
                        <div className="text-[10px] text-slate-400">{order.customerEmail}</div>
                      </td>
                      <td className="py-3 px-3 font-bold text-slate-900">₹{order.totalAmount.toLocaleString('en-IN')}</td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-block text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${getStatusBadge(
                            order.status
                          )}`}
                        >
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-right text-slate-500 font-medium">
                        {new Date(order.createdAt).toLocaleDateString()}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-400 font-medium">
                      No orders found yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Recent Users List (4 cols) */}
        <div className="lg:col-span-4 bg-white border border-slate-200/80 rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">Registered Users</h3>
              <p className="text-xs text-slate-500">Recently created accounts</p>
            </div>
            <Link to="/admin/users" className="text-xs font-bold text-[#F5A000] hover:underline">
              Manage →
            </Link>
          </div>

          <div className="space-y-3">
            {recentUsers.map((user) => (
              <div key={user.id} className="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 hover:bg-slate-100/70 transition-colors">
                <div className="flex items-center gap-3 overflow-hidden">
                  <div className="w-8 h-8 rounded-full bg-[#0B1B2E] text-white flex items-center justify-center font-bold text-xs shrink-0 border border-amber-400/40">
                    {user.name.charAt(0).toUpperCase()}
                  </div>
                  <div className="overflow-hidden">
                    <p className="text-xs font-bold text-slate-900 truncate">{user.name}</p>
                    <p className="text-[10px] text-slate-500 truncate">{user.email}</p>
                  </div>
                </div>
                <span
                  className={`text-[10px] font-extrabold px-2 py-0.5 rounded-md shrink-0 uppercase ${
                    user.role === 'admin' ? 'bg-amber-100 text-amber-800' : 'bg-slate-200 text-slate-700'
                  }`}
                >
                  {user.role}
                </span>
              </div>
            ))}
          </div>
        </div>

      </div>
    </AdminLayout>
  );
};

export default AdminDashboardPage;
