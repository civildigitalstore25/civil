import React, { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { AlertCircle, CheckCircle2 } from 'lucide-react';
import AnnouncementBar from '../../components/layout/AnnouncementBar';
import Header from '../../components/layout/Header';
import Navbar from '../../components/layout/Navbar';
import Footer from '../../components/layout/Footer';
import { orderService } from '../../services/orderService';
import { useAuth } from '../../hooks/useAuth';

/** Landing page of the "add your past guest orders" email link. */
export const ClaimOrdersPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') || '';
  const { isAuthenticated } = useAuth();
  const [state, setState] = useState<{ loading: boolean; ok?: boolean; linked?: number; message?: string }>({ loading: true });
  const sent = useRef(false);

  useEffect(() => {
    if (sent.current) return;
    sent.current = true;
    if (!token) {
      setState({ loading: false, ok: false, message: 'This link is incomplete. Please open it from the email again.' });
      return;
    }
    void orderService.confirmClaimOrders(token).then((r) =>
      setState({ loading: false, ok: r.success, linked: r.linked, message: r.message })
    );
  }, [token]);

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 font-sans text-slate-900">
      <header className="sticky top-0 z-50 w-full shadow-sm">
        <AnnouncementBar />
        <Header />
        <Navbar />
      </header>
      <main className="mx-auto w-full max-w-lg flex-grow px-4 py-16">
        <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-10 text-center">
          {state.loading ? (
            <>
              <div className="mx-auto h-10 w-10 animate-spin rounded-full border-4 border-[#F5A623] border-t-transparent" />
              <p className="text-sm font-semibold text-slate-700">Adding your orders to your account...</p>
            </>
          ) : state.ok ? (
            <>
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-600" />
              <h1 className="text-xl font-extrabold">
                {state.linked ? `${state.linked} order${state.linked === 1 ? '' : 's'} added to your account` : 'All set'}
              </h1>
              <p className="text-xs text-slate-500">
                {state.linked
                  ? 'They now appear in My Orders, where you can download your files.'
                  : 'There were no new guest orders to add - they are already in your account.'}
              </p>
            </>
          ) : (
            <>
              <AlertCircle className="mx-auto h-10 w-10 text-rose-500" />
              <p className="text-sm font-semibold text-slate-700">{state.message || 'Could not add your orders.'}</p>
            </>
          )}
          {!state.loading && (
            <Link
              to={isAuthenticated ? '/account/orders' : '/login'}
              state={isAuthenticated ? undefined : { from: '/account/orders' }}
              className="inline-block rounded-xl bg-[#F5A623] px-5 py-2.5 text-xs font-extrabold text-white hover:bg-[#e0951a]"
            >
              {isAuthenticated ? 'Go to My Orders' : 'Sign in to see your orders'}
            </Link>
          )}
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default ClaimOrdersPage;
