import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import BlogLayout from '../components/blog/BlogLayout';
import { blogApi, type BlogPostSummary } from '../services/blogApi';
import { formatBlogDate } from '../utils/blogDate';

export const BlogListPage: React.FC = () => {
  const [posts, setPosts] = useState<BlogPostSummary[] | null>(null);
  const [failed, setFailed] = useState(false);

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
        <h1 className="text-3xl font-extrabold tracking-tight">Blog</h1>
        {failed && <p className="mt-8 text-slate-600">We couldn't load the posts. Please refresh the page.</p>}
        {!failed && !posts && <p role="status" className="mt-8 text-slate-500">Loading posts...</p>}
        {posts?.length === 0 && <p className="mt-8 text-slate-600">No posts yet.</p>}
        <ul className="mt-8 divide-y divide-slate-200">
          {posts?.map((post) => (
            <li key={post.id} className="py-7 first:pt-0">
              <Link to={`/blog/${post.slug}`} className="group flex flex-col gap-4 sm:flex-row sm:gap-6">
                {post.coverImage && (
                  <img src={post.coverImage} alt="" loading="lazy" className="h-44 w-full shrink-0 rounded-xl bg-slate-50 object-contain sm:h-32 sm:w-48" />
                )}
                <div className="min-w-0">
                  <h2 className="text-xl font-extrabold leading-snug group-hover:text-[#B45309]">{post.title}</h2>
                  {post.publishedAt && <p className="mt-1 text-sm text-slate-500">{formatBlogDate(post.publishedAt)}</p>}
                  {post.excerpt && <p className="mt-2 leading-relaxed text-slate-600">{post.excerpt}</p>}
                </div>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </BlogLayout>
  );
};

export default BlogListPage;
