import { CameraHealthService } from '../../src/services/cameraHealthService';

describe('Module 5: Computer Vision Reliability & Camera Health', () => {
  beforeEach(() => {
    CameraHealthService.clearStore();
  });

  it('marks camera NOT_CONFIGURED when stream_url is missing', () => {
    const t = CameraHealthService.recordHeartbeat(1, { hasStreamUrl: false });
    expect(t.state).toBe('NOT_CONFIGURED');
  });

  it('marks camera DEGRADED on high latency or repeated stale frames', () => {
    const highLat = CameraHealthService.recordHeartbeat(2, { latencyMs: 2500, frameHash: 'h1' });
    expect(highLat.state).toBe('DEGRADED');

    for (let i = 0; i < 6; i++) {
      CameraHealthService.recordHeartbeat(3, { latencyMs: 100, frameHash: 'same-hash' });
    }
    expect(CameraHealthService.getOrInit(3).state).toBe('DEGRADED');
  });

  it('marks camera OFFLINE after 3 consecutive failures and recovers on success', () => {
    CameraHealthService.recordHeartbeat(4, { error: 'Timeout 1' });
    CameraHealthService.recordHeartbeat(4, { error: 'Timeout 2' });
    expect(CameraHealthService.getOrInit(4).state).toBe('DEGRADED');

    CameraHealthService.recordHeartbeat(4, { error: 'Timeout 3' });
    expect(CameraHealthService.getOrInit(4).state).toBe('OFFLINE');

    const recovered = CameraHealthService.recordHeartbeat(4, { latencyMs: 120, frameHash: 'fresh' });
    expect(recovered.state).toBe('ONLINE');
    expect(recovered.consecutiveFailures).toBe(0);
  });
});
