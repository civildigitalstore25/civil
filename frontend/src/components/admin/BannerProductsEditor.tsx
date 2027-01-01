import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Plus, X } from 'lucide-react';
import { useProducts } from '../../context/ProductContext';
import { bannerProductsApi, type BannerPick } from '../../services/bannerProductsApi';
import { fetchTopProductSlugs } from '../../services/topProductsApi';
import { lowestPriceOf } from '../../hooks/useQuickBuy';
import { BANNER_SIZE, bestSellerEntries, canShowInBanner, rupees } from '../home/homeKit';
import { adminButtonClass } from './AdminPageToolbar';

const MAX_LABEL_LENGTH = 40;
const MAX_RESULTS = 8;

const iconButtonClass =
  'flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 disabled:cursor-default disabled:opacity-30';

/** Chooses the products in the yellow "What are you working on?" banner at the top of the home page. */
export const BannerProductsEditor: React.FC = () => {
  const { products } = useProducts();
  const [picks, setPicks] = useState<BannerPick[]>([]);
  const [topSlugs, setTopSlugs] = useState<string[]>([]);
  const [manual, setManual] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [search, setSearch] = useState('');
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  useEffect(() => {
    let ignore = false;
    Promise.all([bannerProductsApi.get(), fetchTopProductSlugs()])
      .then(([saved, slugs]) => {
        if (ignore) return;
        setPicks(saved);
        setManual(saved.length > 0);
        setTopSlugs(slugs);
        setLoaded(true);
      })
      .catch((err) => {
        if (!ignore) setMessage({ text: err instanceof Error ? err.message : 'Could not load the banner products', isError: true });
      });
    return () => {
      ignore = true;
    };
  }, []);

  const automatic = useMemo(() => bestSellerEntries(products, topSlugs), [products, topSlugs]);

  const results = useMemo(() => {
    const words = search.toLowerCase().split(/\s+/).filter(Boolean);
    if (words.length === 0) return [];
    return products
      .filter((product) => canShowInBanner(product) && !picks.some((pick) => pick.productId === product.id))
      .filter((product) => words.every((word) => product.name.toLowerCase().includes(word)))
      .slice(0, MAX_RESULTS);
  }, [products, picks, search]);

  const change = (next: BannerPick[]) => {
    setPicks(next);
    setMessage(null);
  };

  const chooseManual = () => {
    setManual(true);
    setMessage(null);
    // Start from what the banner shows now, so changing one product is quick.
    if (picks.length === 0) setPicks(automatic.map(({ product, job }) => ({ productId: product.id, label: job })));
  };

  const move = (index: number, step: 1 | -1) => {
    const next = [...picks];
    [next[index], next[index + step]] = [next[index + step], next[index]];
    change(next);
  };

  const save = async () => {
    if (manual && picks.length === 0) {
      setMessage({ text: 'Add at least one product, or choose Best sellers.', isError: true });
      return;
    }
    setSaving(true);
    setMessage(null);
    try {
      const saved = await bannerProductsApi.save(manual ? picks : []);
      if (manual) setPicks(saved);
      setMessage({ text: 'Saved. Refresh the home page to see it.', isError: false });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Could not save', isError: true });
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <div>
        <h2 className="text-lg font-extrabold text-slate-900">Products in the yellow banner</h2>
        <p className="mt-1 text-sm text-slate-500">
          The "What are you working on?" banner at the top of the home page shows up to {BANNER_SIZE} products.
        </p>
      </div>

      {loaded && (
        <>
          <fieldset className="grid gap-2 sm:grid-cols-2">
            <legend className="sr-only">Which products to show</legend>
            {[
              { value: false, title: 'Best sellers', hint: 'The order updates by itself as you sell.', pick: () => { setManual(false); setMessage(null); } },
              { value: true, title: 'I choose the products', hint: 'You pick the products, order and button text.', pick: chooseManual },
            ].map((option) => (
              <label
                key={option.title}
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3 ${manual === option.value ? 'border-[#F5A000] bg-[#FFF8EE]' : 'border-slate-200'}`}
              >
                <input
                  type="radio"
                  name="banner-products-mode"
                  checked={manual === option.value}
                  onChange={option.pick}
                  className="mt-0.5 h-4 w-4 accent-[#F5A000]"
                />
                <span>
                  <span className="block text-sm font-bold text-slate-900">{option.title}</span>
                  <span className="block text-xs text-slate-500">{option.hint}</span>
                </span>
              </label>
            ))}
          </fieldset>

          {!manual && (
            <ol className="grid gap-2 sm:grid-cols-2">
              {automatic.map(({ product, job, price }, index) => (
                <li key={product.id} className="flex items-center gap-3 rounded-xl border border-slate-200 p-2">
                  <span className="w-4 text-center text-xs font-bold text-slate-400">{index + 1}</span>
                  <img src={product.images[0]} alt="" className="h-11 w-11 rounded-lg bg-slate-50 object-contain" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold text-slate-900">{product.name}</span>
                    <span className="block truncate text-xs text-slate-500">{job}</span>
                  </span>
                  <span className="text-sm font-bold text-slate-900">{rupees(price)}</span>
                </li>
              ))}
            </ol>
          )}

          {manual && (
            <div className="space-y-3">
              <ol className="space-y-2">
                {picks.map((pick, index) => {
                  const product = products.find((item) => item.id === pick.productId);
                  const name = product?.name ?? 'Product no longer in the shop';
                  return (
                    <li key={pick.productId} className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-200 p-2 sm:flex-nowrap">
                      <span className="w-4 text-center text-xs font-bold text-slate-400">{index + 1}</span>
                      <img src={product?.images[0]} alt="" className="h-11 w-11 rounded-lg bg-slate-50 object-contain" />
                      <span className="min-w-0 flex-1">
                        <span className="line-clamp-2 text-sm font-bold leading-snug text-slate-900">{name}</span>
                        <span className="block text-xs text-slate-500">
                          {product && canShowInBanner(product) ? (
                            rupees(lowestPriceOf(product))
                          ) : (
                            <span className="font-semibold text-rose-600">Not shown: not on sale, out of stock or has no price</span>
                          )}
                        </span>
                      </span>
                      <input
                        value={pick.label}
                        maxLength={MAX_LABEL_LENGTH}
                        onChange={(event) =>
                          change(picks.map((item, at) => (at === index ? { ...item, label: event.target.value } : item)))
                        }
                        placeholder="Button text (empty = product name)"
                        aria-label={`Button text for ${name}`}
                        className="order-last h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm sm:order-none sm:w-64"
                      />
                      <span className="flex gap-1.5">
                        <button type="button" onClick={() => move(index, -1)} disabled={index === 0} aria-label={`Move ${name} up`} className={iconButtonClass}>
                          <ArrowUp className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => move(index, 1)} disabled={index === picks.length - 1} aria-label={`Move ${name} down`} className={iconButtonClass}>
                          <ArrowDown className="h-4 w-4" />
                        </button>
                        <button type="button" onClick={() => change(picks.filter((_, at) => at !== index))} aria-label={`Remove ${name}`} className={`${iconButtonClass} text-rose-600`}>
                          <X className="h-4 w-4" />
                        </button>
                      </span>
                    </li>
                  );
                })}
              </ol>

              {picks.length < BANNER_SIZE ? (
                <div>
                  <input
                    type="search"
                    value={search}
                    onChange={(event) => setSearch(event.target.value)}
                    placeholder="Search a product to add"
                    aria-label="Search a product to add"
                    className="h-10 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
                  />
                  {search.trim() && (
                    <ul className="mt-2 divide-y divide-slate-100 rounded-xl border border-slate-200">
                      {results.length === 0 && <li className="p-3 text-sm text-slate-500">No product found.</li>}
                      {results.map((product) => (
                        <li key={product.id}>
                          <button
                            type="button"
                            onClick={() => {
                              change([...picks, { productId: product.id, label: '' }]);
                              setSearch('');
                            }}
                            className="flex w-full cursor-pointer items-center gap-3 p-2 text-left hover:bg-slate-50"
                          >
                            <img src={product.images[0]} alt="" className="h-9 w-9 rounded-lg bg-slate-50 object-contain" />
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-900">{product.name}</span>
                            <span className="text-sm font-bold text-slate-900">{rupees(lowestPriceOf(product))}</span>
                            <Plus className="h-4 w-4 text-[#B45309]" aria-hidden="true" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ) : (
                <p className="text-xs text-slate-500">The banner is full. Remove a product to add another.</p>
              )}
            </div>
          )}

          <button type="button" onClick={() => void save()} disabled={saving} className={adminButtonClass.primary}>
            {saving ? 'Saving...' : 'Save banner products'}
          </button>
        </>
      )}

      <p role="status" className={`text-sm font-semibold ${message?.isError ? 'text-rose-600' : 'text-emerald-700'}`}>
        {message?.text}
      </p>
    </section>
  );
};

export default BannerProductsEditor;
