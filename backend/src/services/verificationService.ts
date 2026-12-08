import { prisma } from '../database/prismaClient';
import { AlertService } from './alertService';

export type VerificationStatus =
  | 'VERIFIED'
  | 'NEEDS_REVIEW'
  | 'MISMATCH_REVIEW'
  | 'NO_ACTIVE_SESSION'
  | 'DUPLICATE_ENTRY';

export interface GateVerificationInput {
  facilityId: number;
  gateId: number;
  direction: 'ENTRY' | 'EXIT';
  recognizedPlate?: string;
  ocrConfidence?: number;
  sessionId?: number;
}

export interface GateVerificationResult {
  status: VerificationStatus;
  requiresManualReview: boolean;
  message: string;
  maskedPlate?: string;
  sessionId?: number;
  anomalyType?: string;
}

const OCR_CONFIDENCE_THRESHOLD = 0.75;
const ALERT_COOLDOWN_MS = 60_000;
const recentAlerts = new Map<string, number>();

export function maskPlate(plate?: string): string | undefined {
  if (!plate) return undefined;
  const clean = plate.trim().toUpperCase();
  if (clean.length <= 4) return '****';
  return `${clean.slice(0, 2)}${'*'.repeat(Math.max(2, clean.length - 4))}${clean.slice(-2)}`;
}

export function shouldEmitAlert(key: string, now = Date.now()): boolean {
  const last = recentAlerts.get(key);
  if (last && now - last < ALERT_COOLDOWN_MS) return false;
  recentAlerts.set(key, now);
  return true;
}

export class VerificationService {
  static async verifyGateVehicle(input: GateVerificationInput): Promise<GateVerificationResult> {
    const masked = maskPlate(input.recognizedPlate);
    const confidence = input.ocrConfidence ?? 1.0;

    // 1. Low OCR confidence -> review state instead of hard rejection
    if (input.recognizedPlate && confidence < OCR_CONFIDENCE_THRESHOLD) {
      const key = `${input.facilityId}:LOW_CONFIDENCE:${input.gateId}`;
      if (shouldEmitAlert(key)) {
        await AlertService.raiseAlert({
          facility_id: input.facilityId,
          alert_type: 'LOW_CONFIDENCE_DETECTION',
          severity: 'WARNING',
          related_gate_id: input.gateId,
          message: `Uncertain plate recognition at Gate #${input.gateId} (${masked}, confidence ${Math.round(confidence * 100)}%) — manual review recommended.`,
        }).catch(() => {});
      }
      return {
        status: 'NEEDS_REVIEW',
        requiresManualReview: true,
        message: 'Low OCR confidence; routed to manual review.',
        maskedPlate: masked,
      };
    }

    // 2. Look up session if provided or by plate
    const session = input.sessionId
      ? await prisma.parkingSession.findUnique({
          where: { session_id: input.sessionId },
          include: { vehicle: true },
        })
      : input.recognizedPlate
        ? await prisma.parkingSession.findFirst({
            where: {
              facility_id: input.facilityId,
              vehicle: { license_plate: input.recognizedPlate.toUpperCase() },
              status: { in: ['RESERVED', 'ACTIVE'] },
            },
            include: { vehicle: true },
            orderBy: { created_at: 'desc' },
          })
        : null;

    if (!session) {
      if (input.direction === 'EXIT') {
        const key = `${input.facilityId}:EXIT_NO_SESSION:${input.gateId}`;
        if (shouldEmitAlert(key)) {
          await AlertService.raiseAlert({
            facility_id: input.facilityId,
            alert_type: 'OTHER',
            severity: 'WARNING',
            related_gate_id: input.gateId,
            message: `Unusual parking activity: exit attempt at Gate #${input.gateId} without an active session (${masked || 'unknown plate'}).`,
          }).catch(() => {});
        }
      }
      return {
        status: 'NO_ACTIVE_SESSION',
        requiresManualReview: input.direction === 'EXIT',
        message: 'No active or reserved session found for this vehicle.',
        maskedPlate: masked,
        anomalyType: input.direction === 'EXIT' ? 'EXIT_WITHOUT_SESSION' : 'UNREGISTERED_ENTRY',
      };
    }

    // 3. Duplicate entry scan
    if (input.direction === 'ENTRY' && session.status === 'ACTIVE') {
      return {
        status: 'DUPLICATE_ENTRY',
        requiresManualReview: false,
        message: 'Vehicle already has an active session in this facility.',
        maskedPlate: masked,
        sessionId: session.session_id,
        anomalyType: 'DUPLICATE_ENTRY_SCAN',
      };
    }

    // 4. Plate mismatch check
    if (
      input.recognizedPlate &&
      session.vehicle?.license_plate &&
      input.recognizedPlate.trim().toUpperCase() !== session.vehicle.license_plate.trim().toUpperCase()
    ) {
      const key = `${input.facilityId}:MISMATCH:${session.session_id}`;
      if (shouldEmitAlert(key)) {
        await AlertService.raiseAlert({
          facility_id: input.facilityId,
          alert_type: 'OTHER',
          severity: 'WARNING',
          related_gate_id: input.gateId,
          related_session_id: session.session_id,
          message: `Verification mismatch at Gate #${input.gateId} for session #${session.session_id} (${masked}).`,
        }).catch(() => {});
      }
      return {
        status: 'MISMATCH_REVIEW',
        requiresManualReview: true,
        message: 'Verification mismatch between recognized plate and session record.',
        maskedPlate: masked,
        sessionId: session.session_id,
        anomalyType: 'VERIFICATION_MISMATCH',
      };
    }

    return {
      status: 'VERIFIED',
      requiresManualReview: false,
      message: 'Vehicle verified against active parking session.',
      maskedPlate: masked,
      sessionId: session.session_id,
    };
  }
}
