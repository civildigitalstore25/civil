import { Router } from 'express';
import {
  createOrder,
  getMyOrders,
  getOrderById,
  getAdminOrders,
  updateOrderStatus,
  getRecentPurchases,
  getTopProducts,
  getGuestOrder,
  requestClaimOrders,
  confirmClaimOrders,
  resendOrderAccess,
} from '../controllers/orderController.js';
import { rateLimit } from 'express-rate-limit';
import {
  authenticate,
  optionalAuthenticate,
  authorizeRoles,
} from '../middlewares/authMiddleware.js';

const router = Router();
const guestLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please try again later.' },
});

// Manual order entry - admin only. Customer orders are created exclusively by
// POST /api/payments/phonepe/initiate (server-computed amounts, Pending until PhonePe confirms).
router.post('/', authenticate, authorizeRoles('admin', 'superadmin'), createOrder);

// Authenticated user gets their purchase history
router.get('/my-orders', authenticate, getMyOrders);

// Admin lists all orders with search/filtering
router.get('/admin', authenticate, authorizeRoles('admin', 'superadmin'), getAdminOrders);

// Public social-proof toast (must be before /:id)
router.get('/recent-purchases', getRecentPurchases);

// Public best-selling order for the home page banner (must be before /:id)
router.get('/top-products', getTopProducts);

// Guest order page (secret token link from the order email) - must be before /:id
router.get('/guest/:orderId', guestLimiter, getGuestOrder);

// Signed-in user attaches past guest orders placed with their email (confirmed via an emailed link)
router.post('/claim/request', guestLimiter, authenticate, requestClaimOrders);
router.post('/claim/confirm', guestLimiter, confirmClaimOrders);

// Get single order details
router.get('/:id', optionalAuthenticate, getOrderById);

// Admin re-sends the customer their view / download link
router.post('/:id/resend-access', authenticate, authorizeRoles('admin', 'superadmin'), resendOrderAccess);

// Admin updates order status
router.patch('/:id/status', authenticate, authorizeRoles('admin', 'superadmin'), updateOrderStatus);

export default router;

