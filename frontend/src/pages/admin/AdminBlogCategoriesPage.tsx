import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, Pencil, Plus, Trash2 } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import ConfirmModal from '../../components/admin/ConfirmModal';
import { blogApi, type AdminBlogCategory } from '../../services/blogApi';

const fieldClass =
  'h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F5A000]/30';

const postCount = (count: number) => `${count} ${count === 1 ? 'post' : 'posts'}`;

export const AdminBlogCategoriesPage: React.FC = () => {
  const [categories, setCategories] = useState<AdminBlogCategory[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [newName, setNewName] = useState('');
  const [editing, setEditing] = useState<{ id: string; name: string } | null>(null);
  const [deleting, setDeleting] = useState<AdminBlogCategory | null>(null);

  useEffect(() => {
    blogApi
      .listCategories()
      .then(setCategories)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load categories'))
      .finally(() => setLoading(false));
  }, []);

  /** Runs a change, then reads the list again. Returns whether it worked. */
  const change = async (action: () => Promise<unknown>): Promise<boolean> => {
    setBusy(true);
    setError('');
    try {
      await action();
      setCategories(await blogApi.listCategories());
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the change');
      return false;
    } finally {
      setBusy(false);
    }
  };

  const add = async (event: React.FormEvent) => {
    event.preventDefault();
    if (await change(() => blogApi.createCategory(newName))) setNewName('');
  };

  const rename = async (event: React.FormEvent) => {
    event.preventDefault();
    if (editing && (await change(() => blogApi.renameCategory(editing.id, editing.name)))) setEditing(null);
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    const { id } = deleting;
    setDeleting(null);
    await change(() => blogApi.removeCategory(id));
  };

  return (
    <AdminLayout title="Blog Categories">
      <Link to="/admin/blog" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900">
        <ArrowLeft className="h-4 w-4" />
        All posts
      </Link>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-extrabold tracking-tight text-slate-900">Blog categories</h2>
        <p className="mt-1 text-xs text-slate-500">
          Visitors can filter the blog by category. A category shows there once it has a published post.
        </p>
        <form onSubmit={(event) => void add(event)} className="mt-4 flex flex-col gap-2 sm:flex-row">
          <input
            aria-label="New category name"
            value={newName}
            maxLength={60}
            onChange={(event) => setNewName(event.target.value)}
            placeholder="For example: Estimation"
            className={fieldClass}
          />
          <button type="submit" disabled={busy || !newName.trim()} className={`${adminButtonClass.primary} disabled:opacity-60`}>
            <Plus className="h-4 w-4" />
            <span>Add category</span>
          </button>
        </form>
        {error && <p role="alert" className="mt-3 text-sm font-semibold text-rose-600">{error}</p>}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {categories.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            {loading ? 'Loading categories...' : 'No categories yet. Add the first one above.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {categories.map((category) => (
              <li key={category.id} className="px-5 py-4">
                {editing?.id === category.id ? (
                  <form onSubmit={(event) => void rename(event)} className="flex flex-col gap-2 sm:flex-row">
                    <input
                      autoFocus
                      aria-label={`New name for ${category.name}`}
                      value={editing.name}
                      maxLength={60}
                      onChange={(event) => setEditing({ id: category.id, name: event.target.value })}
                      className={fieldClass}
                    />
                    <button type="submit" disabled={busy || !editing.name.trim()} className={`${adminButtonClass.primary} disabled:opacity-60`}>
                      Save
                    </button>
                    <button type="button" onClick={() => setEditing(null)} className={adminButtonClass.secondary}>
                      Cancel
                    </button>
                  </form>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="break-words text-sm font-bold text-slate-900">{category.name}</p>
                      <p className="mt-0.5 text-xs text-slate-500">{postCount(category.posts)}</p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setEditing({ id: category.id, name: category.name })}
                        className={adminButtonClass.secondary}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Rename</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleting(category)}
                        aria-label={`Delete ${category.name}`}
                        className={`${adminButtonClass.secondary} text-rose-600`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                )}
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmModal
        isOpen={Boolean(deleting)}
        title="Delete this category?"
        message={`"${deleting?.name ?? ''}" will be removed. Its ${postCount(deleting?.posts ?? 0)} will stay on the blog without a category.`}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </AdminLayout>
  );
};

export default AdminBlogCategoriesPage;
