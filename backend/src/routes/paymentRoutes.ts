import { Router } from 'express';
import { rateLimit } from 'express-rate-limit';
import { getPhonePePaymentStatus, initiatePhonePePayment, phonePeWebhook } from '../controllers/paymentController.js';
import { optionalAuthenticate } from '../middlewares/authMiddleware.js';
import { AUTH } from '../constants/auth.js';

const router = Router();

// Guests can check out too, so limit how many orders one IP can start (signed-in users are not limited).
const initiateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  skip: (req) => Boolean(req.cookies?.[AUTH.cookieName] || req.headers.authorization),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { success: false, message: 'Too many checkout attempts. Please wait a few minutes and try again.' },
});

router.post('/phonepe/initiate', initiateLimiter, optionalAuthenticate, initiatePhonePePayment);
router.get('/phonepe/status/:merchantOrderId', optionalAuthenticate, getPhonePePaymentStatus);
router.post('/phonepe/webhook', phonePeWebhook);

export default router;
