import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import HomePage from './pages/HomePage';
import ProductListingPage from './pages/ProductListingPage';
import CartPage from './pages/CartPage';
import CheckoutPage from './pages/CheckoutPage';
import PaymentResultPage from './pages/PaymentResultPage';
import ContactUsPage from './pages/ContactUsPage';
import PrivacyPolicyPage from './pages/PrivacyPolicyPage';
import RefundPolicyPage from './pages/RefundPolicyPage';
import BlogListPage from './pages/BlogListPage';
import BlogPostPage from './pages/BlogPostPage';
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';
import ForgotPasswordPage from './pages/auth/ForgotPasswordPage';
import ResetPasswordPage from './pages/auth/ResetPasswordPage';
import ChangePasswordPage from './pages/auth/ChangePasswordPage';
import AccountPage from './pages/account/AccountPage';
import MyOrdersPage from './pages/account/MyOrdersPage';
import OrderDetailsPage from './pages/account/OrderDetailsPage';
import GuestOrderPage from './pages/GuestOrderPage';
import ClaimOrdersPage from './pages/account/ClaimOrdersPage';
import ReviewsPage from './pages/ReviewsPage';
import SitemapPage from './pages/SitemapPage';
import ReviewOrderPage from './pages/ReviewOrderPage';
import SlugResolver from './routes/SlugResolver';
import ScrollToTop from './components/common/ScrollToTop';
import MetaPixelTracker from './components/common/MetaPixelTracker';
import RecentPurchaseToast from './components/common/RecentPurchaseToast';
import FriendWelcome from './components/common/FriendWelcome';
import CommunityPopup from './components/common/CommunityPopup';

import ProtectedRoute from './components/auth/ProtectedRoute';
import AdminRoute from './components/auth/AdminRoute';
import GuestRoute from './components/auth/GuestRoute';

import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminProductsPage from './pages/admin/AdminProductsPage';
import AdminDraftProductsPage from './pages/admin/AdminDraftProductsPage';
import AddProductPage from './pages/admin/AddProductPage';
import EditProductPage from './pages/admin/EditProductPage';
import AdminCatalogPage from './pages/admin/AdminCatalogPage';
import AdminBannersPage from './pages/admin/AdminBannersPage';
import AdminSalesOffersPage from './pages/admin/AdminSalesOffersPage';
import ReferPage from './pages/ReferPage';
import AdminCommunityPopupPage from './pages/admin/AdminCommunityPopupPage';
import AdminSubscribersPage from './pages/admin/AdminSubscribersPage';
import AdminBlogPage from './pages/admin/AdminBlogPage';
import AdminBlogAutoPage from './pages/admin/AdminBlogAutoPage';
import AdminBlogCategoriesPage from './pages/admin/AdminBlogCategoriesPage';
import AdminBlogEditorPage from './pages/admin/AdminBlogEditorPage';
import AdminCouponsPage from './pages/admin/AdminCouponsPage';
import AdminUsersPage from './pages/admin/AdminUsersPage';
import AdminOrdersPage from './pages/admin/AdminOrdersPage';
import AdminCartsPage from './pages/admin/AdminCartsPage';
import AdminProfilePage from './pages/admin/AdminProfilePage';
import AdminReviewsPage from './pages/admin/AdminReviewsPage';
import AdminReviewRequestsPage from './pages/admin/AdminReviewRequestsPage';

import { AuthProvider } from './context/AuthContext';
import { ProductProvider } from './context/ProductContext';
import { CategoryProvider } from './context/CategoryContext';
import { CouponProvider } from './context/CouponContext';
import { CartProvider } from './context/CartContext';
import { LanguageProvider } from './context/LanguageContext';

function App() {
  return (
    <AuthProvider>
      <ProductProvider>
        <CategoryProvider>
          <CouponProvider>
            <CartProvider>
              <Router>
                <LanguageProvider>
                <ScrollToTop />
                <MetaPixelTracker />
                <RecentPurchaseToast />
                <CommunityPopup />
                <FriendWelcome />
                <Routes>
                  {/* Public General Routes */}
                  <Route path="/" element={<HomePage />} />
                  <Route
                    path="/login"
                    element={
                      <GuestRoute>
                        <LoginPage />
                      </GuestRoute>
                    }
                  />
                  <Route
                    path="/register"
                    element={
                      <GuestRoute>
                        <RegisterPage />
                      </GuestRoute>
                    }
                  />
                  <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                  <Route path="/reset-password" element={<ResetPasswordPage />} />
                  <Route path="/cart" element={<CartPage />} />
                  {/* Signed-in users or guests (?guest=1); CheckoutPage sends others to /login */}
                  <Route path="/refer" element={<ReferPage />} />
                  <Route path="/checkout" element={<CheckoutPage />} />
                  <Route path="/order/:orderId" element={<GuestOrderPage />} />
                  <Route path="/claim-orders" element={<ClaimOrdersPage />} />
                  <Route path="/reviews" element={<ReviewsPage />} />
                  <Route path="/customer-reviews" element={<Navigate to="/reviews" replace />} />
                  <Route path="/review-order" element={<ReviewOrderPage />} />
                  <Route path="/sitemap" element={<SitemapPage />} />
                  <Route path="/contact-us" element={<ContactUsPage />} />
                  <Route path="/contact" element={<ContactUsPage />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
                  <Route path="/return-and-refund-policy" element={<RefundPolicyPage />} />
                  <Route path="/refund-policy" element={<Navigate to="/return-and-refund-policy" replace />} />
                  <Route path="/payment/result/:merchantOrderId" element={<PaymentResultPage />} />
                  <Route path="/blog" element={<BlogListPage />} />
                  <Route path="/blog/:slug" element={<BlogPostPage />} />
                  <Route path="/products" element={<ProductListingPage />} />
                  <Route path="/category/:categorySlug" element={<ProductListingPage />} />

                  {/* User Protected Routes */}
                  <Route
                    path="/account"
                    element={
                      <ProtectedRoute>
                        <AccountPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/password"
                    element={
                      <ProtectedRoute>
                        <ChangePasswordPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/orders"
                    element={
                      <ProtectedRoute>
                        <MyOrdersPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/account/orders/:orderId"
                    element={
                      <ProtectedRoute>
                        <OrderDetailsPage />
                      </ProtectedRoute>
                    }
                  />

                  <Route
                    path="/my-orders/:orderId"
                    element={
                      <ProtectedRoute>
                        <OrderDetailsPage />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/my-orders"
                    element={<Navigate to="/account/orders" replace />}
                  />


                  {/* Admin Protected Routes */}
                  <Route
                    path="/admin/dashboard"
                    element={
                      <AdminRoute>
                        <AdminDashboardPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/products"
                    element={
                      <AdminRoute>
                        <AdminProductsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/products/drafts"
                    element={
                      <AdminRoute>
                        <AdminDraftProductsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/products/add"
                    element={
                      <AdminRoute>
                        <AddProductPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/products/:id/edit"
                    element={
                      <AdminRoute>
                        <EditProductPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/banners"
                    element={
                      <AdminRoute>
                        <AdminBannersPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/review-requests"
                    element={
                      <AdminRoute>
                        <AdminReviewRequestsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/sales-offers"
                    element={
                      <AdminRoute>
                        <AdminSalesOffersPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/whatsapp-popup"
                    element={
                      <AdminRoute>
                        <AdminCommunityPopupPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/subscribers"
                    element={
                      <AdminRoute>
                        <AdminSubscribersPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/blog"
                    element={
                      <AdminRoute>
                        <AdminBlogPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/blog/auto"
                    element={
                      <AdminRoute>
                        <AdminBlogAutoPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/blog/categories"
                    element={
                      <AdminRoute>
                        <AdminBlogCategoriesPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/blog/new"
                    element={
                      <AdminRoute>
                        <AdminBlogEditorPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/blog/:id/edit"
                    element={
                      <AdminRoute>
                        <AdminBlogEditorPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/catalog"
                    element={
                      <AdminRoute>
                        <AdminCatalogPage />
                      </AdminRoute>
                    }
                  />
                  <Route path="/admin/brands" element={<Navigate to="/admin/catalog" replace />} />
                  <Route path="/admin/categories" element={<Navigate to="/admin/catalog" replace />} />
                  <Route
                    path="/admin/coupons"
                    element={
                      <AdminRoute>
                        <AdminCouponsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/users"
                    element={
                      <AdminRoute>
                        <AdminUsersPage defaultTab="users" />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/admins"
                    element={
                      <AdminRoute>
                        <AdminUsersPage defaultTab="admins" />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/orders"
                    element={
                      <AdminRoute>
                        <AdminOrdersPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/carts"
                    element={
                      <AdminRoute>
                        <AdminCartsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/reviews"
                    element={
                      <AdminRoute>
                        <AdminReviewsPage />
                      </AdminRoute>
                    }
                  />
                  <Route
                    path="/admin/profile"
                    element={
                      <AdminRoute>
                        <AdminProfilePage />
                      </AdminRoute>
                    }
                  />

                  {/* Dynamic Root-Level Slug Resolver for Categories & Products */}
                  <Route path="/products/:slug" element={<SlugResolver />} />
                  <Route path="/product/:slug" element={<SlugResolver />} />
                  <Route path="/:slug" element={<SlugResolver />} />
                  <Route path="*" element={<SlugResolver />} />
                </Routes>
                </LanguageProvider>
              </Router>
            </CartProvider>
          </CouponProvider>
        </CategoryProvider>
      </ProductProvider>
    </AuthProvider>
  );
}

export default App;
