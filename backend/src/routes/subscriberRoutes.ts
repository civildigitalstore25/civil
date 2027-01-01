import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { listSubscribers, removeSubscriber, subscribe } from '../controllers/subscriberController.js';
import { authenticate, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = Router();
const admins = [authenticate, authorizeRoles('admin', 'superadmin')] as const;
const subscribeLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many tries. Please wait a few minutes and try again.' },
});

router.post('/', subscribeLimiter, subscribe);
router.get('/', ...admins, listSubscribers);
router.delete('/:id', ...admins, removeSubscriber);

export default router;
