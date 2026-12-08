import { Request, Response } from 'express';
import { SessionService } from '../services/sessionService';
import { HTTP_STATUS } from '../config/constants';
import { prisma } from '../database/prismaClient';
import { calculateParkingFee } from '../services/feeCalculator';

export class SessionController {
  static async getActiveSessions(req: Request, res: Response) {
    try {
      const facilityId = req.query.facilityId ? Number(req.query.facilityId) : undefined;
      const sessions = await SessionService.getActiveSessions(facilityId);
      return res.status(HTTP_STATUS.OK).json(sessions);
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async getHistory(req: Request, res: Response) {
    try {
      const facilityId = req.query.facilityId ? Number(req.query.facilityId) : undefined;
      const userId = (req as any).user?.user_id || (req.query.userId ? Number(req.query.userId) : undefined);
      const sessions = await SessionService.getHistory({ facilityId, userId });
      return res.status(HTTP_STATUS.OK).json(sessions);
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async searchVehicles(req: Request, res: Response) {
    try {
      const q = String(req.query.q || '');
      const vehicles = await SessionService.searchVehicles(q);
      return res.status(HTTP_STATUS.OK).json(vehicles);
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async confirmEntry(req: Request, res: Response) {
    try {
      const sessionId = Number(req.params.id);
      const session = await SessionService.confirmEntry(sessionId);
      return res.status(HTTP_STATUS.OK).json(session);
    } catch (error: any) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: error.message });
    }
  }

  static async confirmExit(req: Request, res: Response) {
    try {
      const sessionId = Number(req.params.id);
      const session = await SessionService.confirmExit(sessionId);
      return res.status(HTTP_STATUS.OK).json(session);
    } catch (error: any) {
      return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: error.message });
    }
  }

  static async estimateFee(req: Request, res: Response) {
    try {
      const facilityId = Number(req.query.facilityId);
      const durationMinutes = Number(req.query.durationMinutes || 60);
      if (!facilityId || isNaN(facilityId)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Valid facilityId is required' });
      }
      const facility = await prisma.facility.findUnique({ where: { facility_id: facilityId } });
      if (!facility) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Facility not found' });
      }
      const estimatedFee = calculateParkingFee({
        durationMinutes,
        gracePeriodMinutes: facility.grace_period_minutes,
        hourlyRate: Number(facility.hourly_rate),
        minimumFee: Number(facility.minimum_fee),
      });
      return res.status(HTTP_STATUS.OK).json({
        facilityId: facility.facility_id,
        durationMinutes,
        estimatedFee,
        isEstimate: true,
        currency: facility.currency,
        pricingRule: {
          hourlyRate: Number(facility.hourly_rate),
          gracePeriodMinutes: facility.grace_period_minutes,
          minimumFee: Number(facility.minimum_fee),
        },
      });
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async cancelReservation(req: Request, res: Response) {
    try {
      const sessionId = Number(req.params.id);
      if (!sessionId || isNaN(sessionId)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Invalid sessionId' });
      }
      const session = await prisma.parkingSession.findUnique({ where: { session_id: sessionId } });
      if (!session) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Session not found' });
      }
      if (session.status !== 'RESERVED') {
        return res.status(HTTP_STATUS.CONFLICT).json({ error: `Cannot cancel session in ${session.status} state` });
      }
      const updated = await prisma.$transaction(async (tx) => {
        await tx.parkingSlot.update({
          where: { slot_id: session.slot_id },
          data: { status: 'AVAILABLE', last_status_updated_at: new Date() },
        });
        return tx.parkingSession.update({
          where: { session_id: sessionId },
          data: { status: 'CANCELLED' },
        });
      });
      return res.status(HTTP_STATUS.OK).json({ success: true, session: updated });
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async getReceipt(req: Request, res: Response) {
    try {
      const sessionId = Number(req.params.id);
      if (!sessionId || isNaN(sessionId)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Invalid sessionId' });
      }
      const session = await prisma.parkingSession.findUnique({
        where: { session_id: sessionId },
        include: { facility: true, slot: { include: { zone: true } }, vehicle: true },
      });
      if (!session) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Session not found' });
      }
      const elapsedMinutes =
        session.duration_minutes ??
        (session.entry_time ? Math.max(0, Math.round((Date.now() - session.entry_time.getTime()) / 60000)) : 0);
      const computedFee =
        session.parking_fee !== null
          ? Number(session.parking_fee)
          : calculateParkingFee({
              durationMinutes: elapsedMinutes,
              gracePeriodMinutes: session.facility.grace_period_minutes,
              hourlyRate: Number(session.facility.hourly_rate),
              minimumFee: Number(session.facility.minimum_fee),
            });
      return res.status(HTTP_STATUS.OK).json({
        receiptNumber: `PKT-${session.session_id}`,
        sessionId: session.session_id,
        status: session.status,
        paymentStatus: session.payment_status,
        facilityName: session.facility.name,
        slotCode: session.slot.slot_code,
        zoneName: session.slot.zone.name,
        licensePlate: session.vehicle.license_plate,
        entryTime: session.entry_time,
        exitTime: session.exit_time,
        durationMinutes: elapsedMinutes,
        isEstimate: session.status !== 'COMPLETED',
        amount: computedFee,
        currency: session.facility.currency,
      });
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }
}
