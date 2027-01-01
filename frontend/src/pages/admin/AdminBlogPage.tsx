import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ExternalLink, Pencil, Plus, Sparkles, Tags, Trash2 } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminPageToolbar, { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import ConfirmModal from '../../components/admin/ConfirmModal';
import { blogApi, type BlogPostSummary } from '../../services/blogApi';
import { formatBlogDate } from '../../utils/blogDate';

export const AdminBlogPage: React.FC = () => {
  const [posts, setPosts] = useState<BlogPostSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [deleting, setDeleting] = useState<BlogPostSummary | null>(null);

  const load = async () => {
    try {
      setPosts(await blogApi.listAll());
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not load posts');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const confirmDelete = async () => {
    if (!deleting) return;
    const { id } = deleting;
    setDeleting(null);
    try {
      await blogApi.remove(id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not delete the post');
    }
  };

  const query = search.trim().toLowerCase();
  const visible = posts.filter((post) => post.title.toLowerCase().includes(query));

  return (
    <AdminLayout title="Blog Posts">
      <AdminPageToolbar
        title="Blog posts"
        description="Write posts for the store's blog. Drafts are only visible to admins."
        count={posts.length}
        countLabel="posts"
        searchValue={search}
        onSearchChange={setSearch}
        searchPlaceholder="Search by title"
        actions={
          <>
            <Link to="/admin/blog/categories" className={adminButtonClass.secondary}>
              <Tags className="h-4 w-4" />
              <span>Categories</span>
            </Link>
            <Link to="/admin/blog/auto" className={adminButtonClass.secondary}>
              <Sparkles className="h-4 w-4" />
              <span>Auto posts</span>
            </Link>
            <Link to="/admin/blog/new" className={adminButtonClass.primary}>
              <Plus className="h-4 w-4" />
              <span>New post</span>
            </Link>
          </>
        }
      />

      {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}

      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        {visible.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-slate-500">
            {loading ? 'Loading posts...' : posts.length === 0 ? 'No posts yet. Use New post to write the first one.' : 'No posts match your search.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {visible.map((post) => (
              <li key={post.id} className="flex flex-col gap-3 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <Link to={`/admin/blog/${post.id}/edit`} className="text-sm font-bold text-slate-900 hover:text-[#B45309]">
                    {post.title}
                  </Link>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span
                      className={`rounded-full px-2 py-0.5 font-bold ${
                        post.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {post.status === 'published' ? 'Published' : 'Draft'}
                    </span>
                    {post.category && (
                      <span className="rounded-full bg-amber-50 px-2 py-0.5 font-bold text-amber-800">{post.category.name}</span>
                    )}
                    <span>
                      {post.status === 'published' && post.publishedAt
                        ? formatBlogDate(post.publishedAt)
                        : `Edited ${formatBlogDate(post.updatedAt)}`}
                    </span>
                    <span className="break-all">/blog/{post.slug}</span>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <Link to={`/admin/blog/${post.id}/edit`} className={adminButtonClass.secondary}>
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </Link>
                  <a href={`/blog/${post.slug}`} target="_blank" rel="noreferrer" className={adminButtonClass.secondary}>
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>{post.status === 'published' ? 'View' : 'Preview'}</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setDeleting(post)}
                    aria-label={`Delete ${post.title}`}
                    className={`${adminButtonClass.secondary} text-rose-600`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ConfirmModal
        isOpen={Boolean(deleting)}
        title="Delete this post?"
        message={`"${deleting?.title ?? ''}" will be removed permanently.`}
        onConfirm={() => void confirmDelete()}
        onCancel={() => setDeleting(null)}
      />
    </AdminLayout>
  );
};

export default AdminBlogPage;
