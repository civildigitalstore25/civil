import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, CheckCircle2, Mail, ShieldCheck } from 'lucide-react';
import { POLICY_PATHS } from '../../constants/storeContact';
import { subscriberApi } from '../../services/subscriberApi';

/** Email signup at the bottom of every product page. Addresses go to Admin > Email Subscribers. */
export const EmailSignupSection: React.FC<{ productId: string }> = ({ productId }) => {
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState<'idle' | 'sending' | 'done'>('idle');
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');
    setError('');
    try {
      await subscriberApi.subscribe(email.trim(), productId);
      setStatus('done');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'We could not save your email. Please try again.');
      setStatus('idle');
    }
  };

  return (
    <section
      aria-labelledby="email-signup-title"
      className="w-full bg-[radial-gradient(ellipse_at_top,#FFD45E_0%,#FFB81C_60%)] px-4 py-12 text-center text-black sm:py-16"
    >
      <Mail className="mx-auto h-11 w-11 sm:h-12 sm:w-12" strokeWidth={1.5} aria-hidden="true" />
      <h2 id="email-signup-title" className="font-display! mt-5 text-3xl font-extrabold leading-tight sm:text-[2.75rem]">
        Stay Ahead With Civil DigitalStore
      </h2>
      <p className="mx-auto mt-3 max-w-md text-balance text-base leading-relaxed text-black/85 sm:text-lg">
        Get exclusive deals, new product alerts and useful tips for civil engineers, delivered straight to your inbox.
      </p>

      {status === 'done' ? (
        <p
          role="status"
          className="mx-auto mt-8 flex max-w-lg items-center justify-center gap-2 rounded-3xl border border-black bg-white px-5 py-4 font-semibold"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          Thank you! Your email is on our list.
        </p>
      ) : (
        <form
          onSubmit={(event) => void submit(event)}
          className="mx-auto mt-8 flex max-w-lg items-center rounded-full border border-black bg-white p-1.5 focus-within:ring-3 focus-within:ring-black/40"
        >
          <input
            type="email"
            required
            maxLength={150}
            autoComplete="email"
            value={email}
            onChange={(event) => {
              setEmail(event.target.value);
              setError('');
            }}
            placeholder="Enter your email address"
            aria-label="Email address"
            aria-invalid={Boolean(error)}
            aria-describedby={error ? 'email-signup-error' : undefined}
            className="h-11 min-w-0 flex-1 bg-transparent pl-4 pr-2 text-base text-black placeholder:text-black/60 focus:outline-none sm:pl-6"
          />
          <button
            type="submit"
            disabled={status === 'sending'}
            className="flex h-11 shrink-0 cursor-pointer items-center gap-2 rounded-full bg-black px-4 text-[15px] font-bold text-[#FFB81C] transition-colors hover:bg-[#2B2B2B] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-black disabled:opacity-70 sm:px-6"
          >
            {status === 'sending' ? 'Saving...' : 'Subscribe'}
            <ArrowRight className="hidden h-4 w-4 min-[400px]:block" aria-hidden="true" />
          </button>
        </form>
      )}
      {error && (
        <p id="email-signup-error" role="alert" className="mt-3 text-sm font-semibold text-[#8B0000]">
          {error}
        </p>
      )}

      <p className="mt-5 flex flex-wrap items-center justify-center gap-x-1.5 gap-y-1 text-sm text-black/80">
        <ShieldCheck className="h-4 w-4" aria-hidden="true" />
        No spam, ever. Unsubscribe anytime.
        <Link to={POLICY_PATHS.privacy} className="underline underline-offset-4 hover:text-black">
          Privacy Policy
        </Link>
      </p>
    </section>
  );
};

export default EmailSignupSection;
