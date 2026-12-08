import { maskPlate, shouldEmitAlert } from '../../src/services/verificationService';

describe('Module 4: Vehicle Verification & Anomaly Detection', () => {
  it('masks license plates to avoid exposing full plate numbers in logs/alerts', () => {
    expect(maskPlate('KA01AB1234')).toBe('KA******34');
    expect(maskPlate('AB12')).toBe('****');
    expect(maskPlate(undefined)).toBeUndefined();
  });

  it('deduplicates repeated alerts within the cooldown window', () => {
    const key = '1:MISMATCH:99';
    expect(shouldEmitAlert(key, 1000)).toBe(true);
    expect(shouldEmitAlert(key, 5000)).toBe(false);
    expect(shouldEmitAlert(key, 65000)).toBe(true);
  });
});
