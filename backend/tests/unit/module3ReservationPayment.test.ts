import { calculateParkingFee } from '../../src/services/feeCalculator';
import { SandboxPaymentProvider } from '../../src/services/paymentService';

describe('Module 3: Reservation, Fee Estimate & Digital Payment', () => {
  describe('Transparent Fee Calculation', () => {
    it('applies minimum fee within grace period', () => {
      const fee = calculateParkingFee({
        durationMinutes: 10,
        gracePeriodMinutes: 15,
        hourlyRate: 40,
        minimumFee: 20,
      });
      expect(fee).toBe(20);
    });

    it('rounds up partial hours after grace period', () => {
      const fee = calculateParkingFee({
        durationMinutes: 90,
        gracePeriodMinutes: 15,
        hourlyRate: 50,
        minimumFee: 20,
      });
      // 90 - 15 = 75 mins -> 2 hours -> 100
      expect(fee).toBe(100);
    });
  });

  describe('SandboxPaymentProvider signature verification', () => {
    it('verifies valid HMAC-SHA256 signature and rejects tampered signatures', () => {
      const provider = new SandboxPaymentProvider();
      const orderId = 'ord_sbx_1_12345';
      const paymentId = 'pay_sbx_999';
      const validSig = SandboxPaymentProvider.generateSandboxSignature(orderId, paymentId);

      expect(provider.verifySignature(orderId, paymentId, validSig)).toBe(true);
      expect(provider.verifySignature(orderId, paymentId, 'tampered-sig')).toBe(false);
    });
  });
});
