import React, { useEffect, useState } from 'react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import logoWhite from '../../assets/logo_white_text.png';
import { useAuth } from '../../hooks/useAuth';
import { useProducts } from '../../context/ProductContext';
import { REVIEW_EVENTS, reviewApi } from '../../services/reviewApi';

interface AdminSidebarProps {
  mobileOpen?: boolean;
  setMobileOpen?: (open: boolean) => void;
}

export const AdminSidebar: React.FC<AdminSidebarProps> = ({ mobileOpen, setMobileOpen }) => {
  const { logout, currentUser } = useAuth();
  const { products } = useProducts();
  const navigate = useNavigate();
  const { pathname } = useLocation();

  const [pendingReviews, setPendingReviews] = useState(0);
  const isAdminUser = currentUser?.role === 'admin' || currentUser?.role === 'superadmin';

  // Pending review badge - refreshed on navigation and whenever the reviews page moderates something.
  useEffect(() => {
    if (!isAdminUser) return;
    let cancelled = false;
    const refresh = () => {
      void reviewApi.admin.pendingCount().then((result) => {
        if (!cancelled && result.ok) setPendingReviews(result.count);
      });
    };
    refresh();
    window.addEventListener(REVIEW_EVENTS.changed, refresh);
    return () => {
      cancelled = true;
      window.removeEventListener(REVIEW_EVENTS.changed, refresh);
    };
  }, [isAdminUser, pathname]);

  const totalProductsCount = products.length;
  const draftProductsCount = products.filter((p) => p.status === 'draft').length;

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    {
      key: 'dashboard',
      name: 'Dashboard',
      path: '/admin/dashboard',
      badge: undefined as number | undefined,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6" />
        </svg>
      ),
    },
    {
      key: 'products',
      name: 'Products',
      path: '/admin/products',
      badge: totalProductsCount,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
        </svg>
      ),
    },
    {
      key: 'draft-products',
      name: 'Draft Products',
      path: '/admin/products/drafts',
      badge: draftProductsCount > 0 ? draftProductsCount : undefined,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
        </svg>
      ),
    },
    {
      key: 'banners',
      name: 'Homepage Banners',
      path: '/admin/banners',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      key: 'whatsapp-popup',
      name: 'WhatsApp Popup',
      path: '/admin/whatsapp-popup',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" />
        </svg>
      ),
    },
    {
      key: 'blog',
      name: 'Blog Posts',
      path: '/admin/blog',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
        </svg>
      ),
    },
    {
      key: 'categories',
      name: 'Brands & Categories',
      path: '/admin/catalog',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 11h.01M7 15h.01M11 7h8M11 11h8M11 15h8" />
        </svg>
      ),
    },
    {
      key: 'coupons',
      name: 'Coupon Management',
      path: '/admin/coupons',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M7 7h.01M7 3h5c.512 0 1.024.195 1.414.586l7 7a2 2 0 010 2.828l-7 7a2 2 0 01-2.828 0l-7-7A1.994 1.994 0 013 12V7a4 4 0 014-4z" />
        </svg>
      ),
    },
    {
      key: 'sales-offers',
      name: 'Sales Offers',
      path: '/admin/sales-offers',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v13m0-13V6a2 2 0 112 2h-2zm0 0V5.5A2.5 2.5 0 109.5 8H12zm-7 4h14M5 12a2 2 0 110-4h14a2 2 0 110 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7" />
        </svg>
      ),
    },
    {
      key: 'orders',
      name: 'Orders',
      path: '/admin/orders',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 11V7a4 4 0 00-8 0v4M5 9h14l1 12H4L5 9z" />
        </svg>
      ),
    },
    {
      key: 'carts',
      name: 'Cart',
      path: '/admin/carts',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2.293 2.293c-.63.63-.184 1.707.707 1.707H17m0 0a2 2 0 100 4 2 2 0 000-4zm-8 2a2 2 0 11-4 0 2 2 0 014 0z" />
        </svg>
      ),
    },
    {
      key: 'reviews',
      name: 'Reviews',
      path: '/admin/reviews',
      badge: pendingReviews > 0 ? pendingReviews : undefined,
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" />
        </svg>
      ),
    },
    {
      key: 'review-requests',
      name: 'Review Emails',
      path: '/admin/review-requests',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
        </svg>
      ),
    },
    {
      key: 'subscribers',
      name: 'Email Subscribers',
      path: '/admin/subscribers',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M16 12a4 4 0 10-8 0 4 4 0 008 0zm0 0v1.5a2.5 2.5 0 005 0V12a9 9 0 10-9 9m4.5-1.206a8.959 8.959 0 01-4.5 1.207" />
        </svg>
      ),
    },
    {
      key: 'users',
      name: 'User Management',
      path: '/admin/users',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
        </svg>
      ),
    },
    {
      key: 'admins',
      name: 'Admin Management',
      path: '/admin/admins',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
        </svg>
      ),
    },
    {
      key: 'profile',
      name: 'Profile',
      path: '/admin/profile',
      icon: (
        <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
        </svg>
      ),
    },
  ];

  const visibleNavItems = navItems.filter((item) => {
    if (!currentUser) return false;
    if (currentUser.role === 'superadmin') return true;
    if (!currentUser.permissions || currentUser.permissions.length === 0) return true;
    if (item.key === 'categories') {
      return currentUser.permissions.includes('brands') || currentUser.permissions.includes('categories');
    }
    if (item.key === 'carts') {
      return currentUser.permissions.includes('carts') || currentUser.permissions.includes('orders');
    }
    if (item.key === 'sales-offers') {
      return currentUser.permissions.includes('coupons');
    }
    if (item.key === 'whatsapp-popup') {
      return currentUser.permissions.includes(item.key) || currentUser.permissions.includes('banners');
    }
    if (item.key === 'subscribers') {
      return currentUser.permissions.includes(item.key) || currentUser.permissions.includes('users');
    }
    if (item.key === 'review-requests') {
      return currentUser.permissions.includes('reviews') || currentUser.permissions.includes('products');
    }
    if (item.key === 'banners' || item.key === 'blog' || item.key === 'draft-products' || item.key === 'reviews') {
      return currentUser.permissions.includes(item.key) || currentUser.permissions.includes('products');
    }
    return currentUser.permissions.includes(item.key);
  });

  return (
    <aside
      className={`fixed inset-y-0 left-0 z-40 w-64 h-screen h-[100dvh] bg-[#0B1B2E] text-slate-300 flex flex-col shadow-2xl transition-transform duration-300 ease-in-out ${
        mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
      }`}
    >
      {/* Brand Header with Logo */}
      <div className="p-5 border-b border-slate-800 flex items-center justify-between shrink-0">
        <Link to="/admin/dashboard" className="flex items-center gap-3">
          <img src={logoWhite} alt="Civil Digital Store Admin Logo" className="h-9 w-auto object-contain" />
        </Link>

        {/* Mobile Close Button */}
        {setMobileOpen && (
          <button
            onClick={() => setMobileOpen(false)}
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            ✕
          </button>
        )}
      </div>

      {/* Admin Info Banner */}
      <div className="px-5 py-4 bg-slate-900/60 border-b border-slate-800 flex items-center gap-3 shrink-0">
        <div className="w-9 h-9 rounded-full bg-[#F5A000] text-slate-950 font-extrabold flex items-center justify-center text-sm shadow-md">
          {currentUser?.name ? currentUser.name.charAt(0).toUpperCase() : 'A'}
        </div>
        <div className="overflow-hidden">
          <p className="text-xs font-bold text-white truncate">{currentUser?.name}</p>
          <span className="text-[10px] font-semibold text-amber-400 uppercase tracking-wider">
            {currentUser?.role === 'superadmin' ? 'Super Admin' : 'Administrator'}
          </span>
        </div>
      </div>

      {/* Main Navigation Items */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        <div className="px-3 pb-2 text-[10px] font-extrabold text-slate-400 uppercase tracking-wider">
          Management ({visibleNavItems.length})
        </div>
        {visibleNavItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            end={item.path === '/admin/products'}
            onClick={() => setMobileOpen && setMobileOpen(false)}
            className={({ isActive }) => {
              const onProductEditor =
                item.path === '/admin/products' &&
                /^\/admin\/products\/(add|.+\/edit)$/.test(pathname);
              const active = isActive || onProductEditor;
              return `flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold transition-all duration-200 ${
                active
                  ? 'bg-[#F5A000] text-slate-950 shadow-md font-extrabold'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`;
            }}
          >
            {item.icon}
            <span className="truncate">{item.name}</span>
            {item.badge !== undefined && (
              <span
                className={`ml-auto text-[10px] px-2 py-0.5 rounded-full font-extrabold ${
                  (item.path === '/admin/products' && (pathname === '/admin/products' || /^\/admin\/products\/(add|.+\/edit)$/.test(pathname))) ||
                  (item.path === pathname)
                    ? 'bg-slate-950/20 text-slate-950'
                    : item.key === 'draft-products'
                    ? 'bg-purple-500/25 text-purple-300 border border-purple-500/40'
                    : item.key === 'reviews'
                    ? 'bg-rose-500/25 text-rose-200 border border-rose-500/40'
                    : 'bg-slate-800 text-slate-300'
                }`}
              >
                {item.badge}
              </span>
            )}
          </NavLink>
        ))}
      </nav>

      {/* Bottom Footer Actions */}
      <div className="p-3 border-t border-slate-800 space-y-1 shrink-0">
        <Link
          to="/"
          className="flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-emerald-400 hover:bg-emerald-950/40 hover:text-emerald-300 transition-all duration-200"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
          </svg>
          <span>View Website</span>
        </Link>

        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-xs font-bold text-rose-400 hover:bg-rose-950/40 hover:text-rose-300 transition-all duration-200 cursor-pointer text-left"
        >
          <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          <span>Logout</span>
        </button>
      </div>
    </aside>
  );
};

export default AdminSidebar;
