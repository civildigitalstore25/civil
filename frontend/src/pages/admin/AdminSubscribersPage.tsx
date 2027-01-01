import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { RefreshCw, Trash2 } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminPageToolbar, { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import ConfirmModal from '../../components/admin/ConfirmModal';
import { subscriberApi, type Subscriber } from '../../services/subscriberApi';
import { downloadExcel, exportDateStamp } from '../../utils/adminExport';
import { isDateRangeActive, isWithinDateRange, type DateRangeValue } from '../../utils/dateRange';

const formatDate = (iso: string): string =>
  new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });

const messageOf = (err: unknown, fallback: string) => (err instanceof Error ? err.message : fallback);

export const AdminSubscribersPage: React.FC = () => {
  const [subscribers, setSubscribers] = useState<Subscriber[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [dateRange, setDateRange] = useState<DateRangeValue>('all');
  const [toRemove, setToRemove] = useState<Subscriber | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      setSubscribers(await subscriberApi.list());
    } catch (err) {
      setError(messageOf(err, 'Could not load the email list.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const shown = useMemo(() => {
    const text = search.trim().toLowerCase();
    return subscribers.filter(
      (item) =>
        isWithinDateRange(item.createdAt, dateRange) &&
        (item.email.includes(text) || item.productName.toLowerCase().includes(text)),
    );
  }, [subscribers, search, dateRange]);

  const remove = async () => {
    if (!toRemove) return;
    const { id } = toRemove;
    setToRemove(null);
    setError('');
    try {
      await subscriberApi.remove(id);
      setSubscribers((list) => list.filter((item) => item.id !== id));
    } catch (err) {
      setError(messageOf(err, 'Could not remove this email.'));
    }
  };

  return (
    <AdminLayout title="Email Subscribers">
      <AdminPageToolbar
        title="Email Subscribers"
        description="Email addresses left in the signup box at the bottom of product pages"
        count={shown.length}
        countLabel={shown.length === 1 ? 'email' : 'emails'}
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by email or product..."
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        onClear={
          search || isDateRangeActive(dateRange)
            ? () => {
                setSearch('');
                setDateRange('all');
              }
            : undefined
        }
        onExportExcel={
          shown.length
            ? () =>
                downloadExcel(
                  shown.map((item) => ({
                    Email: item.email,
                    'Product page': item.productName || '-',
                    'Signed up': formatDate(item.createdAt),
                  })),
                  'Subscribers',
                  `email-subscribers-${exportDateStamp()}.xlsx`,
                )
            : undefined
        }
        actions={
          <button type="button" onClick={() => void load()} disabled={loading} className={adminButtonClass.secondary}>
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        }
      />

      {error && (
        <p role="alert" className="rounded-2xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm font-semibold text-rose-800">
          {error}
        </p>
      )}

      {shown.length > 0 ? (
        <ul className="divide-y divide-slate-100 rounded-2xl border border-slate-200 bg-white shadow-sm">
          {shown.map((item) => (
            <li key={item.id} className="flex items-center gap-3 px-4 py-3 sm:px-6">
              <div className="grid min-w-0 flex-1 gap-x-4 gap-y-0.5 text-sm lg:grid-cols-[1.2fr_1.4fr_auto] lg:items-center">
                <a href={`mailto:${item.email}`} className="break-all font-bold text-slate-900 hover:underline">
                  {item.email}
                </a>
                {item.productSlug ? (
                  <Link to={`/${item.productSlug}`} className="truncate text-slate-600 hover:underline">
                    {item.productName}
                  </Link>
                ) : (
                  <span className="text-slate-500">-</span>
                )}
                <span className="whitespace-nowrap text-xs text-slate-500">{formatDate(item.createdAt)}</span>
              </div>
              <button
                type="button"
                onClick={() => setToRemove(item)}
                aria-label={`Remove ${item.email}`}
                title="Remove"
                className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl text-slate-500 hover:bg-rose-50 hover:text-rose-600"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      ) : (
        !error && (
          <p className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 shadow-sm">
            {loading
              ? 'Loading...'
              : subscribers.length
                ? 'No emails match your search.'
                : 'No emails yet. They appear here when visitors subscribe on a product page.'}
          </p>
        )
      )}

      <ConfirmModal
        isOpen={Boolean(toRemove)}
        title="Remove this email?"
        message={`${toRemove?.email ?? ''} will be deleted from your list. This cannot be undone.`}
        confirmText="Remove"
        onConfirm={() => void remove()}
        onCancel={() => setToRemove(null)}
      />
    </AdminLayout>
  );
};

export default AdminSubscribersPage;
