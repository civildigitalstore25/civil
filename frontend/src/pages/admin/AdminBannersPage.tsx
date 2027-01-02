import React from 'react';
import AdminLayout from '../../components/admin/AdminLayout';
import BannerProductsEditor from '../../components/admin/BannerProductsEditor';

export const AdminBannersPage: React.FC = () => (
  <AdminLayout title="Homepage Banners">
    <BannerProductsEditor />
  </AdminLayout>
);

export default AdminBannersPage;
