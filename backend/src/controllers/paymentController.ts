import { Request, Response } from 'express';
import { HTTP_STATUS } from '../config/constants';
import { PaymentService } from '../services/paymentService';

export class PaymentController {
  static async createOrder(req: Request, res: Response) {
    try {
      const sessionId = Number(req.body.sessionId);
      const idempotencyKey = req.body.idempotencyKey ? String(req.body.idempotencyKey) : undefined;
      if (!sessionId || isNaN(sessionId)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Valid sessionId is required' });
      }
      const order = await PaymentService.createPaymentOrder(sessionId, idempotencyKey);
      return res.status(HTTP_STATUS.CREATED).json(order);
    } catch (error: any) {
      if (error.message === 'SESSION_NOT_FOUND') {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Parking session not found' });
      }
      if (error.message === 'ALREADY_PAID') {
        return res.status(HTTP_STATUS.CONFLICT).json({ error: 'Session is already paid' });
      }
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async verifyPayment(req: Request, res: Response) {
    try {
      const { orderId, paymentId, signature, status } = req.body;
      if (!orderId || !paymentId || !signature) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({
          error: 'Missing required fields: orderId, paymentId, signature',
        });
      }
      const order = await PaymentService.verifyAndCompletePayment({
        orderId: String(orderId),
        paymentId: String(paymentId),
        signature: String(signature),
        status,
      });
      return res.status(HTTP_STATUS.OK).json(order);
    } catch (error: any) {
      if (error.message === 'ORDER_NOT_FOUND') {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Payment order not found' });
      }
      if (error.message === 'INVALID_SIGNATURE') {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Invalid payment signature' });
      }
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }
}
