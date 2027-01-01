import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, ExternalLink } from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import BlogCategoryField from '../../components/admin/BlogCategoryField';
import { RichTextEditor } from '../../components/admin/RichTextEditor';
import BlogContentStyles from '../../components/blog/BlogContentStyles';
import { blogApi, type BlogPost, type BlogPostInput, type BlogPostStatus } from '../../services/blogApi';
import { slugify } from '../../utils/slugify';

const emptyForm: BlogPostInput = {
  title: '',
  slug: '',
  excerpt: '',
  content: '',
  coverImage: '',
  categoryId: '',
  seoTitle: '',
  seoDescription: '',
  status: 'draft',
};

const toForm = (post: BlogPost): BlogPostInput => ({
  title: post.title,
  slug: post.slug,
  excerpt: post.excerpt,
  content: post.content,
  coverImage: post.coverImage,
  categoryId: post.category?.id ?? '',
  seoTitle: post.seoTitle,
  seoDescription: post.seoDescription,
  status: post.status,
});

const fieldClass =
  'w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#F5A000]/30';
const labelClass = 'text-xs font-bold text-slate-700';
const cardClass = 'space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm';

const BlogEditorForm: React.FC<{ postId?: string }> = ({ postId }) => {
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState<BlogPostInput>(emptyForm);
  const [slugEdited, setSlugEdited] = useState(Boolean(postId));
  const [loading, setLoading] = useState(Boolean(postId));
  const [loadFailed, setLoadFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  // Saving a new post moves to its edit page, which shows the message passed along.
  const [notice, setNotice] = useState<string>(location.state?.notice ?? '');

  useEffect(() => {
    if (!postId) return;
    let cancelled = false;
    blogApi
      .getById(postId)
      .then((post) => {
        if (!cancelled) setForm(toForm(post));
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadFailed(true);
        setError(err instanceof Error ? err.message : 'Could not load the post');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [postId]);

  const set = (changes: Partial<BlogPostInput>) => {
    setNotice('');
    setForm((current) => ({ ...current, ...changes }));
  };

  const save = async (status: BlogPostStatus) => {
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const input = { ...form, status };
      const saved = postId ? await blogApi.update(postId, input) : await blogApi.create(input);
      const message = status === 'published' ? 'Post is live on the blog.' : 'Draft saved.';
      if (!postId) {
        navigate(`/admin/blog/${saved.id}/edit`, { replace: true, state: { notice: message } });
        return;
      }
      setForm(toForm(saved));
      setNotice(message);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the post');
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <p className="text-sm text-slate-500">Loading post...</p>;
  if (loadFailed) return <p className="text-sm font-semibold text-rose-600">{error}</p>;

  const published = form.status === 'published';

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link to="/admin/blog" className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-600 hover:text-slate-900">
          <ArrowLeft className="h-4 w-4" />
          All posts
        </Link>
        <div className="flex flex-wrap items-center gap-2">
          {postId && (
            <a href={`/blog/${form.slug}`} target="_blank" rel="noreferrer" className={adminButtonClass.secondary}>
              <ExternalLink className="h-3.5 w-3.5" />
              <span>{published ? 'View' : 'Preview'}</span>
            </a>
          )}
          <button type="button" disabled={saving} onClick={() => void save('draft')} className={`${adminButtonClass.secondary} disabled:opacity-60`}>
            {published ? 'Unpublish' : 'Save draft'}
          </button>
          <button type="button" disabled={saving} onClick={() => void save('published')} className={`${adminButtonClass.primary} disabled:opacity-60`}>
            {saving ? 'Saving...' : published ? 'Update post' : 'Publish'}
          </button>
        </div>
      </div>

      <div role="status">
        {error && <p className="text-sm font-semibold text-rose-600">{error}</p>}
        {notice && <p className="text-sm font-semibold text-emerald-700">{notice}</p>}
      </div>

      <section className={cardClass}>
        <label className="block space-y-1.5">
          <span className={labelClass}>Title</span>
          <input
            value={form.title}
            maxLength={200}
            onChange={(event) => {
              const title = event.target.value;
              set(slugEdited ? { title } : { title, slug: slugify(title) });
            }}
            className={`${fieldClass} text-base font-bold`}
          />
        </label>
        <label className="block space-y-1.5">
          <span className={labelClass}>Page address</span>
          <span className="flex items-center gap-2 text-sm text-slate-500">
            /blog/
            <input
              value={form.slug}
              maxLength={200}
              onChange={(event) => {
                setSlugEdited(true);
                set({ slug: event.target.value });
              }}
              className={fieldClass}
            />
          </span>
        </label>
        <BlogCategoryField
          value={form.categoryId}
          onChange={(categoryId) => set({ categoryId })}
          fieldClass={fieldClass}
          labelClass={labelClass}
        />
        <label className="block space-y-1.5">
          <span className={labelClass}>Short summary</span>
          <textarea
            value={form.excerpt}
            maxLength={500}
            rows={2}
            onChange={(event) => set({ excerpt: event.target.value })}
            placeholder="Shown on the blog page under the title"
            className={fieldClass}
          />
        </label>
        <label className="block space-y-1.5">
          <span className={labelClass}>Cover image link (optional)</span>
          <input
            value={form.coverImage}
            onChange={(event) => set({ coverImage: event.target.value })}
            placeholder="https://..."
            className={fieldClass}
          />
        </label>
        {form.coverImage.trim() && (
          <img src={form.coverImage.trim()} alt="Cover preview" className="max-h-56 rounded-xl border border-slate-200 object-contain" />
        )}
      </section>

      <section className={cardClass}>
        <BlogContentStyles />
        <div className="blog-copy-editor">
          <RichTextEditor
            label="Post"
            value={form.content}
            onChange={(content) => set({ content })}
            editorHeight="min-h-[320px] max-h-[640px]"
          />
        </div>
      </section>

      <section className={cardClass}>
        <h2 className="text-sm font-extrabold text-slate-900">Google search preview text (optional)</h2>
        <label className="block space-y-1.5">
          <span className={labelClass}>Search title</span>
          <input
            value={form.seoTitle}
            maxLength={200}
            onChange={(event) => set({ seoTitle: event.target.value })}
            placeholder="Uses the post title if empty"
            className={fieldClass}
          />
        </label>
        <label className="block space-y-1.5">
          <span className={labelClass}>Search description</span>
          <textarea
            value={form.seoDescription}
            maxLength={500}
            rows={2}
            onChange={(event) => set({ seoDescription: event.target.value })}
            placeholder="Uses the short summary if empty"
            className={fieldClass}
          />
        </label>
      </section>
    </div>
  );
};

export const AdminBlogEditorPage: React.FC = () => {
  const { id } = useParams<{ id?: string }>();
  return (
    <AdminLayout title={id ? 'Edit Post' : 'New Post'}>
      <BlogEditorForm key={id ?? 'new'} postId={id} />
    </AdminLayout>
  );
};

export default AdminBlogEditorPage;
