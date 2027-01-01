import React from 'react';
import { Link } from 'react-router-dom';
import PolicyLayout, { PolicyList, PolicySection } from '../components/policy/PolicyLayout';
import GrievanceOfficer from '../components/policy/GrievanceOfficer';
import { POLICY_PATHS, STORE_CONTACT } from '../constants/storeContact';

const SERVICES: Array<[string, string]> = [
  ['PhonePe', 'Takes your payment. We send it your order number and the amount.'],
  ['Brevo', 'Sends our emails, so it receives your name, email address and order details.'],
  ['Google', 'Runs Google sign-in, if you use it, and Google Analytics. It also stores our product files and supplies our fonts.'],
  ['Meta', 'Runs the Meta Pixel, which measures our ads and lets us show ads on Facebook and Instagram to people who visited the store.'],
  ['PostHog', 'Shows us how the store is used and where errors happen. If you are signed in, it also receives your name and email address.'],
  ['Trustpilot', 'Loads a script on our pages for store reviews.'],
  ['Our hosting providers', 'Run the website and keep its database.'],
];

export const PrivacyPolicyPage: React.FC = () => (
  <PolicyLayout
    title="Privacy Policy"
    description="What personal details Civil DigitalStore collects, why, who receives them, and how to see, correct or delete yours."
    path={POLICY_PATHS.privacy}
    updated="2 January 2027"
    summary="We use your details to deliver your order and support you, and to understand and advertise our store. We do not sell your personal details, and we never see your card number or UPI PIN."
  >
    <PolicySection title="Who we are">
      <p>
        This policy covers civildigitalstore.com, run by {STORE_CONTACT.address}.
      </p>
    </PolicySection>

    <PolicySection title="What we collect">
      <PolicyList
        items={[
          <><b>Account:</b> your name, email address, phone number and password. Passwords are stored in scrambled form, so we cannot read them. With Google sign-in, we receive your name, email address and Google account ID.</>,
          <><b>Orders:</b> your name, email address, phone number and billing address if you give them, what you bought, the amount, and whether the payment succeeded.</>,
          <><b>Cart:</b> the products in your cart, if you are signed in.</>,
          <><b>Messages and reviews:</b> what you write to us, and the reviews you post.</>,
          <><b>Email signup:</b> your email address and the product page you were on, if you subscribe to our deals and updates.</>,
          <><b>Refer a friend:</b> your name and email address, to make your link and send your coupon. If you open a friend’s link, your browser remembers it for 30 days. The person who shared it learns only that a friend ordered, not who or what.</>,
          <><b>Store visits:</b> the pages and products you view, what you add to your cart or buy, and details of your device and browser.</>,
        ]}
      />
    </PolicySection>

    <PolicySection title="How we use it">
      <PolicyList
        items={[
          'To take payment, deliver your downloads and help you with your order.',
          'To send order emails, password resets and replies to your messages.',
          'To ask for a review after you buy. Every review email has a link to stop them.',
          'To send deals, new products and tips if you subscribed. Email us at any time to be taken off the list.',
          'To improve the store, fix errors and prevent misuse.',
          'To measure our ads and show our ads to people who visited the store.',
          'To keep the order and tax records the law asks for.',
        ]}
      />
    </PolicySection>

    <PolicySection title="What other visitors can see">
      <PolicyList
        items={[
          'The store shows recent purchases with the buyer’s first name, the product and the time. It does not show your full name or contact details.',
          'Approved reviews show a name next to the review. If you review without an account, we show your first name and an initial.',
          'If you join our WhatsApp community, WhatsApp’s own rules decide what its members can see about you.',
        ]}
      />
    </PolicySection>

    <PolicySection title="Who receives your details">
      <p>These companies help us run the store. Some of them may handle data outside India.</p>
      <dl className="divide-y divide-slate-200 border-y border-slate-200">
        {SERVICES.map(([name, use]) => (
          <div key={name} className="grid gap-1 py-3 sm:grid-cols-[170px_1fr] sm:gap-4">
            <dt className="font-bold text-slate-900">{name}</dt>
            <dd>{use}</dd>
          </div>
        ))}
      </dl>
      <p>We also share details when the law requires it.</p>
    </PolicySection>

    <PolicySection title="Cookies">
      <p>
        We use a cookie to keep you signed in, and your browser’s storage to remember your cart and choices. Google,
        Meta and PostHog also use cookies or similar storage to recognise your browser. You can block or clear these in
        your browser settings. If you block all cookies, sign-in will not work.
      </p>
      <p>
        You can change the ads you see in your Facebook or Instagram ad settings, and turn off Google Analytics with{' '}
        <a href="https://tools.google.com/dlpage/gaoptout" target="_blank" rel="noreferrer" className="font-semibold text-[#B45309] underline">
          Google’s browser add-on
        </a>.
      </p>
    </PolicySection>

    <PolicySection title="How long we keep it">
      <p>
        We keep your account details while your account is open. We keep order records for as long as we need them to
        support your purchase and meet tax and legal rules.
      </p>
    </PolicySection>

    <PolicySection title="Your choices">
      <p>
        You can ask us for a copy of your details, or ask us to correct or delete them. You can also withdraw a
        permission you gave us. Email{' '}
        <a href={`mailto:${STORE_CONTACT.email}`} className="font-semibold text-[#B45309] underline break-all">
          {STORE_CONTACT.email}
        </a>{' '}
        from the address you used in the store, so we know the request is yours. We may have to keep order records that
        the law requires.
      </p>
    </PolicySection>

    <PolicySection title="Questions and complaints">
      <GrievanceOfficer />
      <p>
        More ways to reach us are on the{' '}
        <Link to={POLICY_PATHS.contact} className="font-semibold text-[#B45309] underline">contact page</Link>.
      </p>
    </PolicySection>

    <PolicySection title="Changes to this policy">
      <p>If we change this policy, we will post the new version here and change the date at the top.</p>
    </PolicySection>
  </PolicyLayout>
);

export default PrivacyPolicyPage;
