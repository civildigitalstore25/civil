import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  countCommunityPopupEvent,
  getCommunityPopup,
  getCommunityPopupSettings,
  getCommunityPopupStats,
  updateCommunityPopup,
} from '../controllers/communityPopupController.js';
import { authenticate, authorizeRoles, optionalAuthenticate } from '../middlewares/authMiddleware.js';

const router = Router();
// Generous, because many phones can share one address. It only stops someone from flooding the numbers.
const countLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many requests.' },
});
const admins = [authenticate, authorizeRoles('admin', 'superadmin')] as const;

router.get('/', getCommunityPopup);
router.post('/count', countLimiter, optionalAuthenticate, countCommunityPopupEvent);
router.get('/stats', ...admins, getCommunityPopupStats);
router.get('/manage', ...admins, getCommunityPopupSettings);
router.put('/', ...admins, updateCommunityPopup);

export default router;
