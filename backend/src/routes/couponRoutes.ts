import { Router } from 'express';
import {
  getCoupons,
  getCouponById,
  createCoupon,
  updateCoupon,
  deleteCoupon,
  toggleCouponStatus,
  validateCoupon,
} from '../controllers/couponController.js';
import { authenticate, authorizeRoles, optionalAuthenticate } from '../middlewares/authMiddleware.js';

const router = Router();

// Public / User checkout route
router.post('/validate', optionalAuthenticate, validateCoupon);

// Admin routes. Reading is admin-only too: the list holds every coupon code.
router.get('/', authenticate, authorizeRoles('admin', 'superadmin'), getCoupons);
router.get('/:id', authenticate, authorizeRoles('admin', 'superadmin'), getCouponById);
router.post('/', authenticate, authorizeRoles('admin', 'superadmin'), createCoupon);
router.put('/:id', authenticate, authorizeRoles('admin', 'superadmin'), updateCoupon);
router.delete('/:id', authenticate, authorizeRoles('admin', 'superadmin'), deleteCoupon);
router.patch('/:id/status', authenticate, authorizeRoles('admin', 'superadmin'), toggleCouponStatus);

export default router;
