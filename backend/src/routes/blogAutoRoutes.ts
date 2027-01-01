import { Router } from 'express';
import {
  addKeywords,
  deleteKeyword,
  getAutoBlog,
  updateAutoBlog,
  writeKeywordNow,
} from '../controllers/blogAutoController.js';
import { authenticate, authorizeRoles } from '../middlewares/authMiddleware.js';

const router = Router();
router.use(authenticate, authorizeRoles('admin', 'superadmin'));

router.get('/', getAutoBlog);
router.put('/', updateAutoBlog);
router.post('/keywords', addKeywords);
router.post('/keywords/:id/write', writeKeywordNow);
router.delete('/keywords/:id', deleteKeyword);

export default router;
