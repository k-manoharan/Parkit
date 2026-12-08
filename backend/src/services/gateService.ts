import { prisma } from '../database/prismaClient';
import { AppError } from '../middleware/errorHandler';
import { HTTP_STATUS } from '../config/constants';

export class GateService {
  static async getAll() {
    return prisma.gate.findMany();
  }

  static async getById(id: number) {
    const gate = await prisma.gate.findUnique({
      where: { gate_id: id },
      include: {
        facility: {
          select: {
            facility_id: true,
            name: true,
            address: true,
            city: true,
            state: true,
            country: true,
            pincode: true,
            hourly_rate: true,
            currency: true,
            grace_period_minutes: true,
            minimum_fee: true,
            is_active: true,
          },
        },
      },
    });
    if (!gate) throw new AppError(HTTP_STATUS.NOT_FOUND, 'NOT_FOUND', 'Gate not found');

    const availableSlots = await prisma.parkingSlot.count({
      where: {
        facility_id: gate.facility_id,
        status: 'AVAILABLE',
        is_active: true,
      },
    });

    return {
      ...gate,
      available_slots: availableSlots,
    };
  }

  static async create(data: any) {
    return prisma.gate.create({ data });
  }

  static async update(id: number, data: any) {
    await this.getById(id);
    return prisma.gate.update({ where: { gate_id: id }, data });
  }

  static async delete(id: number) {
    await this.getById(id);
    await prisma.gate.delete({ where: { gate_id: id } });
  }

  static async regenerateQr(id: number) {
    await this.getById(id);
    const qr_code = `GATE_${id}_${Date.now().toString(36).toUpperCase()}`;
    return prisma.gate.update({ where: { gate_id: id }, data: { qr_code } });
  }
}
