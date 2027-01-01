import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import { reviewRequestApi, type ReviewRequestSettings } from '../../services/reviewRequestApi';

const DELAYS = [1, 2, 3, 5, 7, 10, 14];
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.');

export const AdminReviewRequestsPage: React.FC = () => {
  const [settings, setSettings] = useState<ReviewRequestSettings | null>(null);
  const [isActive, setIsActive] = useState(false);
  const [delayDays, setDelayDays] = useState(3);
  const [busy, setBusy] = useState<'save' | 'test' | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const show = (next: ReviewRequestSettings) => {
    setSettings(next);
    setIsActive(next.isActive);
    setDelayDays(next.delayDays);
  };

  useEffect(() => {
    let active = true;
    reviewRequestApi.getSettings().then(
      (result) => active && show(result),
      (err: unknown) => active && setError(messageOf(err)),
    );
    return () => {
      active = false;
    };
  }, []);

  const run = async (kind: 'save' | 'test', work: () => Promise<string>) => {
    setBusy(kind);
    setError('');
    setNotice('');
    try {
      setNotice(await work());
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setBusy(null);
    }
  };

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    void run('save', async () => {
      const saved = await reviewRequestApi.save({ isActive, delayDays });
      show(saved);
      return saved.isActive ? 'Saved. Review emails are on.' : 'Saved. Review emails are off.';
    });
  };

  const disabled = !settings || busy !== null;

  return (
    <AdminLayout title="Review Emails">
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <form onSubmit={save} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Ask buyers for a review</h2>
            <p className="mt-1 text-sm text-slate-500">
              Each buyer gets one email per order, between 9 am and 8 pm. New reviews wait in Reviews for your approval.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => {
                setIsActive(event.target.checked);
                setNotice('');
              }}
              disabled={disabled}
              className="h-5 w-5 accent-[#0B7A40]"
            />
            <span className="text-sm font-bold text-slate-700">Send review emails</span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-slate-700">Send the email</span>
            <select
              value={delayDays}
              onChange={(event) => {
                setDelayDays(Number(event.target.value));
                setNotice('');
              }}
              disabled={disabled}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            >
              {DELAYS.map((days) => (
                <option key={days} value={days}>
                  {days === 1 ? '1 day' : `${days} days`} after the order
                </option>
              ))}
            </select>
            <span className="block text-xs text-slate-500">
              Only orders paid after you first turn this on are asked. Older orders are not.
            </span>
          </label>

          {settings && (
            <p className="text-sm text-slate-600">
              <strong className="text-slate-900">{settings.sent}</strong> sent so far,{' '}
              <strong className="text-slate-900">{settings.waiting}</strong> recent orders not asked yet
            </p>
          )}
          {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
          {notice && <p role="status" className="text-sm font-semibold text-emerald-700">{notice}</p>}

          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={disabled} className={adminButtonClass.primary}>
              {busy === 'save' ? 'Saving...' : 'Save'}
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => void run('test', async () => (await reviewRequestApi.sendTest()).message)}
              className={adminButtonClass.secondary}
            >
              {busy === 'test' ? 'Sending...' : 'Send a test to my email'}
            </button>
          </div>
        </form>

        {settings && (
          <section>
            <h2 className="text-sm font-bold text-slate-700">Preview</h2>
            <p className="mb-3 text-sm text-slate-500">Subject: {settings.email.subject}</p>
            <iframe
              title="Review email preview"
              srcDoc={settings.email.html}
              sandbox=""
              className="h-[44rem] w-full rounded-2xl border border-slate-200 bg-white"
            />
          </section>
        )}
      </div>
    </AdminLayout>
  );
};

export default AdminReviewRequestsPage;
