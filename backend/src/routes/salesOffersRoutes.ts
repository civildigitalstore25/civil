import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import {
  checkFriendCode,
  getMyReferral,
  getSalesOffers,
  getSalesOfferSettings,
  updateSalesOfferSettings,
} from '../controllers/salesOffersController.js';
import { authenticate, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = Router();
const admins = [authenticate, authorizeRoles('admin', 'superadmin')] as const;

const codeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many attempts. Please wait a few minutes and try again.' },
});

router.get('/', getSalesOffers);
router.get('/friend/:code', codeLimiter, checkFriendCode);
router.get('/mine', authenticate, getMyReferral);
router.get('/manage', ...admins, getSalesOfferSettings);
router.put('/', ...admins, updateSalesOfferSettings);

export default router;
