import React from 'react';
import { Link } from 'react-router-dom';
import type { BlogPostSummary } from '../../services/blogApi';
import { formatBlogDate } from '../../utils/blogDate';
import type { BlogView } from './BlogViewToggle';

/** The list that holds the posts, per view. */
export const BLOG_LIST_CLASSES: Record<BlogView, string> = {
  grid: 'grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-3',
  list: 'divide-y divide-slate-200',
  large: 'space-y-8',
  compact: 'divide-y divide-slate-200 border-y border-slate-200',
};

interface ItemClasses {
  link: string;
  image: string;
  body: string;
  title: string;
  excerpt: string;
}

const CARD = 'overflow-hidden rounded-2xl border border-slate-200 transition-shadow hover:shadow-lg';

const ITEM_CLASSES: Record<BlogView, ItemClasses> = {
  grid: {
    link: `flex h-full flex-col ${CARD}`,
    image: 'aspect-square w-full sm:aspect-[4/3]',
    body: 'p-3 sm:p-5',
    title: 'text-sm sm:text-lg',
    excerpt: 'hidden sm:line-clamp-3',
  },
  list: {
    link: 'flex gap-4 py-6 sm:gap-6',
    image: 'h-24 w-24 rounded-xl sm:h-32 sm:w-48',
    body: '',
    title: 'text-base sm:text-xl',
    excerpt: 'line-clamp-2 sm:line-clamp-3',
  },
  large: {
    link: `flex flex-col md:flex-row md:items-center ${CARD}`,
    image: 'aspect-square w-full md:w-1/2',
    body: 'p-5 md:p-10',
    title: 'text-2xl md:text-3xl',
    excerpt: 'block md:text-lg',
  },
  compact: {
    link: 'block py-4',
    image: '',
    body: '',
    title: 'text-base',
    excerpt: '',
  },
};

export const BlogPostItem: React.FC<{ post: BlogPostSummary; view: BlogView }> = ({ post, view }) => {
  const classes = ITEM_CLASSES[view];
  return (
    <li>
      <Link to={`/blog/${post.slug}`} className={`group ${classes.link}`}>
        {classes.image && post.coverImage && (
          <img src={post.coverImage} alt="" loading="lazy" className={`shrink-0 bg-white object-contain ${classes.image}`} />
        )}
        <div className={`min-w-0 ${classes.body}`}>
          {post.category && <p className="mb-1 text-xs font-bold text-[#B45309]">{post.category.name}</p>}
          <h2 className={`font-extrabold leading-snug group-hover:text-[#B45309] ${classes.title}`}>{post.title}</h2>
          {post.publishedAt && (
            <p className="mt-1 shrink-0 text-xs text-slate-500 sm:text-sm">{formatBlogDate(post.publishedAt)}</p>
          )}
          {classes.excerpt && post.excerpt && (
            <p className={`mt-2 leading-relaxed text-slate-600 ${classes.excerpt}`}>{post.excerpt}</p>
          )}
        </div>
      </Link>
    </li>
  );
};

export default BlogPostItem;
