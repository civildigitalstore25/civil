import React from 'react';
import { Link } from 'react-router-dom';

interface HomeSectionHeadingProps {
  title: string;
  description?: string;
  link?: { to: string; label: string };
}

export const HomeSectionHeading: React.FC<HomeSectionHeadingProps> = ({ title, description, link }) => (
  <div className="flex items-end justify-between gap-4">
    <div className="min-w-0">
      <h2 className="font-display! text-[1.75rem] font-bold leading-[1.05] text-[#0D1B2A] sm:text-4xl md:text-[2.75rem]">
        {title}
      </h2>
      {description && <p className="mt-1.5 max-w-[60ch] text-sm text-slate-600 sm:text-base">{description}</p>}
    </div>
    {link && (
      <Link
        to={link.to}
        className="mb-1 shrink-0 text-sm font-bold text-[#0D1B2A] underline decoration-[#F5A623] decoration-2 underline-offset-4 hover:decoration-[#0D1B2A] sm:text-base"
      >
        {link.label}
      </Link>
    )}
  </div>
);

export default HomeSectionHeading;
