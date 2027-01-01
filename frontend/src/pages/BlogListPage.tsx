import React, { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import BlogLayout from '../components/blog/BlogLayout';
import BlogPostItem, { BLOG_LIST_CLASSES } from '../components/blog/BlogPostItem';
import BlogViewToggle, { readStoredBlogView, storeBlogView, type BlogView } from '../components/blog/BlogViewToggle';
import { blogApi, type BlogCategory, type BlogPostSummary } from '../services/blogApi';

/** Categories that have a published post, by name. */
const categoriesOf = (posts: BlogPostSummary[]): BlogCategory[] =>
  [...new Map(posts.flatMap(({ category }) => (category ? [[category.id, category] as const] : []))).values()].sort((a, b) =>
    a.name.localeCompare(b.name),
  );

const chipClass = (active: boolean) =>
  `inline-flex h-10 items-center rounded-full border px-4 text-sm font-bold transition-colors ${
    active ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 text-slate-700 hover:border-slate-400'
  }`;

export const BlogListPage: React.FC = () => {
  const [posts, setPosts] = useState<BlogPostSummary[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [view, setView] = useState<BlogView>(readStoredBlogView);

  const changeView = (next: BlogView) => {
    setView(next);
    storeBlogView(next);
  };

  useEffect(() => {
    blogApi.listPublished().then(setPosts).catch(() => setFailed(true));
  }, []);

  const [searchParams] = useSearchParams();
  const categories = categoriesOf(posts ?? []);
  // An address with an unknown or emptied category shows every post.
  const selected = categories.find((category) => category.slug === searchParams.get('category'));
  const visible = selected ? posts?.filter((post) => post.category?.id === selected.id) : posts;

  return (
    <BlogLayout>
      <Helmet>
        <title>Blog | Civil DigitalStore</title>
        <meta name="description" content="Guides on estimation, bar bending schedules and civil engineering tools from Civil DigitalStore." />
        <link rel="canonical" href={`${window.location.origin}/blog`} />
      </Helmet>
      <div className="mx-auto max-w-5xl px-4 py-10 md:py-14">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-extrabold tracking-tight">Blog</h1>
          {Boolean(posts?.length) && <BlogViewToggle value={view} onChange={changeView} />}
        </div>
        {categories.length > 0 && (
          <nav aria-label="Blog categories" className="mt-5 flex flex-wrap gap-2">
            <Link to="/blog" aria-current={selected ? undefined : 'page'} className={chipClass(!selected)}>All</Link>
            {categories.map((category) => (
              <Link
                key={category.id}
                to={`/blog?category=${category.slug}`}
                aria-current={category === selected ? 'page' : undefined}
                className={chipClass(category === selected)}
              >
                {category.name}
              </Link>
            ))}
          </nav>
        )}
        {failed && <p className="mt-8 text-slate-600">We couldn't load the posts. Please refresh the page.</p>}
        {!failed && !posts && <p role="status" className="mt-8 text-slate-500">Loading posts...</p>}
        {posts?.length === 0 && <p className="mt-8 text-slate-600">No posts yet.</p>}
        {Boolean(posts?.length) && (
          <ul className={`mt-8 ${BLOG_LIST_CLASSES[view]}`}>
            {visible?.map((post) => <BlogPostItem key={post.id} post={post} view={view} />)}
          </ul>
        )}
      </div>
    </BlogLayout>
  );
};

export default BlogListPage;
