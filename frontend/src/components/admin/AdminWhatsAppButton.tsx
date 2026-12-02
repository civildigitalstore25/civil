import React from 'react';
import WhatsAppIcon from '../common/WhatsAppIcon';
import { buildWhatsAppUrl } from '../../utils/whatsapp';

interface AdminWhatsAppButtonProps {
  phone?: string | null;
  message: string;
  /** Used for the tooltip / accessible name, e.g. the customer's name. */
  recipient?: string;
}

/** Icon-only "Message on WhatsApp" action for admin tables. Renders nothing without a valid phone. */
export const AdminWhatsAppButton: React.FC<AdminWhatsAppButtonProps> = ({ phone, message, recipient }) => {
  const href = buildWhatsAppUrl(phone, message);
  if (!href) return null;
  const label = recipient ? `Message ${recipient} on WhatsApp` : 'Message on WhatsApp';

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      title={label}
      aria-label={label}
      className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 transition-colors hover:bg-emerald-100 hover:text-emerald-700"
    >
      <WhatsAppIcon className="h-4 w-4" />
    </a>
  );
};

export default AdminWhatsAppButton;
