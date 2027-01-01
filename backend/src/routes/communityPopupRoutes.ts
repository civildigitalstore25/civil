import { Router } from 'express';
import {
  getCommunityPopup,
  getCommunityPopupSettings,
  updateCommunityPopup,
} from '../controllers/communityPopupController.js';
import { authenticate, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = Router();
const admins = [authenticate, authorizeRoles('admin', 'superadmin')] as const;

router.get('/', getCommunityPopup);
router.get('/manage', ...admins, getCommunityPopupSettings);
router.put('/', ...admins, updateCommunityPopup);

export default router;
