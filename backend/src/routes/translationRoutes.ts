import { Router } from 'express';
import { getTranslations } from '../controllers/translationController.js';

const router = Router();

router.get('/:language/:kind', getTranslations);
router.get('/:language/:kind/:slug', getTranslations);

export default router;
