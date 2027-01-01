import React from 'react';
import { LayoutGrid, LayoutList, List, RectangleHorizontal, type LucideIcon } from 'lucide-react';

export type BlogView = 'grid' | 'list' | 'large' | 'compact';

const STORAGE_KEY = 'civil:blog-view';
const DEFAULT_VIEW: BlogView = 'grid';

const OPTIONS: { value: BlogView; label: string; Icon: LucideIcon }[] = [
  { value: 'grid', label: 'Grid', Icon: LayoutGrid },
  { value: 'list', label: 'List', Icon: LayoutList },
  { value: 'large', label: 'Large', Icon: RectangleHorizontal },
  { value: 'compact', label: 'Compact', Icon: List },
];

export const readStoredBlogView = (): BlogView => {
  try {
    const stored = window.localStorage.getItem(STORAGE_KEY);
    return OPTIONS.find((option) => option.value === stored)?.value ?? DEFAULT_VIEW;
  } catch {
    return DEFAULT_VIEW;
  }
};

export const storeBlogView = (view: BlogView): void => {
  try {
    window.localStorage.setItem(STORAGE_KEY, view);
  } catch {
    // Storage can be blocked; the view still changes for this visit.
  }
};

interface BlogViewToggleProps {
  value: BlogView;
  onChange: (view: BlogView) => void;
}

export const BlogViewToggle: React.FC<BlogViewToggleProps> = ({ value, onChange }) => (
  <div role="group" aria-label="Blog layout" className="flex w-full gap-1 rounded-xl border border-slate-200 bg-slate-50 p-1 sm:w-auto">
    {OPTIONS.map(({ value: option, label, Icon }) => (
      <button
        key={option}
        type="button"
        aria-pressed={option === value}
        onClick={() => onChange(option)}
        className={`flex h-10 flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-bold transition-colors sm:flex-none sm:px-3 sm:text-sm ${
          option === value ? 'bg-[#F5A623] text-slate-900 shadow-sm' : 'text-slate-600 hover:bg-white hover:text-slate-900'
        }`}
      >
        <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
        {label}
      </button>
    ))}
  </div>
);

export default BlogViewToggle;
