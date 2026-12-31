import React, { useState } from 'react';
import { Loader2, RotateCcw, Trash2 } from 'lucide-react';
import ConfirmModal from './ConfirmModal';
import { productApi, type TrashedProduct } from '../../services/productApi';

interface ProductTrashPanelProps {
  products: TrashedProduct[];
  loadError: string;
  /** Reload the trash and the catalogue after a restore or a permanent delete. */
  onChanged: () => Promise<void>;
}

const STATUS_LABELS: Record<string, string> = { active: 'Active', inactive: 'Inactive', draft: 'Draft' };

export const ProductTrashPanel: React.FC<ProductTrashPanelProps> = ({ products, loadError, onChanged }) => {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<TrashedProduct | null>(null);

  const selected = products.filter((p) => selectedIds.includes(p.id)).map((p) => p.id);
  const allSelected = products.length > 0 && selected.length === products.length;

  const run = async (action: () => Promise<{ success: boolean; error?: string }>, successText: string) => {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await action();
      if (result.success) {
        setSelectedIds([]);
        await onChanged();
      }
      setFeedback(
        result.success
          ? { type: 'success', text: successText }
          : { type: 'error', text: result.error || 'Something went wrong. Please try again.' },
      );
    } catch {
      setFeedback({ type: 'error', text: 'Could not reach the server. Please try again.' });
    } finally {
      setBusy(false);
    }
  };

  const restore = (ids: string[], text: string) => void run(() => productApi.restore(ids), text);

  const confirmDeleteForever = () => {
    if (!deleteTarget) return;
    const { id, name } = deleteTarget;
    setDeleteTarget(null);
    void run(() => productApi.removeForever(id), `"${name}" deleted permanently.`);
  };

  return (
    <div className="space-y-4">
      {(feedback || loadError) && (
        <div
          role="status"
          className={`rounded-2xl border px-4 py-3 text-xs font-bold ${
            feedback?.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback?.text || loadError}
        </div>
      )}

      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-extrabold text-slate-900">Trash</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Hidden from your store. Restoring puts a product back with the status it had before.
            </p>
          </div>
          {products.length > 0 && (
            <div className="flex items-center gap-3">
              <label className="flex items-center gap-2 text-xs font-bold text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={() => setSelectedIds(allSelected ? [] : products.map((p) => p.id))}
                  className="w-4 h-4 cursor-pointer"
                />
                Select all
              </label>
              <button
                type="button"
                disabled={busy || selected.length === 0}
                onClick={() => restore(selected, `${selected.length} product(s) restored.`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 disabled:opacity-40 text-white text-xs font-extrabold cursor-pointer"
              >
                {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <RotateCcw className="w-3.5 h-3.5" />}
                Restore selected ({selected.length})
              </button>
            </div>
          )}
        </div>

        {products.length === 0 ? (
          <p className="py-12 text-center text-xs text-slate-400 font-medium">
            {loadError ? 'Trash is not available right now.' : 'Trash is empty.'}
          </p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {products.map((product) => (
              <li key={product.id} className="px-5 py-3.5 flex flex-wrap items-center gap-3">
                <input
                  type="checkbox"
                  checked={selectedIds.includes(product.id)}
                  onChange={() =>
                    setSelectedIds((prev) =>
                      prev.includes(product.id) ? prev.filter((id) => id !== product.id) : [...prev, product.id],
                    )
                  }
                  className="w-4 h-4 cursor-pointer"
                  aria-label={`Select ${product.name}`}
                />
                <div className="w-12 h-12 rounded-xl bg-slate-100 border border-slate-200 overflow-hidden shrink-0">
                  {product.images[0] && (
                    <img src={product.images[0]} alt="" className="w-full h-full object-cover" />
                  )}
                </div>
                <div className="min-w-0 flex-1 basis-40">
                  <p className="text-xs font-extrabold text-slate-900 break-words">{product.name}</p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    Was {STATUS_LABELS[product.statusBeforeTrash || ''] || 'Active'}
                    {product.trashedAt && ` · Trashed ${new Date(product.trashedAt).toLocaleDateString()}`}
                  </p>
                </div>
                <div className="flex items-center gap-2 ml-auto">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => restore([product.id], `"${product.name}" restored.`)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 disabled:opacity-40 text-emerald-800 text-xs font-bold cursor-pointer"
                    aria-label={`Restore ${product.name}`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Restore
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => setDeleteTarget(product)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-50 hover:bg-rose-100 disabled:opacity-40 text-rose-700 text-xs font-bold cursor-pointer"
                    aria-label={`Delete ${product.name} forever`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete forever
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmModal
        isOpen={!!deleteTarget}
        title="Delete forever?"
        message={`"${deleteTarget?.name}" will be erased and cannot be restored.`}
        confirmText="Delete forever"
        onConfirm={confirmDeleteForever}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};

export default ProductTrashPanel;
