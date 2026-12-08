import React, { useEffect, useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import io from 'socket.io-client';
import { Video, Radio } from 'lucide-react';
import { getCameras } from '../api/cameras';
import { EmptyState } from '../components/ui';

// The simulation server stands in for the physical camera rig. All four feeds
// are served from here, and it pushes a `state` event whenever the operator
// changes scenario, so this page mirrors the simulation suite in real time.
const SIM_BASE = 'http://localhost:5174';

interface SimState {
  scenario: string;
  stepIndex: number;
  activeShot: string;
  waitingForGate: boolean;
  totalSteps: number;
}

interface MediaInfo {
  entry: { isVideo: boolean };
  exit: { isVideo: boolean };
  parking1: { isVideo: boolean };
  parking2: { isVideo: boolean };
}

type CamKey = 'entry' | 'exit' | 'parking1' | 'parking2';

const FEEDS: { key: CamKey; path: string; title: string; role: string }[] = [
  { key: 'entry',    path: 'entry',     title: 'Entry Gate',     role: 'ANPR' },
  { key: 'exit',     path: 'exit',      title: 'Exit Gate',      role: 'ANPR' },
  { key: 'parking1', path: 'parking-1', title: 'Parking Floor 1', role: 'PARKING_SLOT_CAM' },
  { key: 'parking2', path: 'parking-2', title: 'Parking Floor 2', role: 'PARKING_SLOT_CAM' },
];

export const CameraMonitor: React.FC = () => {
  const [simState, setSimState] = useState<SimState | null>(null);
  const [mediaInfo, setMediaInfo] = useState<MediaInfo | null>(null);
  const [simLive, setSimLive] = useState(false);

  // Cameras registered during onboarding — used to label feeds with real names
  const { data: cameras } = useQuery({ queryKey: ['cameras'], queryFn: getCameras, retry: false });

  const refreshMediaInfo = () =>
    fetch(`${SIM_BASE}/api/simulation/media-info`)
      .then((r) => r.json())
      .then(setMediaInfo)
      .catch(() => undefined);

  useEffect(() => {
    const socket = io(SIM_BASE, { transports: ['websocket', 'polling'] });

    socket.on('connect', () => setSimLive(true));
    socket.on('disconnect', () => setSimLive(false));
    socket.on('connect_error', () => setSimLive(false));
    socket.on('state', (s: SimState) => {
      setSimState(s);
      // Media type can flip between video and image between shots
      setTimeout(refreshMediaInfo, 50);
    });

    fetch(`${SIM_BASE}/api/simulation/state`)
      .then((r) => r.json())
      .then(setSimState)
      .catch(() => undefined);
    refreshMediaInfo();

    return () => { socket.disconnect(); };
  }, []);

  // Map onboarding cameras onto the simulated feeds, in the same order the
  // onboarding wizard and the simulator use.
  const cameraNames = useMemo(() => {
    const anpr = (cameras || []).filter((c: any) => c.camera_type === 'ANPR');
    const slot = (cameras || []).filter((c: any) => c.camera_type === 'PARKING_SLOT_CAM');
    return {
      entry:    anpr[0]?.name,
      exit:     anpr[1]?.name,
      parking1: slot[0]?.name,
      parking2: slot[1]?.name,
    } as Record<CamKey, string | undefined>;
  }, [cameras]);

  // Cache-bust key so feeds remount when the active shot changes
  const bust = simState?.activeShot ?? 'none';

  if (!simLive && !simState) {
    return (
      <div className="space-y-4">
        <Header simLive={simLive} simState={simState} />
        <EmptyState
          title="Simulation server unreachable"
          hint="Start the simulation suite (port 5174) to view camera feeds."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <Header simLive={simLive} simState={simState} />

      <div className="grid gap-4 md:grid-cols-2">
        {FEEDS.map((feed) => (
          <FeedCard
            key={`${feed.key}-${bust}`}
            title={cameraNames[feed.key] || feed.title}
            subtitle={feed.title}
            role={feed.role}
            url={`${SIM_BASE}/api/simulation/camera/${feed.path}`}
            isVideo={mediaInfo?.[feed.key]?.isVideo ?? feed.key.startsWith('parking')}
            live={simLive}
          />
        ))}
      </div>
    </div>
  );
};

function Header({ simLive, simState }: { simLive: boolean; simState: SimState | null }) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div>
        <h1 className="font-display text-3xl tracking-wide">CAMERA MONITOR</h1>
        <p className="text-sm text-text-muted">
          All facility cameras — mirrors the active simulation scenario in real time.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <span
          className={`flex items-center gap-1.5 rounded-full border border-border-hairline px-2.5 py-1 text-[11px] ${
            simLive ? 'text-accent-brand' : 'text-signal-occupied'
          }`}
        >
          <Radio size={12} className={simLive ? 'live-pulse' : ''} />
          {simLive ? 'SIMULATION ONLINE' : 'SIMULATION OFFLINE'}
        </span>

        {simState && (
          <>
            <span className="rounded-[var(--radius-clay-sm)] bg-bg-surface px-2.5 py-1 text-[11px] shadow-clay-sm">
              <span className="text-text-muted">Scenario </span>
              <span className="font-medium">{simState.scenario}</span>
            </span>
            <span className="rounded-[var(--radius-clay-sm)] bg-bg-surface px-2.5 py-1 text-[11px] shadow-clay-sm">
              <span className="text-text-muted">Step </span>
              <span className="font-mono font-medium">
                {simState.stepIndex + 1}/{simState.totalSteps || 1}
              </span>
            </span>
            <span className="rounded-[var(--radius-clay-sm)] bg-bg-surface px-2.5 py-1 font-mono text-[11px] shadow-clay-sm">
              {simState.activeShot}
            </span>
            {simState.waitingForGate && (
              <span className="rounded-full border border-signal-reserved/40 bg-signal-reserved/10 px-2.5 py-1 text-[11px] text-signal-reserved">
                Waiting for mobile confirmation
              </span>
            )}
          </>
        )}
      </div>
    </div>
  );
}

function FeedCard({
  title,
  subtitle,
  role,
  url,
  isVideo,
  live,
}: {
  title: string;
  subtitle: string;
  role: string;
  url: string;
  isVideo: boolean;
  live: boolean;
}) {
  const src = `${url}?t=${Date.now()}`;

  return (
    <div className="overflow-hidden rounded-[var(--radius-clay-lg)] border border-border-hairline bg-bg-surface shadow-clay-raised">
      <div className="flex items-center gap-2 border-b border-border-hairline bg-bg-elevated px-4 py-2.5">
        <Video size={14} className="text-text-muted" />
        <div className="min-w-0">
          <p className="truncate font-display text-sm tracking-wider text-text-primary">{title}</p>
          <p className="truncate text-[10px] uppercase tracking-wider text-text-muted">
            {subtitle} · {role}
          </p>
        </div>
        <span
          className={`ml-auto flex items-center gap-1.5 text-[10px] font-medium ${
            live ? 'text-signal-available' : 'text-signal-offline'
          }`}
        >
          <span className={`h-2 w-2 rounded-full bg-current ${live ? 'live-pulse' : ''}`} />
          {live ? 'LIVE' : 'OFFLINE'}
        </span>
      </div>

      <div className="relative aspect-video w-full bg-[#111]">
        {isVideo ? (
          <video src={src} autoPlay loop muted playsInline className="h-full w-full object-cover" />
        ) : (
          <img src={src} alt={title} className="h-full w-full object-cover" />
        )}
      </div>
    </div>
  );
}
