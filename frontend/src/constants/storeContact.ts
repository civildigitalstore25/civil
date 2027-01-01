/** Contact details shown on the policy pages. Keep in step with ContactUsPage and Footer. */
export const STORE_CONTACT = {
  email: 'civildigitalstore25@gmail.com',
  phone: '+91 88074 23228',
  phoneHref: 'tel:+918807423228',
  whatsapp: 'https://wa.me/918807423228',
  address: 'Civil DigitalStore, 2/308, Main Road, Pillayarpatti, Vallam, Tamil Nadu 613403',
  /** Required by the Consumer Protection (E-Commerce) Rules. While empty, only the store name is shown. */
  grievanceOfficer: '',
} as const;

export const POLICY_PATHS = {
  privacy: '/privacy-policy',
  refund: '/return-and-refund-policy',
  contact: '/contact-us',
} as const;
