import React, { useEffect, useState } from 'react';
import { Check, Copy, ExternalLink } from 'lucide-react';
import type { Product } from '../../types/product';

/** Store page address of a product, with a button that copies the full link. */
export const AdminProductLink: React.FC<{ product: Product }> = ({ product }) => {
  const [copyState, setCopyState] = useState<'idle' | 'copied' | 'failed'>('idle');

  useEffect(() => {
    if (copyState === 'idle') return;
    const timer = setTimeout(() => setCopyState('idle'), 2000);
    return () => clearTimeout(timer);
  }, [copyState]);

  if (!product.slug) return null;

  const path = `/${product.slug}/`;
  const url = `${window.location.origin}${path}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopyState('copied');
    } catch {
      setCopyState('failed');
    }
  };

  return (
    <div className="flex items-center gap-1.5 mt-1 min-w-0">
      <a
        href={path}
        target="_blank"
        rel="noopener noreferrer"
        title={url}
        aria-label={`Open store page for ${product.name}`}
        className="inline-flex items-center gap-1 min-w-0 text-[11px] font-semibold text-blue-600 hover:underline"
      >
        <span className="truncate">{path}</span>
        <ExternalLink className="w-3 h-3 shrink-0" />
      </a>
      <button
        type="button"
        onClick={() => void handleCopy()}
        title="Copy product link"
        aria-label={`Copy link for ${product.name}`}
        className={`inline-flex items-center gap-1 shrink-0 px-1.5 py-0.5 rounded-md border text-[10px] font-bold transition-colors cursor-pointer ${
          copyState === 'copied'
            ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
            : copyState === 'failed'
            ? 'border-rose-200 bg-rose-50 text-rose-700'
            : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
        }`}
      >
        {copyState === 'copied' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
        <span aria-live="polite">
          {copyState === 'copied' ? 'Copied' : copyState === 'failed' ? 'Copy failed' : 'Copy'}
        </span>
      </button>
    </div>
  );
};

export default AdminProductLink;
