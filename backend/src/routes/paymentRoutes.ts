import { Router } from 'express';
import { PaymentController } from '../controllers/paymentController';
import { authMiddleware } from '../middleware/authMiddleware';

const router = Router();

router.use(authMiddleware);
router.post('/orders', PaymentController.createOrder);
router.post('/verify', PaymentController.verifyPayment);

export default router;
