/**
 * Seed: Facility Setup (Onboarding)
 *
 * Creates a fully onboarded facility with:
 *   - 1 Facility (onboarding COMPLETED)
 *   - 3 Zones (Ground Floor, Basement 1, Basement 2)
 *   - 20 Parking Slots (mix of NORMAL / EV / ACCESSIBLE)
 *   - 4 Cameras (2 PARKING_SLOT_CAM, 2 ANPR)
 *   - 2 Gates (Entry + Exit, each linked to an ANPR camera)
 *   - 2 Admin Users (FACILITY_ADMIN + SECURITY_STAFF)
 *   - 6 Alerts (mix of resolved / unresolved, various severities)
 *
 * Run: npm run seed:facility
 */

/* eslint-disable no-console */
import {
  PrismaClient,
  AdminRole,
  CameraType,
  GateType,
  SlotType,
  AlertType,
  AlertSeverity,
} from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  console.log('🏢  Seeding facility setup...');

  // ─── Facility ────────────────────────────────────────────────────────────────
  const facility = await prisma.facility.upsert({
    where: { facility_id: 1 },
    update: {
      onboarding_status: 'COMPLETED',
      onboarding_step: 8,
      hourly_rate: 40,
      currency: 'INR',
      grace_period_minutes: 15,
      minimum_fee: 20,
    },
    create: {
      name: 'Central Plaza Parking',
      address: '123 Main St',
      city: 'Tech City',
      state: 'Innovation State',
      country: 'Codeland',
      pincode: '123456',
      contact_phone: '+1234567890',
      contact_email: 'admin@centralplaza.com',
      total_slots: 20,
      onboarding_status: 'COMPLETED',
      onboarding_step: 8,
      hourly_rate: 40,
      currency: 'INR',
      grace_period_minutes: 15,
      minimum_fee: 20,
    },
  });
  console.log(`  ✔ Facility: ${facility.name} (id=${facility.facility_id})`);

  // ─── Zones ───────────────────────────────────────────────────────────────────
  const zonesData = [
    { name: 'Ground Floor', floor_level: 0 },
    { name: 'Basement 1',   floor_level: -1 },
    { name: 'Basement 2',   floor_level: -2 },
  ];

  const zones = [];
  for (let i = 0; i < zonesData.length; i++) {
    const zone = await prisma.zone.upsert({
      where: { zone_id: i + 1 },
      update: {},
      create: {
        facility_id: facility.facility_id,
        name: zonesData[i].name,
        floor_level: zonesData[i].floor_level,
      },
    });
    zones.push(zone);
  }
  console.log(`  ✔ Zones: ${zones.map((z) => z.name).join(', ')}`);

  // ─── Cameras ─────────────────────────────────────────────────────────────────
  const cameraConfig = [
    { type: CameraType.PARKING_SLOT_CAM, zoneIdx: 0, image: '/static/empty-lots/lot-a.svg' },
    { type: CameraType.PARKING_SLOT_CAM, zoneIdx: 0, image: '/static/empty-lots/lot-b.svg' },
    { type: CameraType.ANPR,             zoneIdx: null, image: null },
    { type: CameraType.ANPR,             zoneIdx: null, image: null },
  ];

  const cameras = [];
  for (let i = 0; i < cameraConfig.length; i++) {
    const cfg = cameraConfig[i];
    const camera = await prisma.camera.upsert({
      where: { camera_id: i + 1 },
      update: { empty_lot_image_url: cfg.image },
      create: {
        facility_id: facility.facility_id,
        zone_id: cfg.zoneIdx !== null ? zones[cfg.zoneIdx].zone_id : null,
        name: `Cam ${i + 1}`,
        camera_type: cfg.type,
        empty_lot_image_url: cfg.image,
      },
    });
    cameras.push(camera);
  }
  console.log(`  ✔ Cameras: ${cameras.length} (2 slot cams, 2 ANPR)`);

  // ─── Parking Slots ───────────────────────────────────────────────────────────
  const slots = [];
  for (let i = 1; i <= 20; i++) {
    let type = SlotType.NORMAL;
    if (i % 7 === 0) type = SlotType.EV;
    else if (i % 5 === 0) type = SlotType.ACCESSIBLE;

    const slotCode = `S${String(i).padStart(3, '0')}`;
    const slot = await prisma.parkingSlot.upsert({
      where: { facility_id_slot_code: { facility_id: facility.facility_id, slot_code: slotCode } },
      update: { status: 'AVAILABLE', primary_camera_id: cameras[i <= 10 ? 0 : 1].camera_id },
      create: {
        facility_id: facility.facility_id,
        zone_id: zones[i % 3].zone_id,
        slot_code: slotCode,
        slot_type: type,
        status: 'AVAILABLE',
        primary_camera_id: cameras[i <= 10 ? 0 : 1].camera_id,
      },
    });
    slots.push(slot);
  }
  console.log(`  ✔ Parking slots: ${slots.length}`);

  // ─── Gates ───────────────────────────────────────────────────────────────────
  const entryGate = await prisma.gate.upsert({
    where: { qr_code: 'ENTRY_GATE_1_QR' },
    update: {},
    create: {
      facility_id: facility.facility_id,
      camera_id: cameras[2].camera_id,
      name: 'Main Entry',
      gate_type: GateType.ENTRY,
      qr_code: 'ENTRY_GATE_1_QR',
    },
  });

  const exitGate = await prisma.gate.upsert({
    where: { qr_code: 'EXIT_GATE_1_QR' },
    update: {},
    create: {
      facility_id: facility.facility_id,
      camera_id: cameras[3].camera_id,
      name: 'Main Exit',
      gate_type: GateType.EXIT,
      qr_code: 'EXIT_GATE_1_QR',
    },
  });
  console.log(`  ✔ Gates: ${entryGate.name}, ${exitGate.name}`);

  // ─── Admin Users ─────────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('password123', 10);

  const adminUsers = [
    { email: 'admin@centralplaza.com',    name: 'Alice Admin',  role: AdminRole.FACILITY_ADMIN },
    { email: 'security@centralplaza.com', name: 'Bob Security', role: AdminRole.SECURITY_STAFF },
  ];

  for (const u of adminUsers) {
    await prisma.adminUser.upsert({
      where: { email: u.email },
      update: {},
      create: {
        facility_id: facility.facility_id,
        name: u.name,
        email: u.email,
        password_hash: passwordHash,
        role: u.role,
      },
    });
  }
  console.log(`  ✔ Admin users: ${adminUsers.map((u) => u.email).join(', ')}`);

  // ─── Alerts ──────────────────────────────────────────────────────────────────
  const alertsData: Array<{
    alert_id: number;
    alert_type: AlertType;
    severity: AlertSeverity;
    message: string;
    is_resolved: boolean;
    related_camera_id?: number;
    related_slot_id?: number;
  }> = [
    { alert_id: 1, alert_type: AlertType.CAMERA_OFFLINE,            severity: AlertSeverity.CRITICAL, message: 'Camera 1 went offline',                        is_resolved: true,  related_camera_id: cameras[0].camera_id },
    { alert_id: 2, alert_type: AlertType.SLOT_CONFLICT,             severity: AlertSeverity.WARNING,  message: 'Conflicting detections for Slot S001',          is_resolved: false, related_slot_id: slots[0].slot_id },
    { alert_id: 3, alert_type: AlertType.PARKING_FULL,              severity: AlertSeverity.WARNING,  message: 'Facility approaching capacity',                  is_resolved: false },
    { alert_id: 4, alert_type: AlertType.LOW_CONFIDENCE_DETECTION,  severity: AlertSeverity.INFO,     message: 'Plate read confidence 0.41 at Main Entry',      is_resolved: false },
    { alert_id: 5, alert_type: AlertType.UNAUTHORIZED_SLOT_OCCUPANCY, severity: AlertSeverity.CRITICAL, message: 'Slot S004 occupied without a session',        is_resolved: false },
    { alert_id: 6, alert_type: AlertType.ENTRANCE_CONGESTION,       severity: AlertSeverity.WARNING,  message: 'Queue building at Main Entry',                   is_resolved: false },
  ];

  for (const a of alertsData) {
    const { alert_id, is_resolved, ...rest } = a;
    await prisma.alert.upsert({
      where: { alert_id },
      update: {},
      create: {
        facility_id: facility.facility_id,
        is_resolved,
        resolved_at: is_resolved ? new Date() : null,
        ...rest,
      },
    });
  }
  console.log(`  ✔ Alerts: ${alertsData.length}`);

  console.log('\n✅  Facility setup seed complete.');
  console.log('\n  Admin credentials (password: password123)');
  console.log('  ┌───────────────────────────────────────┬────────────────────┐');
  console.log('  │ Email                                 │ Role               │');
  console.log('  ├───────────────────────────────────────┼────────────────────┤');
  console.log('  │ admin@centralplaza.com                │ FACILITY_ADMIN     │');
  console.log('  │ security@centralplaza.com             │ SECURITY_STAFF     │');
  console.log('  └───────────────────────────────────────┴────────────────────┘');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
