import React, { useEffect, useRef, useState } from 'react';
import { Pencil } from 'lucide-react';
import { adminButtonClass } from './AdminPageToolbar';

interface EditableNameProps {
  label: string;
  name: string;
  slug: string;
  heading?: boolean;
  /** Rejects with the message to show when the name cannot be saved. */
  onSave: (name: string) => Promise<void>;
}

/** A brand or category name with an Edit button that turns it into a text box. */
export const EditableName: React.FC<EditableNameProps> = ({ label, name, slug, heading = false, onSave }) => {
  const [draft, setDraft] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const editing = draft !== null;

  useEffect(() => {
    if (editing) inputRef.current?.select();
  }, [editing]);

  const close = () => {
    setDraft(null);
    setError('');
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    const next = (draft ?? '').trim();
    if (!next || saving) return;
    if (next === name) {
      close();
      return;
    }
    setSaving(true);
    setError('');
    try {
      await onSave(next);
      close();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the name');
    } finally {
      setSaving(false);
    }
  };

  if (draft !== null) {
    return (
      <form onSubmit={(event) => void save(event)} className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <input
            ref={inputRef}
            autoFocus
            aria-label={label}
            value={draft}
            maxLength={100}
            disabled={saving}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape' && !saving) close();
            }}
            className="h-10 w-full rounded-xl border border-slate-300 bg-white px-3 text-sm font-semibold text-slate-900 sm:w-72"
          />
          <button type="submit" disabled={saving || !draft.trim()} className={`${adminButtonClass.primary} disabled:opacity-50`}>
            {saving ? 'Saving...' : 'Save'}
          </button>
          <button type="button" disabled={saving} onClick={close} className={adminButtonClass.secondary}>
            Cancel
          </button>
        </div>
        <p className="mt-1.5 text-xs text-slate-500">
          Products using this name are updated too. The page address <span className="font-mono">/{slug}</span> stays the same.
        </p>
        {error && <p role="alert" className="mt-1 text-sm font-semibold text-rose-600">{error}</p>}
      </form>
    );
  }

  return (
    <div className="min-w-0">
      <div className="flex items-center gap-2">
        {heading ? (
          <h3 className="break-words text-base font-extrabold text-slate-900">{name}</h3>
        ) : (
          <p className="break-words text-sm font-bold text-slate-800">{name}</p>
        )}
        <button
          type="button"
          onClick={() => setDraft(name)}
          aria-label={`Edit name of ${name}`}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-xs font-bold text-blue-700 hover:bg-blue-50"
        >
          <Pencil className="h-3.5 w-3.5" />
          Edit
        </button>
      </div>
      <p className="text-xs font-mono text-slate-400">/{slug}</p>
    </div>
  );
};

export default EditableName;
