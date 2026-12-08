export type CameraHealthState = 'ONLINE' | 'DEGRADED' | 'OFFLINE' | 'NOT_CONFIGURED';

export interface CameraHealthTelemetry {
  cameraId: number;
  state: CameraHealthState;
  lastFrameAt: string | null;
  processingLatencyMs: number | null;
  consecutiveFailures: number;
  staleFrameCount: number;
  lastFrameHash?: string;
  recentErrors: string[];
}

const healthStore = new Map<number, CameraHealthTelemetry>();
const MAX_ERRORS = 10;
const STALE_THRESHOLD = 5;
const LATENCY_DEGRADED_MS = 2000;
const FAILURE_OFFLINE_THRESHOLD = 3;

export class CameraHealthService {
  static getOrInit(cameraId: number, hasStreamUrl = true): CameraHealthTelemetry {
    const existing = healthStore.get(cameraId);
    if (existing) return existing;
    const init: CameraHealthTelemetry = {
      cameraId,
      state: hasStreamUrl ? 'ONLINE' : 'NOT_CONFIGURED',
      lastFrameAt: null,
      processingLatencyMs: null,
      consecutiveFailures: 0,
      staleFrameCount: 0,
      recentErrors: [],
    };
    healthStore.set(cameraId, init);
    return init;
  }

  static recordHeartbeat(
    cameraId: number,
    payload: {
      hasStreamUrl?: boolean;
      latencyMs?: number;
      frameHash?: string;
      error?: string;
    },
  ): CameraHealthTelemetry {
    const entry = this.getOrInit(cameraId, payload.hasStreamUrl ?? true);

    if (payload.hasStreamUrl === false) {
      entry.state = 'NOT_CONFIGURED';
      return entry;
    }

    if (payload.error) {
      entry.consecutiveFailures += 1;
      entry.recentErrors = [payload.error, ...entry.recentErrors].slice(0, MAX_ERRORS);
      entry.state = entry.consecutiveFailures >= FAILURE_OFFLINE_THRESHOLD ? 'OFFLINE' : 'DEGRADED';
      return entry;
    }

    // Successful frame
    entry.consecutiveFailures = 0;
    entry.lastFrameAt = new Date().toISOString();
    entry.processingLatencyMs = payload.latencyMs ?? null;

    if (payload.frameHash && entry.lastFrameHash === payload.frameHash) {
      entry.staleFrameCount += 1;
    } else {
      entry.staleFrameCount = 0;
      entry.lastFrameHash = payload.frameHash;
    }

    if (entry.staleFrameCount >= STALE_THRESHOLD || (payload.latencyMs !== undefined && payload.latencyMs > LATENCY_DEGRADED_MS)) {
      entry.state = 'DEGRADED';
    } else {
      entry.state = 'ONLINE';
    }

    return entry;
  }

  static clearStore() {
    healthStore.clear();
  }
}
