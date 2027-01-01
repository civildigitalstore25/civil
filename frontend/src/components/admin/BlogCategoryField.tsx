import React, { useEffect, useState } from 'react';
import { Plus } from 'lucide-react';
import { blogApi, type BlogCategory } from '../../services/blogApi';
import { adminButtonClass } from './AdminPageToolbar';

interface BlogCategoryFieldProps {
  /** Category id, or '' for none. */
  value: string;
  onChange: (categoryId: string) => void;
  fieldClass: string;
  labelClass: string;
}

/** Picks a post's category, and can add a new one without leaving the post. */
export const BlogCategoryField: React.FC<BlogCategoryFieldProps> = ({ value, onChange, fieldClass, labelClass }) => {
  const [categories, setCategories] = useState<BlogCategory[]>([]);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    blogApi
      .listCategories()
      .then(setCategories)
      .catch((err) => setError(err instanceof Error ? err.message : 'Could not load categories'));
  }, []);

  const add = async () => {
    if (saving) return;
    setSaving(true);
    setError('');
    try {
      const created = await blogApi.createCategory(name);
      setCategories((current) => [...current, created]);
      onChange(created.id);
      setName('');
      setAdding(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the category');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label htmlFor="blog-category" className={labelClass}>Category (optional)</label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <select id="blog-category" value={value} onChange={(event) => onChange(event.target.value)} className={fieldClass}>
          <option value="">No category</option>
          {categories.map((category) => (
            <option key={category.id} value={category.id}>{category.name}</option>
          ))}
        </select>
        {!adding && (
          <button type="button" onClick={() => setAdding(true)} className={adminButtonClass.secondary}>
            <Plus className="h-4 w-4" />
            <span>New category</span>
          </button>
        )}
      </div>
      {adding && (
        <div className="flex flex-col gap-2 sm:flex-row">
          <input
            autoFocus
            aria-label="New category name"
            value={name}
            maxLength={60}
            onChange={(event) => setName(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                void add();
              }
            }}
            placeholder="For example: Estimation"
            className={fieldClass}
          />
          <button type="button" disabled={saving || !name.trim()} onClick={() => void add()} className={`${adminButtonClass.primary} disabled:opacity-60`}>
            {saving ? 'Adding...' : 'Add'}
          </button>
          <button type="button" onClick={() => { setAdding(false); setError(''); }} className={adminButtonClass.secondary}>
            Cancel
          </button>
        </div>
      )}
      {error && <p role="alert" className="text-xs font-semibold text-rose-600">{error}</p>}
    </div>
  );
};

export default BlogCategoryField;
