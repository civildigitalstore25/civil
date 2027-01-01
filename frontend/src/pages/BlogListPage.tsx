import React, { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import BlogLayout from '../components/blog/BlogLayout';
import BlogPostItem, { BLOG_LIST_CLASSES } from '../components/blog/BlogPostItem';
import BlogViewToggle, { readStoredBlogView, storeBlogView, type BlogView } from '../components/blog/BlogViewToggle';
import { blogApi, type BlogPostSummary } from '../services/blogApi';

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
        {failed && <p className="mt-8 text-slate-600">We couldn't load the posts. Please refresh the page.</p>}
        {!failed && !posts && <p role="status" className="mt-8 text-slate-500">Loading posts...</p>}
        {posts?.length === 0 && <p className="mt-8 text-slate-600">No posts yet.</p>}
        {Boolean(posts?.length) && (
          <ul className={`mt-8 ${BLOG_LIST_CLASSES[view]}`}>
            {posts?.map((post) => <BlogPostItem key={post.id} post={post} view={view} />)}
          </ul>
        )}
      </div>
    </BlogLayout>
  );
};

export default BlogListPage;
