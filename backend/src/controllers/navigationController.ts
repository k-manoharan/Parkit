import { Request, Response } from 'express';
import { HTTP_STATUS } from '../config/constants';
import { prisma } from '../database/prismaClient';
import { MapValidationError, NavigationService } from '../services/navigationService';

export class NavigationController {
  static async getFacilityMap(req: Request, res: Response) {
    try {
      const facilityId = Number(req.params.facilityId);
      if (!facilityId || isNaN(facilityId)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Invalid facilityId' });
      }

      const facility = await prisma.facility.findUnique({
        where: { facility_id: facilityId },
        include: {
          zones: { where: { is_active: true } },
          gates: true,
          parking_slots: { where: { is_active: true } },
        },
      });

      if (!facility) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Facility not found' });
      }

      return res.status(HTTP_STATUS.OK).json({
        facilityId: facility.facility_id,
        facilityName: facility.name,
        map: facility.navigation_map || null,
        zones: facility.zones,
        gates: facility.gates,
        slots: facility.parking_slots,
      });
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async saveFacilityMap(req: Request, res: Response) {
    try {
      const facilityId = Number(req.params.facilityId);
      if (!facilityId || isNaN(facilityId)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Invalid facilityId' });
      }

      const facility = await prisma.facility.findUnique({
        where: { facility_id: facilityId },
      });
      if (!facility) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Facility not found' });
      }

      const saved = await NavigationService.saveFacilityMap(facilityId, req.body);
      return res.status(HTTP_STATUS.OK).json({ success: true, map: saved });
    } catch (error: any) {
      if (error instanceof MapValidationError) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: error.message });
      }
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }

  static async getSessionNavigation(req: Request, res: Response) {
    try {
      const sessionId = Number(req.params.sessionId);
      if (!sessionId || isNaN(sessionId)) {
        return res.status(HTTP_STATUS.BAD_REQUEST).json({ error: 'Invalid sessionId' });
      }

      const session = await prisma.parkingSession.findUnique({
        where: { session_id: sessionId },
        include: {
          slot: { include: { zone: true } },
          entry_gate: true,
          facility: true,
        },
      });

      if (!session) {
        return res.status(HTTP_STATUS.NOT_FOUND).json({ error: 'Session not found' });
      }

      const map = await NavigationService.getFacilityMap(session.facility_id);
      const route = NavigationService.computeRoute(map, session.entry_gate_id, session.slot_id);

      return res.status(HTTP_STATUS.OK).json({
        sessionId: session.session_id,
        facilityId: session.facility_id,
        facilityName: session.facility.name,
        slotCode: session.slot.slot_code,
        zoneName: session.slot.zone.name,
        floorLevel: session.slot.zone.floor_level,
        entryGateName: session.entry_gate?.name || null,
        ...route,
      });
    } catch (error: any) {
      return res.status(HTTP_STATUS.INTERNAL_SERVER_ERROR).json({ error: error.message });
    }
  }
}
