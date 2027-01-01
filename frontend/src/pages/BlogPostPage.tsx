import React, { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import { ArrowLeft } from 'lucide-react';
import BlogLayout from '../components/blog/BlogLayout';
import BlogContentStyles from '../components/blog/BlogContentStyles';
import { useContentTranslation } from '../context/LanguageContext';
import { blogApi, type BlogPost } from '../services/blogApi';
import { formatBlogDate } from '../utils/blogDate';

type State = { status: 'loading' | 'missing' | 'error' } | { status: 'found'; post: BlogPost };

const BlogPostView: React.FC<{ slug: string }> = ({ slug }) => {
  useContentTranslation('post', slug);
  const [state, setState] = useState<State>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    blogApi
      .getBySlug(slug)
      .then((post) => {
        if (!cancelled) setState(post ? { status: 'found', post } : { status: 'missing' });
      })
      .catch(() => {
        if (!cancelled) setState({ status: 'error' });
      });
    return () => {
      cancelled = true;
    };
  }, [slug]);

  if (state.status !== 'found') {
    const text = {
      loading: 'Loading post...',
      missing: "This post doesn't exist or is no longer available.",
      error: "We couldn't load this post. Please refresh the page.",
    }[state.status];
    return <p role="status" className="py-10 text-slate-600">{text}</p>;
  }

  const { post } = state;
  const title = post.seoTitle || `${post.title} | Civil DigitalStore`;
  const description = post.seoDescription || post.excerpt;
  const url = `${window.location.origin}/blog/${post.slug}`;

  return (
    <article>
      <Helmet>
        <title>{title}</title>
        <meta name="description" content={description} />
        <link rel="canonical" href={url} />
        {post.status !== 'published' ? <meta name="robots" content="noindex" /> : null}
        <meta property="og:type" content="article" />
        <meta property="og:title" content={title} />
        <meta property="og:description" content={description} />
        <meta property="og:url" content={url} />
        {post.coverImage ? <meta property="og:image" content={post.coverImage} /> : null}
      </Helmet>
      <BlogContentStyles />
      {post.status !== 'published' && (
        <p className="mb-6 rounded-lg bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900">
          Draft preview. Only admins can see this page.
        </p>
      )}
      {post.category && (
        <Link
          to={`/blog?category=${post.category.slug}`}
          className="mb-3 inline-block rounded-full bg-amber-50 px-3 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100"
        >
          {post.category.name}
        </Link>
      )}
      <h1 className="text-3xl font-extrabold leading-tight tracking-tight md:text-4xl">{post.title}</h1>
      {post.publishedAt && <p className="mt-3 text-sm text-slate-500">{formatBlogDate(post.publishedAt)}</p>}
      {post.coverImage && (
        <img src={post.coverImage} alt="" className="mt-6 max-h-[420px] w-full rounded-2xl bg-slate-50 object-contain" />
      )}
      {/* Written by store admins in the admin panel, like product descriptions. */}
      <div className="blog-copy mt-8" dangerouslySetInnerHTML={{ __html: post.content }} />
    </article>
  );
};

export const BlogPostPage: React.FC = () => {
  const { slug = '' } = useParams<{ slug: string }>();
  return (
    <BlogLayout>
      <div className="mx-auto max-w-3xl px-4 py-8 md:py-12">
        <Link to="/blog" className="mb-6 inline-flex items-center gap-1.5 text-sm font-bold text-slate-600 hover:text-[#B45309]">
          <ArrowLeft className="h-4 w-4" />
          All posts
        </Link>
        <BlogPostView key={slug} slug={slug} />
      </div>
    </BlogLayout>
  );
};

export default BlogPostPage;
