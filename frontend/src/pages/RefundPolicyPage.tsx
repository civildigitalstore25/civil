import React from 'react';
import { Link } from 'react-router-dom';
import PolicyLayout, { PolicyList, PolicySection } from '../components/policy/PolicyLayout';
import GrievanceOfficer from '../components/policy/GrievanceOfficer';
import { POLICY_PATHS, STORE_CONTACT } from '../constants/storeContact';

export const RefundPolicyPage: React.FC = () => (
  <PolicyLayout
    title="Refund Policy"
    description="Civil DigitalStore sells digital products and does not give refunds, except where the law requires one. See how our support helps you."
    path={POLICY_PATHS.refund}
    updated="1 January 2027"
    summary="We sell digital products, so we do not give refunds, except where the law requires one. If something does not work, our support team will help you."
  >
    <PolicySection title="When we do not refund">
      <PolicyList
        items={[
          'You changed your mind or no longer need the product.',
          'You bought the wrong product, version or plan.',
          'Your computer does not meet the requirements shown on the product page.',
          'You found a lower price later, or forgot to use a coupon.',
        ]}
      />
      <p>Please read the product page and check your cart before you pay. If you are not sure, ask us first.</p>
    </PolicySection>

    <PolicySection title="How support helps you">
      <p>Contact us if you have trouble with:</p>
      <PolicyList
        items={[
          'a download link or file that does not open',
          'installing or activating your product',
          'an order that you paid for but cannot see',
        ]}
      />
      <p>
        Message us on{' '}
        <a href={STORE_CONTACT.whatsapp} target="_blank" rel="noreferrer" className="font-semibold text-[#B45309] underline">
          WhatsApp
        </a>{' '}
        or use the{' '}
        <Link to={POLICY_PATHS.contact} className="font-semibold text-[#B45309] underline">contact page</Link>. Send your
        order number, the email you used to buy, and a screenshot of the problem.
      </p>
    </PolicySection>

    <PolicySection title="Your rights under the law">
      <p>
        Indian consumer law protects you if a product is faulty, is not as described on our site, or was never
        delivered. Tell us and we will try to fix or replace it first. If we cannot, we will refund what you paid for
        that product to your original payment method.
      </p>
      <p>If you were charged twice for one order, we refund the extra payment.</p>
    </PolicySection>

    <PolicySection title="Complaints">
      <GrievanceOfficer />
    </PolicySection>
  </PolicyLayout>
);

export default RefundPolicyPage;
