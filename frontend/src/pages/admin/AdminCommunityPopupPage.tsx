import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import AdminLayout from '../../components/admin/AdminLayout';
import { adminButtonClass } from '../../components/admin/AdminPageToolbar';
import CommunityPopupStats from '../../components/admin/CommunityPopupStats';
import CommunityPopupCard from '../../components/common/CommunityPopupCard';
import { communityPopupApi, type CommunityOffer } from '../../services/communityPopupApi';

const ignore = () => undefined;

export const AdminCommunityPopupPage: React.FC = () => {
  const [inviteUrl, setInviteUrl] = useState('');
  const [couponCode, setCouponCode] = useState('');
  const [offer, setOffer] = useState<CommunityOffer | null>(null);
  const [savedCoupon, setSavedCoupon] = useState('');
  const [isActive, setIsActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    let cancelled = false;
    communityPopupApi
      .getSettings()
      .then((settings) => {
        if (cancelled) return;
        setInviteUrl(settings.inviteUrl);
        setCouponCode(settings.couponCode);
        setSavedCoupon(settings.couponCode);
        setOffer(settings.offer);
        setIsActive(settings.isActive);
        setLoading(false);
      })
      .catch((err: unknown) => {
        // Saving stays off: an empty form here could overwrite a saved link.
        if (!cancelled) setError(err instanceof Error ? err.message : 'Could not load the popup settings.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const saved = await communityPopupApi.save({ inviteUrl: inviteUrl.trim(), couponCode: couponCode.trim(), isActive });
      setInviteUrl(saved.inviteUrl);
      setCouponCode(saved.couponCode);
      setSavedCoupon(saved.couponCode);
      setOffer(saved.offer);
      setIsActive(saved.isActive);
      setNotice(saved.isActive ? 'Saved. The popup is on in your store.' : 'Saved. The popup is off.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not save the popup settings.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <AdminLayout title="WhatsApp Popup">
      <CommunityPopupStats />
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <form onSubmit={(event) => void save(event)} className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Join our WhatsApp community</h2>
            <p className="mt-1 text-sm text-slate-500">
              Visitors see this popup after 15 seconds. It shows on every page of the store.
            </p>
          </div>

          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-slate-700">Community invite link</span>
            <input
              value={inviteUrl}
              onChange={(event) => {
                setInviteUrl(event.target.value);
                setNotice('');
              }}
              disabled={loading}
              inputMode="url"
              placeholder="https://chat.whatsapp.com/..."
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm"
            />
            <span className="block text-xs text-slate-500">
              In WhatsApp, open your community, tap Invite members, then copy the link.
            </span>
          </label>

          <label className="block space-y-1.5">
            <span className="text-sm font-bold text-slate-700">Coupon code to show after Join now</span>
            <input
              value={couponCode}
              onChange={(event) => {
                setCouponCode(event.target.value);
                setNotice('');
              }}
              disabled={loading}
              className="h-11 w-full rounded-xl border border-slate-200 bg-slate-50 px-3 text-sm uppercase"
            />
            <span className="block text-xs text-slate-500">
              {savedCoupon && !loading
                ? offer
                  ? `Coupon ${offer.code} gives ${offer.discount} off.`
                  : `Coupon ${savedCoupon} is not active now, so the popup shows no discount. Check it in Coupon Management.`
                : 'Leave this empty to show no discount.'}
            </span>
          </label>
          <Link to="/admin/coupons" className="inline-block text-sm font-bold text-[#B45309] underline underline-offset-4">
            Change the discount or add a coupon
          </Link>

          <label className="flex cursor-pointer items-center gap-3">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(event) => {
                setIsActive(event.target.checked);
                setNotice('');
              }}
              disabled={loading}
              className="h-5 w-5 accent-[#0B7A40]"
            />
            <span className="text-sm font-bold text-slate-700">Show the popup in the store</span>
          </label>

          {error && <p role="alert" className="text-sm font-semibold text-rose-600">{error}</p>}
          {notice && <p role="status" className="text-sm font-semibold text-emerald-700">{notice}</p>}

          <button type="submit" disabled={loading || saving} className={adminButtonClass.primary}>
            {saving ? 'Saving...' : 'Save'}
          </button>
        </form>

        <section>
          <h2 className="mb-3 text-sm font-bold text-slate-700">Preview</h2>
          <div inert className="mx-auto max-w-[27.5rem] space-y-6">
            <CommunityPopupCard step="join" offer={offer} inviteUrl="" onJoin={ignore} onAlreadyJoined={ignore} onClose={ignore} />
            {offer && (
              <CommunityPopupCard step="offer" offer={offer} inviteUrl="" onJoin={ignore} onAlreadyJoined={ignore} onClose={ignore} />
            )}
          </div>
        </section>
      </div>
    </AdminLayout>
  );
};

export default AdminCommunityPopupPage;
