/**
 * Simulation ↔ Backend bridge.
 *
 * The simulation server (simulationFrontend/server) acts as a stand-in for real
 * cameras. It broadcasts a `state` event whenever the operator picks a scenario
 * or advances a step. This service subscribes to that feed, translates the
 * active "shot" into parking-slot occupancy, writes it to Postgres, and
 * re-broadcasts through the existing /dashboard namespace so the Admin Console
 * and Parker App update live — exactly as they would for a real detection.
 *
 * Nothing else in the app needs to know the simulator exists.
 */
import { io as ioClient, Socket as ClientSocket } from 'socket.io-client';
import { prisma } from '../database/prismaClient';
import { getIo } from '../sockets';
import { logger } from '../middleware/requestLogger';
import { AlertService } from './alertService';
import { SessionService } from './sessionService';
import { sessionInclude } from '../utils/parseId';

/** Demo plate used by the simulation suite — searchable on Vehicles. */
const SIM_PLATE = (process.env.SIM_VEHICLE_PLATE || 'TN01AB1234').toUpperCase();

const SIM_URL = process.env.SIM_SERVER_URL || 'http://localhost:5174';

interface SimState {
  scenario: string;
  stepIndex: number;
  activeShot: string;
  waitingForGate: boolean;
  totalSteps?: number;
}

/**
 * What each shot means in terms of lot occupancy.
 *  cameraIndex — which PARKING_SLOT_CAM (0-based, ordered by camera_id)
 *  occupied    — how many of that camera's slots hold a vehicle
 *  wrong       — vehicle is badly parked (straddling / misaligned) → raise alert
 * `null` means every slot is empty.
 */
const SHOT_OCCUPANCY: Record<string, { cameraIndex: number; occupied: number; wrong: boolean } | null> = {
  'Normal':           null,
  'Parking Entry':    null,
  'Parking Exit':     null,
  'Correctly Parked': { cameraIndex: 0, occupied: 1, wrong: false },
  'Wrongly Parked':   { cameraIndex: 0, occupied: 1, wrong: true },
};

let socket: ClientSocket | null = null;
let lastShot: string | null = null;

/** Applies a shot to the DB and broadcasts every slot whose status changed. */
async function applyShot(shot: string, scenario = 'Idle', stepIndex = 0, totalSteps = 1) {
  const facility = await prisma.facility.findFirst({ orderBy: { facility_id: 'asc' } });
  if (!facility) return;
  const facilityId = facility.facility_id;

  const slotCams = await prisma.camera.findMany({
    where: { facility_id: facilityId, camera_type: 'PARKING_SLOT_CAM' },
    orderBy: { camera_id: 'asc' },
    select: { camera_id: true, name: true },
  });
  if (slotCams.length === 0) return;

  const plan = SHOT_OCCUPANCY[shot] ?? null;
  const targetCam = plan ? slotCams[plan.cameraIndex] : undefined;

  const slots = await prisma.parkingSlot.findMany({
    where: { facility_id: facilityId },
    orderBy: { slot_id: 'asc' },
    select: { slot_id: true, status: true, primary_camera_id: true, slot_code: true },
  });

  // Slots belonging to the target camera get filled first, everything else empties.
  const camSlots = targetCam
    ? slots.filter((s) => s.primary_camera_id === targetCam.camera_id)
    : [];
  const occupiedIds = new Set(camSlots.slice(0, plan?.occupied ?? 0).map((s) => s.slot_id));

  const changed: { slot_id: number; status: string; slot_code: string }[] = [];

  for (const slot of slots) {
    if (slot.status === 'MAINTENANCE' || slot.status === 'BLOCKED') continue;
    // Keep a reservation unless this shot is filling that same slot (entry → parked).
    if (slot.status === 'RESERVED' && !occupiedIds.has(slot.slot_id)) continue;

    const next = occupiedIds.has(slot.slot_id) ? 'OCCUPIED' : 'AVAILABLE';
    if (slot.status === next) continue;

    await prisma.parkingSlot.update({
      where: { slot_id: slot.slot_id },
      data: { status: next as any, last_status_updated_at: new Date() },
    });
    changed.push({ slot_id: slot.slot_id, status: next, slot_code: slot.slot_code });
  }

  // Broadcast each change on the channels the clients already listen to.
  if (changed.length > 0) {
    try {
      const dash = getIo().of('/dashboard').to(`facility_${facilityId}`);
      for (const c of changed) {
        dash.emit('slot:statusChanged', { slot_id: c.slot_id, status: c.status });
        dash.emit('slot_update', { slotId: c.slot_id, status: c.status });
      }
    } catch {
      // sockets not up yet (e.g. during tests) — DB state is still correct
    }
    logger.info(`🎬  Simulation shot "${shot}" → ${changed.length} slot(s) updated`);
  }

  const fallbackSlot = slots.find((s) => s.primary_camera_id === slotCams[0]?.camera_id) ?? slots[0];
  await syncSimSession({
    shot,
    scenario,
    stepIndex,
    totalSteps,
    facilityId,
    slotId: camSlots[0]?.slot_id ?? fallbackSlot?.slot_id,
    cameraId: targetCam?.camera_id ?? slotCams[0]?.camera_id,
  }).catch((e) => logger.error(`Simulation session sync failed: ${e?.message || e}`));

  // Badly-parked vehicle → surface it as an alert, same as a real detection would.
  if (plan?.wrong && camSlots[0]) {
    await AlertService.raiseAlert({
      facility_id: facilityId,
      alert_type: 'UNAUTHORIZED_SLOT_OCCUPANCY',
      severity: 'WARNING',
      related_camera_id: targetCam?.camera_id,
      related_slot_id: camSlots[0].slot_id,
      message: `Vehicle incorrectly parked at ${camSlots[0].slot_code} (detected on ${targetCam?.name})`,
    }).catch(() => undefined);
  }
}

async function ensureSimVehicle() {
  const walkIn = await prisma.user.upsert({
    where: { email: 'walkin@system.local' },
    update: {},
    create: {
      name: 'Simulation Vehicle',
      email: 'walkin@system.local',
      password_hash: 'none',
      is_active: true,
    },
  });
  return prisma.vehicle.upsert({
    where: { license_plate: SIM_PLATE },
    update: { make: 'Hyundai', model: 'i20', color: 'Blue' },
    create: {
      license_plate: SIM_PLATE,
      vehicle_type: 'CAR',
      make: 'Hyundai',
      model: 'i20',
      color: 'Blue',
      is_registered: false,
      user_id: walkIn.user_id,
    },
  });
}

async function emitSession(facilityId: number, session: unknown) {
  try {
    getIo().of('/dashboard').to(`facility_${facilityId}`).emit('session:updated', session);
  } catch {
    /* sockets optional */
  }
}

async function findOpenSimSession(facilityId: number, vehicleId: number) {
  return prisma.parkingSession.findFirst({
    where: { facility_id: facilityId, vehicle_id: vehicleId, status: { in: ['RESERVED', 'ACTIVE'] } },
    include: sessionInclude,
    orderBy: { created_at: 'desc' },
  });
}

async function syncSimSession(opts: {
  shot: string;
  scenario: string;
  stepIndex?: number;
  totalSteps?: number;
  facilityId: number;
  slotId?: number;
  cameraId?: number;
}) {
  const { shot, scenario, facilityId, slotId, cameraId } = opts;
  const stepIndex = opts.stepIndex ?? 0;
  const totalSteps = opts.totalSteps ?? 1;
  if (!slotId) return;

  const vehicle = await ensureSimVehicle();
  const [entryGate, exitGate] = await Promise.all([
    prisma.gate.findFirst({ where: { facility_id: facilityId, gate_type: 'ENTRY' } }),
    prisma.gate.findFirst({ where: { facility_id: facilityId, gate_type: 'EXIT' } }),
  ]);

  const occupiedSlot = await prisma.parkingSlot.findFirst({
    where: { facility_id: facilityId, status: 'OCCUPIED' },
    orderBy: { slot_id: 'asc' },
  });
  const targetSlotId = occupiedSlot?.slot_id ?? slotId;

  const parked = shot === 'Correctly Parked' || shot === 'Wrongly Parked' || !!occupiedSlot;
  const atEntry = shot === 'Parking Entry' && !occupiedSlot;
  const atExit = shot === 'Parking Exit';
  const lastStep = stepIndex >= Math.max(0, totalSteps - 1);
  const idleEmpty =
    !occupiedSlot &&
    shot === 'Normal' &&
    (scenario === 'Idle' || scenario === 'Unavailable' || (lastStep && /exit/i.test(scenario)));

  if (atEntry && entryGate && cameraId) {
    await prisma.detection.create({
      data: {
        camera_id: entryGate.camera_id ?? cameraId,
        gate_id: entryGate.gate_id,
        detection_type: 'VEHICLE_PLATE',
        license_plate_detected: SIM_PLATE,
        confidence_score: 0.97,
      },
    }).catch(() => undefined);
  }

  if (parked && cameraId) {
    await prisma.detection.create({
      data: {
        camera_id: cameraId,
        slot_id: slotId,
        detection_type: 'SLOT_OCCUPANCY',
        detected_status: 'OCCUPIED',
        license_plate_detected: SIM_PLATE,
        confidence_score: 0.94,
      },
    }).catch(() => undefined);
  }

  const exitCamId = exitGate?.camera_id ?? cameraId;
  if (atExit && exitGate && exitCamId) {
    await prisma.detection.create({
      data: {
        camera_id: exitCamId,
        gate_id: exitGate.gate_id,
        detection_type: 'VEHICLE_PLATE',
        license_plate_detected: SIM_PLATE,
        confidence_score: 0.96,
      },
    }).catch(() => undefined);
  }

  let session = await findOpenSimSession(facilityId, vehicle.vehicle_id);

  if (atEntry) {
    if (!session) {
      session = await prisma.parkingSession.create({
        data: {
          facility_id: facilityId,
          vehicle_id: vehicle.vehicle_id,
          user_id: vehicle.user_id,
          slot_id: slotId,
          entry_gate_id: entryGate?.gate_id,
          status: 'RESERVED',
          allocated_at: new Date(),
        },
        include: sessionInclude,
      });
      await prisma.parkingSlot.update({
        where: { slot_id: slotId },
        data: { status: 'RESERVED', last_status_updated_at: new Date() },
      });
      logger.info(`🎬  Simulation entry → reserved ${SIM_PLATE} on slot ${slotId}`);
    }
    await emitSession(facilityId, session);
    return;
  }

  if (parked) {
    if (!session) {
      session = await prisma.parkingSession.create({
        data: {
          facility_id: facilityId,
          vehicle_id: vehicle.vehicle_id,
          user_id: vehicle.user_id,
          slot_id: targetSlotId,
          entry_gate_id: entryGate?.gate_id,
          status: 'ACTIVE',
          allocated_at: new Date(),
          entry_time: new Date(),
        },
        include: sessionInclude,
      });
    } else if (session.status === 'RESERVED') {
      session = await prisma.parkingSession.update({
        where: { session_id: session.session_id },
        data: { status: 'ACTIVE', entry_time: new Date(), slot_id: targetSlotId },
        include: sessionInclude,
      });
    } else if (session.slot_id !== targetSlotId) {
      session = await prisma.parkingSession.update({
        where: { session_id: session.session_id },
        data: { slot_id: targetSlotId },
        include: sessionInclude,
      });
    }
    await prisma.parkingSlot.update({
      where: { slot_id: targetSlotId },
      data: { status: 'OCCUPIED', last_status_updated_at: new Date() },
    });
    try {
      getIo().of('/dashboard').to(`facility_${facilityId}`).emit('slot:statusChanged', {
        slot_id: targetSlotId, status: 'OCCUPIED',
      });
    } catch { /* optional */ }
    await emitSession(facilityId, session);
    logger.info(`🎬  Simulation parked → ${SIM_PLATE} ACTIVE on slot ${targetSlotId}`);
    return;
  }

  if ((atExit || idleEmpty) && session?.status === 'ACTIVE') {
    const gateId = exitGate?.gate_id ?? session.entry_gate_id ?? 1;
    await SessionService.confirmExit(session.session_id, gateId).catch(async () => {
      await prisma.parkingSession.update({
        where: { session_id: session!.session_id },
        data: { status: 'COMPLETED', exit_time: new Date() },
      });
    });
    logger.info(`🎬  Simulation ${shot} → completed session for ${SIM_PLATE}`);
    return;
  }

  if ((atExit || idleEmpty) && session?.status === 'RESERVED') {
    await prisma.parkingSession.update({
      where: { session_id: session.session_id },
      data: { status: 'CANCELLED' },
    });
    await prisma.parkingSlot.update({
      where: { slot_id: session.slot_id },
      data: { status: 'AVAILABLE', last_status_updated_at: new Date() },
    });
  }
}

export function startSimulationSync() {
  if (socket) return;

  logger.info(`🔌  Connecting to simulation server at ${SIM_URL}`);
  socket = ioClient(SIM_URL, {
    transports: ['websocket', 'polling'],
    reconnection: true,
    reconnectionDelay: 3000,
  });

  const markCamerasOnline = async () => {
    await prisma.camera.updateMany({
      data: { status: 'ONLINE', last_heartbeat_at: new Date() },
    });
    await prisma.alert.updateMany({
      where: { alert_type: 'CAMERA_OFFLINE', is_resolved: false },
      data: { is_resolved: true, resolved_at: new Date() },
    }).catch(() => undefined);
  };

  const ingest = (state: SimState) => {
    if (!state?.activeShot) return;
    const key = `${state.scenario}:${state.stepIndex}:${state.activeShot}`;
    if (key === lastShot) return;
    lastShot = key;
    applyShot(state.activeShot, state.scenario, state.stepIndex, state.totalSteps ?? 1).catch((e) =>
      logger.error(`Simulation sync failed for shot "${state.activeShot}": ${e?.message || e}`),
    );
  };

  socket.on('connect', () => {
    logger.info('✅  Simulation server connected — live sync active');
    markCamerasOnline().catch(() => undefined);
    lastShot = null;
    import('./onboardingService').then(({ OnboardingService }) =>
      prisma.facility.findFirst({ orderBy: { facility_id: 'asc' } }).then((f) => {
        if (!f) return;
        return OnboardingService.restoreConfirmedSlots(f.facility_id);
      }),
    ).catch(() => undefined);
    import('axios').then(({ default: axios }) =>
      axios.get(`${SIM_URL}/api/simulation/state`, { timeout: 3000 })
        .then(({ data }) => ingest(data))
        .catch(() => undefined),
    );
  });
  socket.on('disconnect', () => logger.warn('⚠️   Simulation server disconnected'));
  socket.on('connect_error', () => { /* retried automatically; stay quiet */ });

  socket.on('state', (state: SimState) => ingest(state));
}

export function stopSimulationSync() {
  socket?.disconnect();
  socket = null;
  lastShot = null;
}

/** Current simulation state, proxied for the Admin Console's Camera Monitor. */
export async function fetchSimulationState(): Promise<SimState & { connected: boolean }> {
  const axios = (await import('axios')).default;
  try {
    const { data } = await axios.get(`${SIM_URL}/api/simulation/state`, { timeout: 3000 });
    return { ...data, connected: true };
  } catch {
    return {
      scenario: 'Unavailable', stepIndex: 0, activeShot: 'Normal',
      waitingForGate: false, totalSteps: 1, connected: false,
    };
  }
}
