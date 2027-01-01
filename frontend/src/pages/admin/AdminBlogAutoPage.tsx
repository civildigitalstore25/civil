import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Trash2 } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import { blogAutoApi, type AutoBlogForm, type AutoBlogKeyword, type AutoBlogState } from '../../services/blogAutoApi';

const DAYS = [
  { value: 1, label: 'Mon' },
  { value: 2, label: 'Tue' },
  { value: 3, label: 'Wed' },
  { value: 4, label: 'Thu' },
  { value: 5, label: 'Fri' },
  { value: 6, label: 'Sat' },
  { value: 0, label: 'Sun' },
];
const HOURS = Array.from({ length: 24 }, (_, hour) => hour);
const WRITING_REFRESH_MS = 5000;

const STATUS: Record<AutoBlogKeyword['status'], { label: string; tone: string }> = {
  waiting: { label: 'Waiting', tone: 'bg-slate-100 text-slate-600' },
  writing: { label: 'Writing...', tone: 'bg-amber-50 text-amber-700' },
  done: { label: 'Written', tone: 'bg-emerald-50 text-emerald-700' },
  failed: { label: 'Failed', tone: 'bg-rose-50 text-rose-700' },
};

const card = 'rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';
const field = 'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm';
const messageOf = (error: unknown) => (error instanceof Error ? error.message : 'Something went wrong. Please try again.');
const hourLabel = (hour: number) => `${hour % 12 || 12} ${hour < 12 ? 'am' : 'pm'}`;
const runLabel = (date: string) =>
  new Date(date).toLocaleString('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    hour: 'numeric',
    minute: '2-digit',
  });

const statusOf = (item: AutoBlogKeyword) => {
  if (item.status !== 'done') return STATUS[item.status];
  if (!item.post) return { label: 'Post deleted', tone: STATUS.waiting.tone };
  return item.post.status === 'published'
    ? { label: 'Published', tone: STATUS.done.tone }
    : { label: 'Draft to check', tone: 'bg-sky-50 text-sky-700' };
};

export const AdminBlogAutoPage: React.FC = () => {
  const [state, setState] = useState<AutoBlogState | null>(null);
  const [form, setForm] = useState<AutoBlogForm>({ isActive: false, autoPublish: false, days: [1, 4], hour: 10 });
  const [apiKey, setApiKey] = useState('');
  const [newKeywords, setNewKeywords] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ area: 'settings' | 'keywords'; text: string; isError: boolean } | null>(null);

  useEffect(() => {
    let active = true;
    blogAutoApi.get().then(
      (next) => {
        if (!active) return;
        setState(next);
        const { isActive, autoPublish, days, hour } = next.settings;
        setForm({ isActive, autoPublish, days, hour });
      },
      (error: unknown) => active && setMessage({ area: 'settings', text: messageOf(error), isError: true }),
    );
    return () => {
      active = false;
    };
  }, []);

  const keywords = state?.keywords ?? [];
  const isWriting = keywords.some((item) => item.status === 'writing');

  useEffect(() => {
    if (!isWriting) return;
    let active = true;
    const timer = window.setInterval(() => {
      blogAutoApi.get().then(
        (next) => active && setState(next),
        () => undefined, // Tried again on the next tick.
      );
    }, WRITING_REFRESH_MS);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, [isWriting]);

  const run = async (area: 'settings' | 'keywords', work: () => Promise<AutoBlogState>, done = ''): Promise<boolean> => {
    setBusy(true);
    setMessage(null);
    try {
      setState(await work());
      if (done) setMessage({ area, text: done, isError: false });
      return true;
    } catch (error) {
      setMessage({ area, text: messageOf(error), isError: true });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const change = (next: Partial<AutoBlogForm>) => {
    setForm((current) => ({ ...current, ...next }));
    setMessage(null);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const text = form.isActive ? 'Saved. Automatic posts are on.' : 'Saved. Automatic posts are off.';
    if (await run('settings', () => blogAutoApi.save({ ...form, apiKey }), text)) setApiKey('');
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await run('keywords', () => blogAutoApi.addKeywords(newKeywords))) setNewKeywords('');
  };

  const disabled = !state || busy;
  const keyEnding = state?.settings.keyEnding ?? '';
  const nextRunAt = state?.settings.nextRunAt;
  const hasWaiting = keywords.some((item) => item.status === 'waiting');

  const note = (area: 'settings' | 'keywords') =>
    message?.area === area && (
      <p
        role={message.isError ? 'alert' : 'status'}
        className={`text-sm font-semibold ${message.isError ? 'text-rose-600' : 'text-emerald-700'}`}
      >
        {message.text}
      </p>
    );

  return (
    <AdminLayout title="Auto Posts">
      <Link to="/admin/blog" className="inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" />
        Blog posts
      </Link>

      <div className="grid items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]">
        <form onSubmit={(event) => void save(event)} className={`${card} space-y-5`}>
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Automatic posts</h2>
            <p className="mt-1 text-sm text-slate-500">
              On each chosen day, AI writes one post for the next waiting keyword.
            </p>
          </div>

          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(event) => change({ isActive: event.target.checked })}
              disabled={disabled}
              className="h-5 w-5 accent-[#0B7A40]"
            />
            <span className="text-sm font-bold text-slate-700">Write posts automatically</span>
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-slate-700">Days</legend>
            <div className="flex flex-wrap gap-2">
              {DAYS.map(({ value, label }) => {
                const chosen = form.days.includes(value);
                return (
                  <button
                    key={value}
                    type="button"
                    aria-pressed={chosen}
                    disabled={disabled}
                    onClick={() => change({ days: chosen ? form.days.filter((day) => day !== value) : [...form.days, value] })}
                    className={`h-10 rounded-xl border px-3 text-xs font-bold ${
                      chosen ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-600'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>
          </fieldset>

          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-slate-700">Time (India)</span>
            <select
              value={form.hour}
              onChange={(event) => change({ hour: Number(event.target.value) })}
              disabled={disabled}
              className={`h-11 ${field}`}
            >
              {HOURS.map((hour) => (
                <option key={hour} value={hour}>
                  {hourLabel(hour)}
                </option>
              ))}
            </select>
          </label>

          <fieldset className="space-y-2">
            <legend className="text-sm font-bold text-slate-700">When a post is written</legend>
            {[
              { value: false, label: 'Save as draft', hint: 'You check it, then publish it.' },
              { value: true, label: 'Publish at once', hint: 'Nobody checks the calculations first.' },
            ].map((option) => (
              <label key={option.label} className="flex cursor-pointer items-start gap-3">
                <input
                  type="radio"
                  name="autoPublish"
                  checked={form.autoPublish === option.value}
                  onChange={() => change({ autoPublish: option.value })}
                  disabled={disabled}
                  className="mt-0.5 h-4 w-4 accent-[#0B7A40]"
                />
                <span className="text-sm">
                  <span className="block font-semibold text-slate-700">{option.label}</span>
                  <span className="block text-slate-500">{option.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>

          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-slate-700">AI key</span>
            <input
              type="password"
              value={apiKey}
              onChange={(event) => {
                setApiKey(event.target.value);
                setMessage(null);
              }}
              disabled={disabled}
              autoComplete="new-password"
              placeholder={keyEnding ? `${state?.settings.provider} key saved, ends in ${keyEnding}` : 'Paste your key'}
              className={`h-11 ${field}`}
            />
            <span className="block text-xs text-slate-500">
              Free: get a{' '}
              <a href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer" className="font-semibold underline">
                Gemini key
              </a>{' '}
              from Google. On the free plan, Google may use the posts to improve its products. Paid ChatGPT and Claude keys
              also work.
            </span>
          </label>

          {nextRunAt && (
            <p className="text-sm text-slate-600">
              {hasWaiting ? (
                <>
                  Next post: <strong className="text-slate-900">{runLabel(nextRunAt)}</strong>
                </>
              ) : (
                'No keywords are waiting. Add some to get the next post.'
              )}
            </p>
          )}
          {note('settings')}
          <button type="submit" disabled={disabled} className={adminButtonClass.primary}>
            Save
          </button>
        </form>

        <div className="min-w-0 space-y-6">
          <form onSubmit={(event) => void add(event)} className={`${card} space-y-3`}>
            <label htmlFor="new-keywords" className="block text-base font-extrabold text-slate-900">
              Add keywords
            </label>
            <textarea
              id="new-keywords"
              value={newKeywords}
              onChange={(event) => setNewKeywords(event.target.value)}
              disabled={disabled}
              rows={4}
              placeholder={'bar bending schedule of beam\nrate analysis for brick work'}
              className={`py-2.5 ${field}`}
            />
            <p className="text-xs text-slate-500">One per line. Posts are written in this order.</p>
            {note('keywords')}
            <button type="submit" disabled={disabled || !newKeywords.trim()} className={`${adminButtonClass.primary} disabled:opacity-50`}>
              Add to list
            </button>
          </form>

          <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
            <h2 className="border-b border-slate-100 px-5 py-4 text-base font-extrabold text-slate-900">
              Keywords ({keywords.length})
            </h2>
            {keywords.length === 0 ? (
              <p className="px-5 py-10 text-center text-sm text-slate-500">{state ? 'No keywords yet.' : 'Loading...'}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {keywords.map((item) => {
                  const status = statusOf(item);
                  return (
                    <li key={item.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0">
                        <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-slate-900">
                          {item.keyword}
                          <span className={`rounded-full px-2 py-0.5 text-xs font-bold ${status.tone}`}>{status.label}</span>
                        </p>
                        {item.post && <p className="mt-1 text-xs text-slate-500">{item.post.title}</p>}
                        {item.error && <p className="mt-1 text-xs font-semibold text-rose-600">{item.error}</p>}
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {item.post && (
                          <>
                            <Link to={`/admin/blog/${item.post.id}/edit`} className={adminButtonClass.secondary}>
                              {item.post.status === 'draft' ? 'Check and publish' : 'Edit'}
                            </Link>
                            <a href={`/blog/${item.post.slug}`} target="_blank" rel="noreferrer" className={adminButtonClass.secondary}>
                              {item.post.status === 'draft' ? 'Preview' : 'View'}
                            </a>
                          </>
                        )}
                        {(item.status === 'waiting' || item.status === 'failed') && (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => void run('keywords', () => blogAutoApi.writeNow(item.id))}
                            className={adminButtonClass.secondary}
                          >
                            Write now
                          </button>
                        )}
                        {item.status !== 'writing' && (
                          <button
                            type="button"
                            disabled={disabled}
                            onClick={() => void run('keywords', () => blogAutoApi.removeKeyword(item.id))}
                            aria-label={`Remove ${item.keyword} from the list`}
                            title="Remove from the list. Its post stays."
                            className={`${adminButtonClass.secondary} text-rose-600`}
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>
    </AdminLayout>
  );
};

export default AdminBlogAutoPage;
