import axios from 'axios';
import { AiAdapter, BoxDetection, PlateReading, SlotOccupancyReading } from './aiAdapter.interface';
import { prisma } from '../database/prismaClient';
import { DetectedStatus, DetectionType } from '@prisma/client';
import { logger } from '../middleware/requestLogger';

export class RealAiAdapter implements AiAdapter {
  private slotExtractionUrl = process.env.SLOT_EXTRACTION_URL || 'http://localhost:8001/extract-slots';
  private anprUrl = process.env.ANPR_URL || 'http://localhost:8002/detect-plate';

  async getSlotOccupancy(cameraId: number): Promise<SlotOccupancyReading[]> {
    // In real mode, the live-monitor sidecar pushes updates to our HTTP endpoint.
    // So this polling method can just return empty, or we could fetch current state from DB.
    return [];
  }

  async detectPlate(cameraId: number, forcePlate?: string): Promise<PlateReading | null> {
    // This seems to be a generic plate detect, not necessarily gate
    // Let's reuse detectPlateAtGate logic
    return this.detectPlateAtGate(cameraId, forcePlate);
  }

  async extractParkingBoxes(cameraId: number): Promise<BoxDetection[]> {
    try {
      const camera = await prisma.camera.findUnique({ where: { camera_id: cameraId } });
      if (!camera || !camera.empty_lot_image_url) {
        logger.warn(`Cannot extract slots for camera ${cameraId}: no empty_lot_image_url`);
        return [];
      }

      // Call the ML microservice
      const response = await axios.post(this.slotExtractionUrl, {
        imageUrl: camera.empty_lot_image_url,
        cameraId: camera.camera_id,
        facilityId: camera.facility_id
      });

      const boxes: BoxDetection[] = response.data;

      await prisma.rawSlotDetection.deleteMany({
        where: { camera_id: cameraId, status: 'PENDING_REVIEW' },
      });

      await prisma.rawSlotDetection.createMany({
        data: boxes.map((b) => ({
          camera_id: cameraId,
          facility_id: camera.facility_id,
          suggested_code: b.suggestedCode,
          bounding_box: b.boundingBox,
          // Since we added polygon_points to the schema, store it as well if provided
          polygon_points: (b as any).polygonPoints || null,
          confidence: b.confidence,
          status: 'PENDING_REVIEW',
        })),
      });

      return boxes;
    } catch (error: any) {
      logger.error({ err: error.message }, 'Failed to call slot extraction microservice');
      return [];
    }
  }

  async detectPlateAtGate(
    gateId: number,
    forcePlate?: string,
  ): Promise<{ licensePlate: string; confidence: number } | null> {
    try {
      const gate = await prisma.gate.findUnique({ where: { gate_id: gateId }, include: { camera: true } });
      if (!gate || !gate.camera || !gate.camera.stream_url) {
        logger.warn(`Gate ${gateId} has no camera or stream_url`);
        return null;
      }

      const response = await axios.post(this.anprUrl, {
        gateType: gate.gate_type,
        gateId: gate.gate_id,
        streamUrl: gate.camera.stream_url
      });

      const result = response.data;
      if (!result || !result.licensePlate) {
        return null;
      }

      const plate = forcePlate || result.licensePlate;
      const confidence = forcePlate ? 0.99 : result.confidence;

      await prisma.detection.create({
        data: {
          camera_id: gate.camera_id!,
          gate_id: gateId,
          detection_type: DetectionType.VEHICLE_PLATE,
          license_plate_detected: plate,
          confidence_score: confidence,
        },
      });

      return { licensePlate: plate, confidence };
    } catch (error: any) {
      logger.error({ err: error.message }, 'Failed to call ANPR microservice');
      return null;
    }
  }
}

export const realAiAdapter = new RealAiAdapter();
