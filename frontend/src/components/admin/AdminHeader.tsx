import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import {
  CalendarDays,
  ChevronRight,
  ExternalLink,
  FilePlus2,
  FileEdit,
  FolderTree,
  Image,
  LayoutDashboard,
  Menu,
  Package,
  PencilLine,
  ShieldCheck,
  Mail,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tag,
  UserCog,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useAuth } from '../../hooks/useAuth';

interface AdminHeaderProps {
  title?: string;
  onMenuToggle?: () => void;
}

interface SectionMeta {
  section: string;
  description: string;
  icon: LucideIcon;
  /** Tailwind classes for the icon tile. */
  tone: string;
}

/** One entry per admin section: drives the icon, breadcrumb and description in the header. */
const SECTIONS: { match: RegExp; meta: SectionMeta }[] = [
  { match: /^\/admin(\/dashboard)?\/?$/, meta: { section: 'Dashboard', description: 'Store performance and recent activity', icon: LayoutDashboard, tone: 'bg-amber-50 text-[#F5A000] ring-amber-100' } },
  { match: /^\/admin\/products\/drafts/, meta: { section: 'Draft Products', description: 'Unpublished products waiting to go live', icon: FileEdit, tone: 'bg-purple-50 text-purple-600 ring-purple-100' } },
  { match: /^\/admin\/products\/add/, meta: { section: 'Products', description: 'Create a new catalogue item', icon: FilePlus2, tone: 'bg-amber-50 text-[#F5A000] ring-amber-100' } },
  { match: /^\/admin\/products\/.+\/edit/, meta: { section: 'Products', description: 'Update product details, pricing and status', icon: PencilLine, tone: 'bg-amber-50 text-[#F5A000] ring-amber-100' } },
  { match: /^\/admin\/products/, meta: { section: 'Products', description: 'Manage catalogue items, status and stock', icon: Package, tone: 'bg-slate-100 text-slate-700 ring-slate-200' } },
  { match: /^\/admin\/banners/, meta: { section: 'Homepage Banners', description: 'Products shown in the yellow home page banner', icon: Image, tone: 'bg-sky-50 text-sky-600 ring-sky-100' } },
  { match: /^\/admin\/blog/, meta: { section: 'Blog Posts', description: 'Write and publish posts for the store blog', icon: PencilLine, tone: 'bg-amber-50 text-[#F5A000] ring-amber-100' } },
  { match: /^\/admin\/catalog/, meta: { section: 'Brands & Categories', description: 'Brands and the categories inside them', icon: FolderTree, tone: 'bg-indigo-50 text-indigo-600 ring-indigo-100' } },
  { match: /^\/admin\/coupons/, meta: { section: 'Coupons', description: 'Discount codes for your digital products', icon: Tag, tone: 'bg-rose-50 text-rose-600 ring-rose-100' } },
  { match: /^\/admin\/sales-offers/, meta: { section: 'Sales Offers', description: 'Checkout add-on, next-order coupon and refer a friend', icon: Tag, tone: 'bg-amber-50 text-amber-700 ring-amber-100' } },
  { match: /^\/admin\/orders/, meta: { section: 'Orders', description: 'Track payments, fulfilment and downloads', icon: ShoppingBag, tone: 'bg-emerald-50 text-emerald-600 ring-emerald-100' } },
  { match: /^\/admin\/carts/, meta: { section: 'Carts', description: 'Customers with products waiting in cart', icon: ShoppingCart, tone: 'bg-orange-50 text-orange-600 ring-orange-100' } },
  { match: /^\/admin\/reviews/, meta: { section: 'Reviews', description: 'Moderate and publish product reviews', icon: Star, tone: 'bg-yellow-50 text-yellow-600 ring-yellow-100' } },
  { match: /^\/admin\/subscribers/, meta: { section: 'Subscribers', description: 'Visitors who signed up for emails', icon: Mail, tone: 'bg-purple-50 text-purple-600 ring-purple-100' } },
  { match: /^\/admin\/users/, meta: { section: 'Users', description: 'Registered customer accounts', icon: Users, tone: 'bg-blue-50 text-blue-600 ring-blue-100' } },
  { match: /^\/admin\/admins/, meta: { section: 'Admins', description: 'Administrator accounts and permissions', icon: ShieldCheck, tone: 'bg-teal-50 text-teal-600 ring-teal-100' } },
  { match: /^\/admin\/profile/, meta: { section: 'Profile', description: 'Your account and security settings', icon: UserCog, tone: 'bg-slate-100 text-slate-700 ring-slate-200' } },
];

const FALLBACK: SectionMeta = {
  section: 'Admin',
  description: 'Manage your store',
  icon: LayoutDashboard,
  tone: 'bg-amber-50 text-[#F5A000] ring-amber-100',
};

export const AdminHeader: React.FC<AdminHeaderProps> = ({ title = 'Dashboard', onMenuToggle }) => {
  const { currentUser } = useAuth();
  const { pathname } = useLocation();

  const meta = SECTIONS.find((entry) => entry.match.test(pathname))?.meta ?? FALLBACK;
  const Icon = meta.icon;
  const initial = currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'A';
  const roleLabel = currentUser?.role === 'superadmin' ? 'Super Admin' : 'Administrator';
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
      {/* Same width and side padding as the page content, so edges line up */}
      <div className="mx-auto flex min-h-[76px] w-full max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        {/* Left: menu toggle + section icon + breadcrumb / title / description */}
        <div className="flex min-w-0 items-center gap-3">
          {onMenuToggle && (
            <button
              type="button"
              onClick={onMenuToggle}
              className="rounded-xl p-2 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 lg:hidden"
              aria-label="Toggle navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
          )}

          <div className={`hidden h-11 w-11 shrink-0 items-center justify-center rounded-2xl ring-1 sm:flex ${meta.tone}`}>
            <Icon className="h-5 w-5" />
          </div>

          <div className="min-w-0">
            <nav aria-label="Breadcrumb" className="hidden items-center gap-1 text-[11px] font-semibold text-slate-400 sm:flex">
              <Link to="/admin/dashboard" className="transition-colors hover:text-[#F5A000]">
                Admin
              </Link>
              <ChevronRight className="h-3 w-3" />
              <span className="truncate text-slate-500">{meta.section}</span>
            </nav>
            <h1 className="truncate text-lg font-extrabold leading-tight tracking-tight text-slate-900 md:text-xl">
              {title}
            </h1>
            <p className="hidden truncate text-xs text-slate-500 md:block">{meta.description}</p>
          </div>
        </div>

        {/* Right: date, storefront link, profile */}
        <div className="flex shrink-0 items-center gap-2 sm:gap-3">
          <span className="hidden items-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 xl:inline-flex">
            <CalendarDays className="h-3.5 w-3.5 text-slate-400" />
            {today}
          </span>

          <Link
            to="/"
            target="_blank"
            className="hidden items-center gap-1.5 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-[#D97706] transition-colors hover:bg-amber-100 sm:inline-flex"
          >
            Storefront
            <ExternalLink className="h-3.5 w-3.5" />
          </Link>

          <Link
            to="/admin/profile"
            className="flex items-center gap-2.5 rounded-2xl border border-slate-200 bg-white py-1.5 pl-1.5 pr-1.5 transition-colors hover:bg-slate-50 md:pr-3.5"
            title="Profile settings"
          >
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B1B2E] text-sm font-bold text-white ring-2 ring-amber-400/70">
              {initial}
            </span>
            <span className="hidden text-left leading-tight md:block">
              <span className="block max-w-[140px] truncate text-xs font-bold text-slate-900">{currentUser?.name}</span>
              <span className="block text-[10px] font-semibold uppercase tracking-wide text-[#D97706]">{roleLabel}</span>
            </span>
          </Link>
        </div>
      </div>
    </header>
  );
};

export default AdminHeader;
