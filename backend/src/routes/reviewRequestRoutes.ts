import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  getOrderToReview,
  getReviewRequestSettings,
  sendTestReviewRequest,
  stopReviewRequests,
  submitOrderReview,
  updateReviewRequestSettings,
} from '../controllers/reviewRequestController.js';
import { authenticate, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = Router();
const admins = [authenticate, authorizeRoles('admin', 'superadmin')] as const;
const buyerLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests. Please wait a few minutes and try again.' },
});

// Buyers, from the link in the email (no login)
router.get('/order', buyerLimiter, getOrderToReview);
router.post('/order', buyerLimiter, submitOrderReview);
router.post('/stop', buyerLimiter, stopReviewRequests);

router.get('/manage', ...admins, getReviewRequestSettings);
router.put('/', ...admins, updateReviewRequestSettings);
router.post('/test', ...admins, sendTestReviewRequest);

export default router;
