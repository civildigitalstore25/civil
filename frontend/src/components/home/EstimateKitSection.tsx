import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useProducts } from '../../context/ProductContext';
import { useQuickBuy } from '../../hooks/useQuickBuy';
import { KIT_SHEETS, rupees, slabConcrete, withProducts } from './homeKit';

const FIELDS = [
  { key: 'length', label: 'Length', unit: 'm', step: 0.5, max: 100 },
  { key: 'width', label: 'Width', unit: 'm', step: 0.5, max: 100 },
  { key: 'thickness', label: 'Thickness', unit: 'mm', step: 5, max: 1000 },
] as const;

type FieldKey = (typeof FIELDS)[number]['key'];

/** A working slab calculator beside the sheets that do the rest of the estimate. */
export const EstimateKitSection: React.FC = () => {
  const { products } = useProducts();
  const { addOnce, inCart, priceOf } = useQuickBuy();
  const [size, setSize] = useState<Record<FieldKey, string>>({ length: '5', width: '4', thickness: '125' });
  const [skipped, setSkipped] = useState<string[]>([]);

  const sheets = useMemo(() => withProducts(KIT_SHEETS, products), [products]);
  if (sheets.length === 0) return null;

  const value = (key: FieldKey, max: number) => Math.min(Math.max(Number(size[key]) || 0, 0), max);
  const [length, width, thickness] = FIELDS.map((field) => value(field.key, field.max));
  const result = slabConcrete(length, width, thickness);

  const chosen = sheets.filter((entry) => !skipped.includes(entry.slug));
  const toAdd = chosen.filter((entry) => !inCart(entry.product));
  const total = toAdd.reduce((sum, entry) => sum + priceOf(entry.product), 0);

  const toggle = (slug: string) =>
    setSkipped((current) => (current.includes(slug) ? current.filter((item) => item !== slug) : [...current, slug]));

  return (
    <section aria-labelledby="estimate-kit-title" className="w-full bg-[#13264D] text-white">
      <div className="mx-auto grid w-[92%] max-w-[1320px] gap-8 py-10 sm:py-14 lg:grid-cols-2 lg:gap-14 lg:py-16">
        <div className="min-w-0">
          <h2 id="estimate-kit-title" className="font-display! text-[2rem] font-bold leading-none sm:text-5xl">
            Try it: concrete for a slab
          </h2>
          <p className="mt-3 max-w-[48ch] text-sm text-slate-200 sm:text-base">
            Type your slab size. Our Excel sheets take it from there, with steel quantities and rates.
          </p>

          <div className="mt-6 grid grid-cols-3 gap-2.5 sm:gap-4">
            {FIELDS.map((field) => (
              <label key={field.key} className="block text-sm font-semibold">
                {field.label} ({field.unit})
                <input
                  type="number"
                  inputMode="decimal"
                  min={0}
                  max={field.max}
                  step={field.step}
                  value={size[field.key]}
                  onChange={(event) => setSize((current) => ({ ...current, [field.key]: event.target.value }))}
                  className="mt-1.5 h-14 w-full rounded-lg bg-white px-3 text-xl font-bold text-[#0D1B2A] outline-none focus-visible:ring-4 focus-visible:ring-[#FFB81C]"
                />
              </label>
            ))}
          </div>

          <div aria-live="polite" className="mt-6">
            <p className="font-display! text-5xl font-extrabold leading-none text-[#FFB81C] sm:text-7xl">
              {result.cementBags.toLocaleString('en-IN')} bags of cement
            </p>
            <dl className="mt-5 grid grid-cols-3 gap-3 text-sm">
              {[
                ['Concrete', `${result.volume.toFixed(2)} m³`],
                ['Sand', `${result.sandCft.toLocaleString('en-IN')} cu ft`],
                ['Aggregate', `${result.aggregateCft.toLocaleString('en-IN')} cu ft`],
              ].map(([label, amount]) => (
                <div key={label}>
                  <dt className="text-slate-300">{label}</dt>
                  <dd className="text-lg font-bold sm:text-2xl">{amount}</dd>
                </div>
              ))}
            </dl>
            <p className="mt-4 text-xs text-slate-300 sm:text-sm">
              M20 nominal mix 1 : 1.5 : 3, 50 kg bags, no wastage added. A guide, not a structural design.
            </p>
          </div>
        </div>

        <div className="min-w-0 self-start rounded-2xl bg-white p-4 text-[#0D1B2A] sm:p-7">
          <h3 className="font-display! text-2xl font-bold leading-tight sm:text-3xl">Estimate footings, columns and slabs</h3>
          <p className="mt-1 text-sm text-slate-600 sm:text-base">Untick the sheets you don't need.</p>
          <ul className="mt-3 divide-y divide-slate-200">
            {sheets.map((entry) => {
              const added = inCart(entry.product);
              return (
                <li key={entry.slug} className="flex items-center gap-3">
                  <label className="flex min-h-12 min-w-0 flex-1 cursor-pointer items-center gap-3 py-2 font-semibold">
                    <input
                      type="checkbox"
                      checked={added || !skipped.includes(entry.slug)}
                      disabled={added}
                      onChange={() => toggle(entry.slug)}
                      className="h-5 w-5 shrink-0 accent-[#0D1B2A]"
                    />
                    <span className="min-w-0 text-sm sm:text-base">{entry.label}</span>
                  </label>
                  <Link
                    to={`/${entry.product.slug}/`}
                    aria-label={`See ${entry.product.name}`}
                    className="text-sm text-slate-600 underline underline-offset-2 hover:text-[#0D1B2A]"
                  >
                    See it
                  </Link>
                  <span className="w-16 shrink-0 text-right text-sm font-bold sm:text-base">
                    {added ? 'In cart' : rupees(priceOf(entry.product))}
                  </span>
                </li>
              );
            })}
          </ul>
          {toAdd.length > 0 ? (
            <button
              type="button"
              onClick={() => addOnce(toAdd.map((entry) => entry.product))}
              className="mt-4 h-14 w-full cursor-pointer rounded-lg bg-[#FFB81C] text-base font-bold transition-colors hover:bg-[#F5A623] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#0D1B2A] sm:text-lg"
            >
              Add {toAdd.length} {toAdd.length === 1 ? 'sheet' : 'sheets'} to cart, {rupees(total)}
            </button>
          ) : chosen.length > 0 ? (
            <Link
              to="/cart"
              className="mt-4 flex h-14 w-full items-center justify-center rounded-lg bg-[#0D1B2A] text-base font-bold text-white hover:bg-[#1B2D50] sm:text-lg"
            >
              View cart
            </Link>
          ) : (
            <p className="mt-4 flex h-14 items-center text-sm text-slate-600">Tick a sheet to add it to your cart.</p>
          )}
        </div>
      </div>
    </section>
  );
};

export default EstimateKitSection;
