import React from 'react';
import { Link } from 'react-router-dom';
import { Helmet } from 'react-helmet-async';
import BlogLayout from '../blog/BlogLayout';

interface PolicyLayoutProps {
  title: string;
  description: string;
  path: string;
  updated: string;
  /** The policy in one or two sentences. */
  summary: React.ReactNode;
  children: React.ReactNode;
}

export const PolicyLayout: React.FC<PolicyLayoutProps> = ({ title, description, path, updated, summary, children }) => (
  <BlogLayout>
    <Helmet>
      <title>{`${title} | Civil DigitalStore`}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={`${window.location.origin}${path}`} />
    </Helmet>
    <div className="mx-auto max-w-3xl px-4 py-10 md:py-14">
      <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-slate-500">
        <Link to="/" className="hover:text-[#B45309]">Home</Link>
        <span aria-hidden="true">/</span>
        <span className="text-slate-900">{title}</span>
      </nav>
      <h1 className="mt-4 text-3xl md:text-4xl font-extrabold tracking-tight">{title}</h1>
      <p className="mt-2 text-sm text-slate-500">Last updated {updated}</p>
      <div className="mt-6 border-l-4 border-[#F5A623] bg-amber-50 px-5 py-4 text-base font-medium leading-relaxed text-slate-900">
        {summary}
      </div>
      <div className="mt-2 text-[15px] leading-relaxed text-slate-700">{children}</div>
    </div>
  </BlogLayout>
);

export const PolicySection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <section className="mt-9 space-y-3">
    <h2 className="text-xl font-extrabold text-slate-900">{title}</h2>
    {children}
  </section>
);

export const PolicyList: React.FC<{ items: React.ReactNode[] }> = ({ items }) => (
  <ul className="list-disc space-y-2 pl-5 marker:text-[#F5A623]">
    {items.map((item, index) => (
      <li key={index}>{item}</li>
    ))}
  </ul>
);

export default PolicyLayout;
