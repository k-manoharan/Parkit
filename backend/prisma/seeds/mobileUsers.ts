/**
 * Seed: Mobile Users
 *
 * Creates test users for the mobile app with:
 *   - 5 Users with realistic Indian names & phone numbers
 *   - 1 Vehicle per user (mix of CAR / BIKE / EV_CAR)
 *   - 10 completed historical parking sessions (spread over last 10 days)
 *   - 1 active RESERVED session  (user1 — slot S011)
 *   - 1 active ACTIVE  session   (user2 — slot S012, entered 35 min ago)
 *
 * Requires facilitySetup seed to have been run first (needs facility_id=1,
 * slots, gates etc. to exist).
 *
 * Run: npm run seed:users
 */

/* eslint-disable no-console */
import {
  PrismaClient,
  VehicleType,
  SessionStatus,
  PaymentStatus,
} from '@prisma/client';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

// ─── Test user definitions ────────────────────────────────────────────────────
const USER_DEFS = [
  {
    name: 'Arjun Sharma',
    email: 'arjun@test.com',
    phone: '+919876543210',
    vehicle: { plate: 'KA01AB1001', type: VehicleType.CAR,    make: 'Maruti', model: 'Swift',    color: 'White'  },
  },
  {
    name: 'Priya Nair',
    email: 'priya@test.com',
    phone: '+919876543211',
    vehicle: { plate: 'KA01AB1002', type: VehicleType.EV_CAR, make: 'Tata',   model: 'Nexon EV', color: 'Blue'   },
  },
  {
    name: 'Rahul Verma',
    email: 'rahul@test.com',
    phone: '+919876543212',
    vehicle: { plate: 'KA01AB1003', type: VehicleType.BIKE,   make: 'Bajaj',  model: 'Pulsar',   color: 'Black'  },
  },
  {
    name: 'Sneha Iyer',
    email: 'sneha@test.com',
    phone: '+919876543213',
    vehicle: { plate: 'KA01AB1004', type: VehicleType.CAR,    make: 'Honda',  model: 'City',     color: 'Silver' },
  },
  {
    name: 'Karthik Raj',
    email: 'karthik@test.com',
    phone: '+919876543214',
    vehicle: { plate: 'KA01AB1005', type: VehicleType.CAR,    make: 'Hyundai','model': 'Creta',   color: 'Red'    },
  },
];

async function main() {
  console.log('📱  Seeding mobile users...');

  // ─── Resolve facility / slots / gates (must exist from facilitySetup seed) ──
  const facility = await prisma.facility.findFirst();
  if (!facility) {
    throw new Error('No facility found. Run `npm run seed:facility` first.');
  }

  const slots = await prisma.parkingSlot.findMany({
    where: { facility_id: facility.facility_id },
    orderBy: { slot_id: 'asc' },
  });
  if (slots.length === 0) {
    throw new Error('No parking slots found. Run `npm run seed:facility` first.');
  }

  const entryGate = await prisma.gate.findFirst({ where: { gate_type: 'ENTRY', facility_id: facility.facility_id } });
  const exitGate  = await prisma.gate.findFirst({ where: { gate_type: 'EXIT',  facility_id: facility.facility_id } });
  if (!entryGate || !exitGate) {
    throw new Error('Gates not found. Run `npm run seed:facility` first.');
  }

  // ─── Users + Vehicles ────────────────────────────────────────────────────────
  const passwordHash = await bcrypt.hash('password123', 10);
  const users: any[]    = [];
  const vehicles: any[] = [];

  for (const def of USER_DEFS) {
    const user = await prisma.user.upsert({
      where: { email: def.email },
      update: {},
      create: {
        name:          def.name,
        email:         def.email,
        phone_number:  def.phone,
        password_hash: passwordHash,
      },
    });
    users.push(user);

    const vehicle = await prisma.vehicle.upsert({
      where: { license_plate: def.vehicle.plate },
      update: {},
      create: {
        user_id:       user.user_id,
        license_plate: def.vehicle.plate,
        vehicle_type:  def.vehicle.type,
        make:          def.vehicle.make,
        model:         def.vehicle.model,
        color:         def.vehicle.color,
      },
    });
    vehicles.push(vehicle);
  }

  console.log(`  ✔ Users & vehicles: ${users.map((u) => u.email).join(', ')}`);

  // ─── 10 Completed historical sessions ────────────────────────────────────────
  const now = new Date();
  for (let i = 0; i < 10; i++) {
    const entryTime = new Date(now.getTime() - (i + 1) * 24 * 60 * 60 * 1000);
    const exitTime  = new Date(entryTime.getTime() + 2 * 60 * 60 * 1000);
    const fee       = parseFloat((20 + (i % 5) * 10).toFixed(2));

    await prisma.parkingSession.upsert({
      where: { session_id: i + 1 },
      update: {},
      create: {
        facility_id:     facility.facility_id,
        vehicle_id:      vehicles[i % 5].vehicle_id,
        user_id:         users[i % 5].user_id,
        slot_id:         slots[i % slots.length].slot_id,
        entry_gate_id:   entryGate.gate_id,
        exit_gate_id:    exitGate.gate_id,
        allocated_at:    entryTime,
        entry_time:      entryTime,
        exit_time:       exitTime,
        status:          SessionStatus.COMPLETED,
        duration_minutes: 120,
        parking_fee:     fee,
        payment_status:  PaymentStatus.PAID,
      },
    });
  }
  console.log('  ✔ Historical sessions: 10 completed');

  // ─── Live: 1 RESERVED session (user 0) ───────────────────────────────────────
  // Pick a slot that isn't already used by a historical session (last-2 from end)
  const reservedSlot =
    slots.find((s) => s.slot_code === 'S011') ??
    slots[Math.max(0, slots.length - 2)];

  await prisma.parkingSlot.update({
    where: { slot_id: reservedSlot.slot_id },
    data: { status: 'RESERVED' },
  });
  await prisma.parkingSession.upsert({
    where: { session_id: 11 },
    update: { status: SessionStatus.RESERVED, slot_id: reservedSlot.slot_id },
    create: {
      facility_id:   facility.facility_id,
      vehicle_id:    vehicles[0].vehicle_id,
      user_id:       users[0].user_id,
      slot_id:       reservedSlot.slot_id,
      entry_gate_id: entryGate.gate_id,
      status:        SessionStatus.RESERVED,
      allocated_at:  new Date(),
    },
  });
  console.log(`  ✔ Live RESERVED session → ${reservedSlot.slot_code} (${users[0].email})`);

  // ─── Live: 1 ACTIVE session (user 1, entered 35 min ago) ────────────────────
  const activeSlot =
    slots.find((s) => s.slot_code === 'S012') ??
    slots[Math.max(0, slots.length - 1)];

  await prisma.parkingSlot.update({
    where: { slot_id: activeSlot.slot_id },
    data: { status: 'OCCUPIED' },
  });
  await prisma.parkingSession.upsert({
    where: { session_id: 12 },
    update: {
      status:     SessionStatus.ACTIVE,
      slot_id:    activeSlot.slot_id,
      entry_time: new Date(Date.now() - 35 * 60_000),
    },
    create: {
      facility_id:   facility.facility_id,
      vehicle_id:    vehicles[1].vehicle_id,
      user_id:       users[1].user_id,
      slot_id:       activeSlot.slot_id,
      entry_gate_id: entryGate.gate_id,
      status:        SessionStatus.ACTIVE,
      allocated_at:  new Date(Date.now() - 40 * 60_000),
      entry_time:    new Date(Date.now() - 35 * 60_000),
    },
  });
  console.log(`  ✔ Live ACTIVE  session → ${activeSlot.slot_code} (${users[1].email})`);

  // ─── Live detections ─────────────────────────────────────────────────────────
  const cam0 = await prisma.camera.findFirst({ where: { facility_id: facility.facility_id, camera_type: 'PARKING_SLOT_CAM' } });
  const anpr  = await prisma.camera.findFirst({ where: { facility_id: facility.facility_id, camera_type: 'ANPR' } });

  if (cam0 && anpr) {
    await prisma.detection.createMany({
      data: [
        { camera_id: cam0.camera_id, slot_id: activeSlot.slot_id, detection_type: 'SLOT_OCCUPANCY', detected_status: 'OCCUPIED', confidence_score: 0.92 },
        { camera_id: anpr.camera_id, gate_id: entryGate.gate_id,  detection_type: 'VEHICLE_PLATE',  license_plate_detected: vehicles[0].license_plate, confidence_score: 0.88 },
      ],
    });
    console.log('  ✔ Live detections: 2');
  }

  console.log('\n✅  Mobile users seed complete.');
  console.log('\n  User credentials (password: password123)');
  console.log('  ┌─────────────────────────┬───────────────────┬────────────────┐');
  console.log('  │ Email                   │ Name              │ Vehicle        │');
  console.log('  ├─────────────────────────┼───────────────────┼────────────────┤');
  for (const def of USER_DEFS) {
    const email = def.email.padEnd(23);
    const name  = def.name.padEnd(17);
    const plate = def.vehicle.plate.padEnd(14);
    console.log(`  │ ${email} │ ${name} │ ${plate} │`);
  }
  console.log('  └─────────────────────────┴───────────────────┴────────────────┘');
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
