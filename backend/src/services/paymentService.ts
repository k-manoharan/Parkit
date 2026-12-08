import crypto from 'crypto';
import { prisma } from '../database/prismaClient';

export type PaymentOrderStatus = 'PENDING' | 'PAID' | 'FAILED' | 'CANCELLED' | 'REFUNDED';

export interface PaymentOrder {
  orderId: string;
  sessionId: number;
  amount: number;
  currency: string;
  status: PaymentOrderStatus;
  provider: string;
  idempotencyKey: string;
  createdAt: string;
  updatedAt: string;
  transactionRef?: string;
}

export interface PaymentProvider {
  name: string;
  createOrder(sessionId: number, amount: number, currency: string, idempotencyKey: string): Promise<PaymentOrder>;
  verifySignature(orderId: string, paymentId: string, signature: string): boolean;
}

const SANDBOX_SECRET = process.env.PAYMENT_WEBHOOK_SECRET || 'parkit-sandbox-secret-dev-only';

export class SandboxPaymentProvider implements PaymentProvider {
  name = 'SANDBOX';

  async createOrder(
    sessionId: number,
    amount: number,
    currency: string,
    idempotencyKey: string,
  ): Promise<PaymentOrder> {
    const now = new Date().toISOString();
    return {
      orderId: `ord_sbx_${sessionId}_${Date.now()}`,
      sessionId,
      amount,
      currency,
      status: 'PENDING',
      provider: this.name,
      idempotencyKey,
      createdAt: now,
      updatedAt: now,
    };
  }

  verifySignature(orderId: string, paymentId: string, signature: string): boolean {
    const expected = crypto
      .createHmac('sha256', SANDBOX_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
    return expected === signature;
  }

  static generateSandboxSignature(orderId: string, paymentId: string): string {
    return crypto
      .createHmac('sha256', SANDBOX_SECRET)
      .update(`${orderId}|${paymentId}`)
      .digest('hex');
  }
}

export class PaymentService {
  private static provider: PaymentProvider = new SandboxPaymentProvider();
  private static ordersByKey = new Map<string, PaymentOrder>();
  private static ordersById = new Map<string, PaymentOrder>();

  static async createPaymentOrder(sessionId: number, idempotencyKey?: string): Promise<PaymentOrder> {
    const key = idempotencyKey || `session_${sessionId}`;
    const existing = this.ordersByKey.get(key);
    if (existing) return existing;

    const session = await prisma.parkingSession.findUnique({
      where: { session_id: sessionId },
      include: { facility: true },
    });

    if (!session) throw new Error('SESSION_NOT_FOUND');
    if (session.payment_status === 'PAID') throw new Error('ALREADY_PAID');

    const amount = Number(session.parking_fee ?? session.facility.minimum_fee ?? 0);
    const currency = session.facility.currency || 'INR';

    const order = await this.provider.createOrder(sessionId, amount, currency, key);
    this.ordersByKey.set(key, order);
    this.ordersById.set(order.orderId, order);
    return order;
  }

  static async verifyAndCompletePayment(params: {
    orderId: string;
    paymentId: string;
    signature: string;
    status?: PaymentOrderStatus;
  }): Promise<PaymentOrder> {
    const order = this.ordersById.get(params.orderId);
    if (!order) throw new Error('ORDER_NOT_FOUND');

    // Idempotent return if already finalized
    if (order.status === 'PAID') return order;

    const valid = this.provider.verifySignature(params.orderId, params.paymentId, params.signature);
    if (!valid) {
      order.status = 'FAILED';
      order.updatedAt = new Date().toISOString();
      throw new Error('INVALID_SIGNATURE');
    }

    const nextStatus = params.status || 'PAID';
    order.status = nextStatus;
    order.transactionRef = params.paymentId;
    order.updatedAt = new Date().toISOString();

    if (nextStatus === 'PAID') {
      await prisma.parkingSession.update({
        where: { session_id: order.sessionId },
        data: { payment_status: 'PAID' },
      });
    }

    return order;
  }

  static getOrder(orderId: string): PaymentOrder | undefined {
    return this.ordersById.get(orderId);
  }
}
