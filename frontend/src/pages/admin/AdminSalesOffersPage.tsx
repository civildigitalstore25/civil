import React, { useEffect, useState } from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import { rupees } from '../../components/home/homeKit';
import { useProducts } from '../../context/ProductContext';
import { lowestPriceOf } from '../../hooks/useQuickBuy';
import { salesOffersApi, type OfferResults, type OfferSettings } from '../../services/salesOffersApi';
import { canBeAddOn } from '../../utils/addOn';

const FIELD = 'h-11 rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm';
type NumberKey = 'nextOrderPercent' | 'nextOrderDays' | 'friendPercent' | 'rewardPercent';
type SwitchKey = 'addOnActive' | 'nextOrderActive' | 'referralActive';

const Offer: React.FC<{
  title: string;
  text: string;
  on: boolean;
  onToggle: (on: boolean) => void;
  results?: string;
  children: React.ReactNode;
}> = ({ title, text, on, onToggle, results, children }) => (
  <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
    <label className="flex cursor-pointer items-start justify-between gap-4">
      <span>
        <span className="block text-base font-extrabold text-slate-900">{title}</span>
        <span className="mt-1 block text-sm text-slate-500">{text}</span>
      </span>
      <span className="flex shrink-0 items-center gap-2 text-sm font-bold text-slate-700">
        {on ? 'On' : 'Off'}
        <input type="checkbox" checked={on} onChange={(event) => onToggle(event.target.checked)} aria-label={title} className="h-5 w-5 accent-[#0B7A40]" />
      </span>
    </label>
    <div className={`mt-4 flex flex-wrap gap-4 ${on ? '' : 'opacity-60'}`}>{children}</div>
    {results && <p className="mt-4 border-t border-slate-100 pt-3 text-sm text-slate-600">{results}</p>}
  </section>
);

export const AdminSalesOffersPage: React.FC = () => {
  const { products } = useProducts();
  const [settings, setSettings] = useState<OfferSettings | null>(null);
  const [results, setResults] = useState<OfferResults | null>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let active = true;
    salesOffersApi
      .getSettings()
      .then((loaded) => {
        if (!active) return;
        setSettings(loaded.settings);
        setResults(loaded.results);
      })
      .catch((err: unknown) => {
        if (active) setMessage({ text: err instanceof Error ? err.message : 'Could not load the sales offers.', isError: true });
      });
    return () => {
      active = false;
    };
  }, [attempt]);

  const tryAgain = () => {
    setMessage(null);
    setAttempt((count) => count + 1);
  };

  const change = (next: Partial<OfferSettings>) => {
    setSettings((current) => current && { ...current, ...next });
    setMessage(null);
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!settings) return;
    setSaving(true);
    setMessage(null);
    try {
      const saved = await salesOffersApi.save(settings);
      setSettings(saved.settings);
      setResults(saved.results);
      setMessage({ text: 'Saved. Your store uses this now.', isError: false });
    } catch (err) {
      setMessage({ text: err instanceof Error ? err.message : 'Could not save the sales offers.', isError: true });
    } finally {
      setSaving(false);
    }
  };

  const switchOf = (key: SwitchKey) => ({
    on: settings?.[key] ?? false,
    onToggle: (on: boolean) => change({ [key]: on }),
  });
  const numberField = (key: NumberKey, label: string, max: number) => (
    <label className="block space-y-1.5">
      <span className="block text-sm font-bold text-slate-700">{label}</span>
      <input
        type="number"
        required
        min={1}
        max={max}
        step={1}
        value={settings?.[key] || ''}
        onChange={(event) => change({ [key]: event.target.valueAsNumber || 0 })}
        className={`${FIELD} w-32`}
      />
    </label>
  );

  const choices = products.filter(canBeAddOn).sort((a, b) => a.name.localeCompare(b.name));
  const chosenIsMissing = Boolean(settings?.addOnProductId) && !choices.some((product) => product.id === settings?.addOnProductId);

  return (
    <AdminLayout title="Sales Offers">
      {settings && (
        <form onSubmit={(event) => void save(event)} className="max-w-3xl space-y-5">
          <Offer
            title="Add-on at checkout"
            text="A tick box above the Pay button adds one more product to the order, at its normal price."
            {...switchOf('addOnActive')}
          >
            <label className="block w-full space-y-1.5">
              <span className="block text-sm font-bold text-slate-700">Product to offer</span>
              <select
                value={settings.addOnProductId}
                onChange={(event) => change({ addOnProductId: event.target.value })}
                className={`${FIELD} w-full`}
              >
                <option value="">Automatic: an Excel sheet that is not in the cart</option>
                {chosenIsMissing && <option value={settings.addOnProductId}>Chosen product (not on sale now)</option>}
                {choices.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} ({rupees(lowestPriceOf(product))})
                  </option>
                ))}
              </select>
              <span className="block text-xs text-slate-500">
                Only products with one price are listed. If the customer already has your choice, an Excel sheet is offered instead.
              </span>
            </label>
          </Offer>

          <Offer
            title="Coupon for the next order"
            text="Every paid order gets its own one-use code in the order confirmation email."
            results={results ? `${results.nextGiven} given, ${results.nextUsed} used.` : undefined}
            {...switchOf('nextOrderActive')}
          >
            {numberField('nextOrderPercent', 'Discount (%)', 90)}
            {numberField('nextOrderDays', 'Valid for (days)', 365)}
          </Offer>

          <Offer
            title="Refer a friend"
            text="Customers share a link. The friend gets a discount on a first order, and the customer gets a one-use coupon by email when the friend pays."
            results={
              results
                ? `${results.links} links made, ${results.friendOrders} orders from friends. ${results.rewardsGiven} thank-you coupons given, ${results.rewardsUsed} used.`
                : undefined
            }
            {...switchOf('referralActive')}
          >
            {numberField('friendPercent', 'Friend gets (%)', 90)}
            {numberField('rewardPercent', 'Customer gets (%)', 90)}
          </Offer>

          <p className="text-sm text-slate-500">
            A new discount applies to coupons made from now on. Coupons already sent keep their discount.
          </p>
          <button type="submit" disabled={saving} className={adminButtonClass.primary}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </form>
      )}
      {!settings && !message && <p className="text-sm text-slate-500">Loading...</p>}
      <p role="status" className={`text-sm font-semibold ${message?.isError ? 'text-rose-600' : 'text-emerald-700'}`}>
        {message?.text}
      </p>
      {!settings && message && (
        <button type="button" onClick={tryAgain} className={`${adminButtonClass.primary} mt-4`}>
          Try again
        </button>
      )}
    </AdminLayout>
  );
};

export default AdminSalesOffersPage;
