import React, { useState, useEffect } from 'react';
import {
  Check,
  FileEdit,
  FileText,
  FolderTree,
  Image,
  KeyRound,
  LayoutDashboard,
  Mail,
  Package,
  ShieldCheck,
  ShoppingBag,
  ShoppingCart,
  Star,
  Tag,
  Trash2,
  UserCog,
  Users,
  X,
  type LucideIcon,
  MessageCircle,
} from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import AdminPageToolbar from '../../components/admin/AdminPageToolbar';
import AdminWhatsAppButton from '../../components/admin/AdminWhatsAppButton';
import ConfirmModal from '../../components/admin/ConfirmModal';
import { useAuth } from '../../hooks/useAuth';
import type { User, UserRole } from '../../types/user';
import { downloadExcel, downloadJson, exportDateStamp } from '../../utils/adminExport';
import { isWithinDateRange, type DateRangeValue } from '../../utils/dateRange';

interface AdminUsersPageProps {
  defaultTab?: 'users' | 'admins' | 'all';
}

interface MenuOption {
  key: string;
  label: string;
  icon: LucideIcon;
}

/** Sidebar menus an admin can be given, grouped the way they appear in the "Menu access" popup. */
const MENU_GROUPS: { title: string; options: MenuOption[] }[] = [
  {
    title: 'Overview',
    options: [{ key: 'dashboard', label: 'Dashboard', icon: LayoutDashboard }],
  },
  {
    title: 'Catalogue',
    options: [
      { key: 'products', label: 'Products', icon: Package },
      { key: 'draft-products', label: 'Draft Products', icon: FileEdit },
      { key: 'categories', label: 'Brands & Categories', icon: FolderTree },
      { key: 'banners', label: 'Homepage Banners', icon: Image },
      { key: 'whatsapp-popup', label: 'WhatsApp Popup', icon: MessageCircle },
      { key: 'blog', label: 'Blog Posts', icon: FileText },
    ],
  },
  {
    title: 'Sales',
    options: [
      { key: 'orders', label: 'Orders', icon: ShoppingBag },
      { key: 'carts', label: 'Cart', icon: ShoppingCart },
      { key: 'coupons', label: 'Coupons', icon: Tag },
      { key: 'reviews', label: 'Reviews', icon: Star },
    ],
  },
  {
    title: 'Accounts',
    options: [
      { key: 'subscribers', label: 'Email Subscribers', icon: Mail },
      { key: 'users', label: 'User Management', icon: Users },
      { key: 'admins', label: 'Admin Management', icon: ShieldCheck },
      { key: 'profile', label: 'Profile Settings', icon: UserCog },
    ],
  },
];

const MENU_OPTIONS: MenuOption[] = MENU_GROUPS.flatMap((group) => group.options);

/** How many menu chips to show in the table before collapsing into "+N more". */
const VISIBLE_MENU_CHIPS = 3;

export const AdminUsersPage: React.FC<AdminUsersPageProps> = ({ defaultTab = 'users' }) => {
  const { users, currentUser, isSuperAdmin, deleteUser, updateUserRole, updateUserPermissions } = useAuth();

  const [activeTab, setActiveTab] = useState<'users' | 'admins' | 'all'>(defaultTab);
  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [dateRange, setDateRange] = useState<DateRangeValue>('all');
  const [userToDelete, setUserToDelete] = useState<User | null>(null);

  // Permission Modal state
  const [userForPermissions, setUserForPermissions] = useState<User | null>(null);
  const [selectedPermissions, setSelectedPermissions] = useState<string[]>([]);

  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  useEffect(() => {
    setActiveTab(defaultTab);
    setRoleFilter('All');
  }, [defaultTab]);

  // Close the menu access popup with Escape
  useEffect(() => {
    if (!userForPermissions) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setUserForPermissions(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [userForPermissions]);

  const isAdminView = activeTab === 'admins';

  const filteredUsers = users.filter((u) => {
    // Role filter based on active view mode
    if (isAdminView) {
      if (u.role !== 'admin' && u.role !== 'superadmin') return false;
    } else {
      if (u.role !== 'user') return false;
    }

    if (roleFilter !== 'All' && u.role !== roleFilter) return false;
    if (!isWithinDateRange(u.createdAt, dateRange)) return false;

    // Search query filter
    const query = searchQuery.toLowerCase().trim();
    if (!query) return true;
    return (
      u.name.toLowerCase().includes(query) ||
      u.email.toLowerCase().includes(query) ||
      (u.phone && u.phone.includes(query)) ||
      u.role.toLowerCase().includes(query)
    );
  });

  const handleDeleteConfirm = async () => {
    if (userToDelete) {
      const result = await deleteUser(userToDelete.id);
      if (!result.success) {
        setActionError(result.error || 'Failed to delete account.');
      } else {
        setActionError(null);
        setActionSuccess(`Account ${userToDelete.name} (${userToDelete.email}) deleted successfully.`);
      }
      setUserToDelete(null);
    }
  };

  const handleRoleChange = async (user: User, newRole: UserRole) => {
    if (user.role === newRole) return;
    const result = await updateUserRole(user.id, newRole);
    if (!result.success) {
      setActionError(result.error || 'Failed to change user role.');
      setActionSuccess(null);
    } else {
      setActionError(null);
      setActionSuccess(`Role for ${user.name} (${user.email}) updated to ${newRole.toUpperCase()}`);
    }
  };

  const handleOpenPermissionsModal = (user: User) => {
    setUserForPermissions(user);
    const existing = user.permissions && user.permissions.length > 0
      ? user.permissions
      : MENU_OPTIONS.map((m) => m.key);
    setSelectedPermissions(existing);
  };

  const handleTogglePermission = (key: string) => {
    setSelectedPermissions((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const handleSavePermissions = async () => {
    if (!userForPermissions) return;
    const result = await updateUserPermissions(userForPermissions.id, selectedPermissions);
    if (!result.success) {
      setActionError(result.error || 'Failed to update menu permissions.');
      setActionSuccess(null);
    } else {
      setActionError(null);
      setActionSuccess(`Menu permissions for ${userForPermissions.name} updated successfully.`);
    }
    setUserForPermissions(null);
  };

  const getRoleBadge = (role: UserRole) => {
    switch (role) {
      case 'superadmin':
        return (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full border bg-purple-50 text-purple-900 border-purple-300 shadow-2xs">
            Super Admin
          </span>
        );
      case 'admin':
        return (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full border bg-amber-50 text-amber-800 border-amber-300">
            Admin
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1 whitespace-nowrap text-[10px] font-extrabold uppercase px-2.5 py-1 rounded-full border bg-slate-100 text-slate-700 border-slate-200">
            User
          </span>
        );
    }
  };

  const pageTitle = isAdminView ? 'Admin accounts' : 'Users';
  const userExportRows = filteredUsers.map((user) => ({
    Name: user.name,
    Email: user.email,
    Phone: user.phone || '',
    Role: user.role,
    Permissions: user.permissions?.join(', ') || '',
    Joined: user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-IN') : '',
  }));

  return (
    <AdminLayout title={pageTitle}>
      <AdminPageToolbar
        title={pageTitle}
        description={isAdminView ? 'Search administrators and export the current list.' : 'Search customers and export the current list.'}
        count={filteredUsers.length}
        countLabel={isAdminView ? 'admins' : 'users'}
        searchValue={searchQuery}
        onSearchChange={setSearchQuery}
        searchPlaceholder="Search name, email, or phone"
        dateRange={dateRange}
        onDateRangeChange={setDateRange}
        filters={[
          {
            id: 'role',
            ariaLabel: 'Filter by role',
            value: roleFilter,
            onChange: setRoleFilter,
            options: isAdminView
              ? [
                  { value: 'All', label: 'All roles' },
                  { value: 'admin', label: 'Admin' },
                  { value: 'superadmin', label: 'Super admin' },
                ]
              : [
                  { value: 'All', label: 'All roles' },
                  { value: 'user', label: 'User' },
                ],
          },
        ]}
        onClear={() => {
          setSearchQuery('');
          setRoleFilter('All');
          setDateRange('all');
        }}
        onExportExcel={() => downloadExcel(userExportRows, isAdminView ? 'Admins' : 'Users', `${isAdminView ? 'admins' : 'users'}_${exportDateStamp()}`)}
        onExportJson={() => downloadJson(userExportRows, `${isAdminView ? 'admins' : 'users'}_${exportDateStamp()}`)}
      />

      {actionError && (
        <div className="flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-bold text-rose-700">
          <span>{actionError}</span>
          <button type="button" onClick={() => setActionError(null)} className="cursor-pointer p-1 text-rose-800" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {actionSuccess && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 p-3.5 text-xs font-bold text-emerald-800">
          <span>{actionSuccess}</span>
          <button type="button" onClick={() => setActionSuccess(null)} className="cursor-pointer p-1 text-emerald-800" aria-label="Dismiss">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Users / Admins Table */}
      <div className="bg-white border border-slate-200/80 rounded-2xl shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[860px] text-left border-collapse">
            <thead>
              <tr className="bg-slate-50/80 border-b border-slate-200 text-[11px] font-extrabold uppercase tracking-wide text-slate-400">
                <th className="py-3 px-5">{isAdminView ? 'Admin' : 'Customer'}</th>
                <th className="py-3 px-4 whitespace-nowrap">Role</th>
                {isAdminView && <th className="py-3 px-4 whitespace-nowrap">Menu access</th>}
                <th className="py-3 px-4 whitespace-nowrap">Joined</th>
                <th className="py-3 px-5 text-right whitespace-nowrap">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-xs">
              {filteredUsers.length > 0 ? (
                filteredUsers.map((user) => {
                  const isCurrent = currentUser?.id === user.id;
                  const isUserSuperAdmin = user.role === 'superadmin';
                  const isUserAdmin = user.role === 'admin' || isUserSuperAdmin;

                  const perms =
                    user.permissions && user.permissions.length > 0
                      ? MENU_OPTIONS.filter((m) => user.permissions?.includes(m.key)).map((m) => m.label)
                      : [];
                  const visiblePerms = perms.slice(0, VISIBLE_MENU_CHIPS);
                  const hiddenPerms = perms.slice(VISIBLE_MENU_CHIPS);

                  return (
                    <tr key={user.id} className="align-middle hover:bg-slate-50/80 transition-colors">
                      {/* Account: avatar, name, email, phone */}
                      <td className="py-3.5 px-5">
                        <div className="flex items-center gap-3 min-w-0">
                          <div
                            className={`w-10 h-10 rounded-full ${
                              isUserSuperAdmin
                                ? 'bg-purple-950 text-amber-300 ring-2 ring-purple-200'
                                : user.role === 'admin'
                                ? 'bg-[#0B1B2E] text-amber-400 ring-2 ring-amber-200'
                                : 'bg-slate-800 text-white ring-2 ring-slate-200'
                            } flex items-center justify-center font-extrabold text-sm shrink-0`}
                          >
                            {user.name.charAt(0).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-[13px] font-bold text-slate-900">{user.name}</span>
                              {isCurrent && (
                                <span className="shrink-0 rounded bg-amber-100 px-1.5 py-0.5 text-[9px] font-extrabold uppercase text-amber-800">
                                  You
                                </span>
                              )}
                            </div>
                            <p className="truncate text-xs text-slate-500" title={user.email}>
                              {user.email}
                            </p>
                            {user.phone && <p className="text-[11px] text-slate-400">{user.phone}</p>}
                          </div>
                        </div>
                      </td>

                      {/* Role Badge */}
                      <td className="py-3.5 px-4 whitespace-nowrap">{getRoleBadge(user.role)}</td>

                      {/* Accessible Menus (Admin View Only) */}
                      {isAdminView && (
                        <td className="py-3.5 px-4">
                          <div className="flex max-w-[280px] flex-wrap items-center gap-1">
                            {isUserSuperAdmin || perms.length === 0 ? (
                              <span className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-purple-50 px-2 py-1 text-[10px] font-extrabold text-purple-800 ring-1 ring-purple-200">
                                <ShieldCheck className="h-3 w-3" />
                                {isUserSuperAdmin ? 'Full access' : 'All menus'}
                              </span>
                            ) : (
                              <>
                                {visiblePerms.map((p) => (
                                  <span
                                    key={p}
                                    className="whitespace-nowrap rounded-md bg-slate-100 px-2 py-1 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200"
                                  >
                                    {p}
                                  </span>
                                ))}
                                {hiddenPerms.length > 0 && (
                                  <span
                                    title={hiddenPerms.join(', ')}
                                    className="whitespace-nowrap rounded-md bg-amber-50 px-2 py-1 text-[10px] font-extrabold text-amber-800 ring-1 ring-amber-200"
                                  >
                                    +{hiddenPerms.length} more
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      )}

                      {/* Joined Date */}
                      <td className="py-3.5 px-4 whitespace-nowrap text-slate-500 font-medium">
                        {user.createdAt
                          ? new Date(user.createdAt).toLocaleDateString('en-IN', {
                              day: 'numeric',
                              month: 'short',
                              year: 'numeric',
                            })
                          : 'N/A'}
                      </td>

                      {/* Actions: fixed-width slots so buttons line up from row to row */}
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-2">
                          <div className="flex w-8 justify-center">
                            <AdminWhatsAppButton
                              phone={user.phone}
                              recipient={user.name}
                              message={`Hi ${user.name}, this is Civil Digital Store. `}
                            />
                          </div>

                          {isAdminView && (
                            <div className="w-[120px]">
                              {isUserAdmin && !isUserSuperAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleOpenPermissionsModal(user)}
                                  className="inline-flex h-8 w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-amber-300 bg-amber-50 text-[11px] font-extrabold text-amber-900 transition-colors hover:bg-amber-100"
                                >
                                  <KeyRound className="h-3.5 w-3.5" />
                                  Menu access
                                </button>
                              )}
                            </div>
                          )}

                          <div className="w-[136px]">
                            {isSuperAdmin ? (
                              <select
                                value={user.role}
                                onChange={(e) => handleRoleChange(user, e.target.value as UserRole)}
                                disabled={isCurrent && isUserSuperAdmin}
                                aria-label={`Change role for ${user.name}`}
                                className="h-8 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-[11px] font-bold text-slate-800 transition-colors hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-[#F5A000]/30 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:opacity-60"
                              >
                                <option value="user">User</option>
                                <option value="admin">Admin</option>
                                <option value="superadmin">Super admin</option>
                              </select>
                            ) : (
                              !isUserSuperAdmin && (
                                <button
                                  type="button"
                                  onClick={() => handleRoleChange(user, user.role === 'admin' ? 'user' : 'admin')}
                                  className="h-8 w-full whitespace-nowrap rounded-lg border border-slate-200 bg-white text-[11px] font-bold text-slate-800 transition-colors hover:bg-slate-50"
                                >
                                  {user.role === 'admin' ? 'Demote to User' : 'Promote to Admin'}
                                </button>
                              )
                            )}
                          </div>

                          <div className="flex w-8 justify-center">
                            {!isCurrent && !isUserSuperAdmin && (
                              <button
                                type="button"
                                onClick={() => setUserToDelete(user)}
                                title={`Delete ${user.name}`}
                                aria-label={`Delete ${user.name}`}
                                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-rose-200 bg-rose-50 text-rose-600 transition-colors hover:bg-rose-100"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={isAdminView ? 5 : 4} className="py-12 text-center text-slate-400 font-medium">
                    No {isAdminView ? 'admin' : 'user'} accounts found matching your search.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Menu access popup */}
      {userForPermissions && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs"
          onClick={() => setUserForPermissions(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="menu-access-title"
            onClick={(event) => event.stopPropagation()}
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl animate-fade-in"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
              <div className="flex min-w-0 items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-50 text-[#F5A000] ring-1 ring-amber-100">
                  <KeyRound className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <h3 id="menu-access-title" className="text-lg font-extrabold tracking-tight text-slate-900">
                    Menu access
                  </h3>
                  <p className="truncate text-xs text-slate-500">
                    Sidebar menus <strong className="text-slate-800">{userForPermissions.name}</strong> can open ·{' '}
                    {userForPermissions.email}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setUserForPermissions(null)}
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Counter + quick actions */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 bg-slate-50/70 px-6 py-3">
              <div className="flex items-center gap-3">
                <span className="text-xs font-bold text-slate-700">
                  {selectedPermissions.length} of {MENU_OPTIONS.length} menus selected
                </span>
                <div className="hidden h-1.5 w-28 overflow-hidden rounded-full bg-slate-200 sm:block">
                  <div
                    className="h-full rounded-full bg-[#F5A000] transition-all"
                    style={{ width: `${(selectedPermissions.length / MENU_OPTIONS.length) * 100}%` }}
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setSelectedPermissions(MENU_OPTIONS.map((m) => m.key))}
                  className="h-8 rounded-lg border border-amber-200 bg-amber-50 px-3 text-[11px] font-bold text-amber-800 transition-colors hover:bg-amber-100"
                >
                  Select all
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPermissions([])}
                  className="h-8 rounded-lg border border-slate-200 bg-white px-3 text-[11px] font-bold text-slate-600 transition-colors hover:bg-slate-50"
                >
                  Clear all
                </button>
              </div>
            </div>

            {/* Grouped menu options */}
            <div className="flex-1 space-y-5 overflow-y-auto px-6 py-5">
              {MENU_GROUPS.map((group) => (
                <div key={group.title}>
                  <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-slate-400">{group.title}</p>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {group.options.map((option) => {
                      const isChecked = selectedPermissions.includes(option.key);
                      const OptionIcon = option.icon;
                      return (
                        <button
                          key={option.key}
                          type="button"
                          role="checkbox"
                          aria-checked={isChecked}
                          onClick={() => handleTogglePermission(option.key)}
                          className={`flex items-center gap-3 rounded-xl border px-3 py-2.5 text-left transition-all ${
                            isChecked
                              ? 'border-amber-300 bg-amber-50/70 shadow-2xs'
                              : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                              isChecked ? 'bg-[#F5A000] text-white' : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            <OptionIcon className="h-4 w-4" />
                          </span>
                          <span
                            className={`flex-1 text-xs font-bold ${isChecked ? 'text-slate-900' : 'text-slate-600'}`}
                          >
                            {option.label}
                          </span>
                          <span
                            className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border ${
                              isChecked ? 'border-[#F5A000] bg-[#F5A000] text-white' : 'border-slate-300 bg-white'
                            }`}
                          >
                            {isChecked && <Check className="h-3.5 w-3.5" strokeWidth={3} />}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            {/* Footer */}
            <div className="flex flex-col-reverse gap-3 border-t border-slate-100 bg-white px-6 py-4 sm:flex-row sm:items-center sm:justify-between">
              <p className={`text-[11px] font-semibold ${selectedPermissions.length === 0 ? 'text-rose-600' : 'text-slate-400'}`}>
                {selectedPermissions.length === 0
                  ? 'Select at least one menu to save.'
                  : 'Changes apply the next time this admin loads the panel.'}
              </p>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setUserForPermissions(null)}
                  className="h-10 rounded-xl border border-slate-200 bg-white px-4 text-xs font-bold text-slate-700 transition-colors hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleSavePermissions}
                  disabled={selectedPermissions.length === 0}
                  className="h-10 rounded-xl bg-[#F5A000] px-5 text-xs font-extrabold text-white shadow-sm transition-colors hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Save access
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Delete User Modal */}
      <ConfirmModal
        isOpen={!!userToDelete}
        title="Delete Account"
        message={`Are you sure you want to delete account "${userToDelete?.name}" (${userToDelete?.email})?`}
        confirmText="Delete Account"
        onConfirm={handleDeleteConfirm}
        onCancel={() => setUserToDelete(null)}
      />
    </AdminLayout>
  );
};

export default AdminUsersPage;
