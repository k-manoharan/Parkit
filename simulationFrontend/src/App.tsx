import { useEffect, useState } from 'react';
import io from 'socket.io-client';
import axios from 'axios';
import { Activity, Play, RotateCcw, MonitorPlay, LogIn, LogOut, Disc, Video } from 'lucide-react';

const SERVER_URL = 'http://localhost:5174';

const socket = io(SERVER_URL);

interface SimState {
  scenario: string;
  stepIndex: number;
  activeShot: string;
  waitingForGate: boolean;
}

const SCENARIOS = [
  { name: 'Idle', icon: <MonitorPlay size={16} /> },
  { name: 'Correct Parking Entry', icon: <LogIn size={16} /> },
  { name: 'Wrong Parking Entry', icon: <LogIn size={16} className="text-signal-occupied" /> },
  { name: 'Correct Parking Exit', icon: <LogOut size={16} /> },
  { name: 'Wrong Parking Exit', icon: <LogOut size={16} className="text-signal-occupied" /> }
];

function App() {
  const [state, setState] = useState<SimState>({
    scenario: 'Idle',
    stepIndex: 0,
    activeShot: 'Normal',
    waitingForGate: false
  });

  useEffect(() => {
    socket.on('state', (newState: SimState) => {
      setState(newState);
    });
    
    // Fetch initial state
    axios.get(`${SERVER_URL}/api/simulation/state`).then(res => {
      setState(res.data);
    });

    return () => {
      socket.off('state');
    };
  }, []);

  const startScenario = async (name: string) => {
    await axios.post(`${SERVER_URL}/api/simulation/scenario/${encodeURIComponent(name)}/start`);
  };

  const advance = async () => {
    await axios.post(`${SERVER_URL}/api/simulation/advance`);
  };

  const reset = async () => {
    await axios.post(`${SERVER_URL}/api/simulation/reset`);
  };

  const shotKey = `${state.activeShot}-${state.stepIndex}`;

  return (
    <div className="flex h-screen bg-bg-base text-text-primary">
      <main className="flex min-w-0 flex-1 flex-col">
        <header className="flex h-16 shrink-0 items-center justify-between border-b border-border-hairline bg-bg-surface px-6 shadow-[0_2px_8px_rgba(163,177,198,0.18)]">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-[var(--radius-clay-sm)] bg-accent-brand font-display text-xl text-white shadow-clay-sm">
              S
            </div>
            <div>
              <p className="font-display text-lg leading-none tracking-wide text-text-primary">SIMULATION SUITE</p>
              <p className="text-[10px] uppercase tracking-[0.18em] text-text-muted">End-to-end ML Pipeline Testing</p>
            </div>
          </div>
          
          <div className="flex items-center gap-4">
            <button 
              onClick={reset}
              className="flex items-center gap-2 rounded-[var(--radius-clay-sm)] border border-border-hairline px-3 py-1.5 text-sm font-medium text-text-muted hover:bg-bg-elevated transition-colors"
            >
              <RotateCcw size={16} />
              Reset to Normal
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-auto p-6">
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            
            {/* Left Column: Controls */}
            <div className="lg:col-span-1 space-y-6">
              
              <div className="rounded-[var(--radius-clay-lg)] bg-bg-surface p-5 shadow-clay-raised">
                <h2 className="mb-4 font-display text-lg tracking-wide text-text-primary flex items-center gap-2">
                  <Activity size={20} className="text-accent-brand" />
                  Scenarios
                </h2>
                <div className="flex flex-col gap-2">
                  {SCENARIOS.map(sc => (
                    <button
                      key={sc.name}
                      onClick={() => startScenario(sc.name)}
                      className={`flex items-center gap-3 rounded-[var(--radius-clay-sm)] border px-3 py-2.5 text-sm transition-all duration-150 ${
                        state.scenario === sc.name 
                          ? 'border-accent-brand bg-accent-brand/5 text-accent-brand-light shadow-clay-inset font-medium' 
                          : 'border-border-hairline text-text-primary hover:bg-bg-elevated'
                      }`}
                    >
                      <span className={state.scenario === sc.name ? 'text-accent-brand' : 'text-text-muted'}>
                        {sc.icon}
                      </span>
                      {sc.name}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-[var(--radius-clay-lg)] bg-bg-surface p-5 shadow-clay-raised">
                <h2 className="mb-4 font-display text-lg tracking-wide text-text-primary flex items-center gap-2">
                  <Disc size={20} className="text-signal-reserved" />
                  Live State
                </h2>
                
                <div className="space-y-4 rounded-[var(--radius-clay-md)] border border-border-hairline bg-bg-elevated p-4">
                  <div>
                    <p className="text-[10px] uppercase tracking-wider text-text-muted mb-1">Scenario</p>
                    <p className="text-sm font-medium">{state.scenario}</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-text-muted mb-1">Step</p>
                      <p className="text-sm font-medium">{state.stepIndex + 1}</p>
                    </div>
                    <div>
                      <p className="text-[10px] uppercase tracking-wider text-text-muted mb-1">Shot</p>
                      <p className="text-sm font-medium">{state.activeShot}</p>
                    </div>
                  </div>
                </div>

                {state.waitingForGate && (
                  <div className="mt-5 rounded-[var(--radius-clay-sm)] border border-signal-reserved/30 bg-signal-reserved/10 p-4 animate-clay-settle">
                    <p className="text-sm font-medium text-signal-reserved mb-3 flex items-center gap-2">
                      <span className="relative flex h-3 w-3">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-signal-reserved opacity-75"></span>
                        <span className="relative inline-flex rounded-full h-3 w-3 bg-signal-reserved"></span>
                      </span>
                      Waiting for Mobile Scan...
                    </p>
                    <button 
                      onClick={advance}
                      className="flex w-full items-center justify-center gap-2 rounded-[var(--radius-clay-sm)] bg-signal-reserved px-4 py-2 text-sm font-medium text-white shadow-clay-sm transition-shadow hover:shadow-[0_0_0_1px_rgba(245,158,11,0.3),0_4px_14px_rgba(245,158,11,0.3)]"
                    >
                      <Play size={16} />
                      Simulate Scan (Advance)
                    </button>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Camera Grid */}
            <div className="lg:col-span-3">
              <div className="grid grid-cols-2 gap-5">
                
                <CameraFeed 
                  title="Entry Gate ANPR" 
                  url={`${SERVER_URL}/api/simulation/camera/entry`} 
                  shotKey={shotKey} 
                />
                
                <CameraFeed 
                  title="Exit Gate ANPR" 
                  url={`${SERVER_URL}/api/simulation/camera/exit`} 
                  shotKey={shotKey} 
                />
                
                <CameraFeed 
                  title="Parking Floor 1" 
                  url={`${SERVER_URL}/api/simulation/camera/parking-1`} 
                  shotKey={shotKey} 
                />
                
                <CameraFeed 
                  title="Parking Floor 2" 
                  url={`${SERVER_URL}/api/simulation/camera/parking-2`} 
                  shotKey={shotKey} 
                />

              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}

function CameraFeed({ title, url, shotKey }: { title: string, url: string, shotKey: string }) {
  const [mediaObj, setMediaObj] = useState<{ type: 'image'|'video', url: string } | null>(null);

  useEffect(() => {
    let active = true;
    const fetchMedia = async () => {
      try {
        const res = await fetch(`${url}?t=${Date.now()}`);
        const blob = await res.blob();
        if (!active) return;
        const objectUrl = URL.createObjectURL(blob);
        setMediaObj({
          type: blob.type.startsWith('video') ? 'video' : 'image',
          url: objectUrl
        });
      } catch (e) {
        console.error("Failed to load media", e);
      }
    };
    fetchMedia();
    return () => {
      active = false;
      if (mediaObj) URL.revokeObjectURL(mediaObj.url);
    };
  }, [shotKey, url]);

  return (
    <div className="flex flex-col overflow-hidden rounded-[var(--radius-clay-lg)] bg-bg-surface shadow-clay-raised border border-border-hairline">
      <div className="flex items-center gap-2 border-b border-border-hairline bg-bg-elevated px-4 py-2.5">
        <Video size={16} className="text-text-muted" />
        <span className="font-display text-sm tracking-wider text-text-primary">{title}</span>
        <div className="ml-auto flex items-center gap-1.5">
          <span className="relative flex h-2 w-2">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-signal-available opacity-75"></span>
            <span className="relative inline-flex rounded-full h-2 w-2 bg-signal-available"></span>
          </span>
          <span className="text-[10px] font-medium text-signal-available">LIVE</span>
        </div>
      </div>
      
      <div className="relative aspect-video w-full bg-[#1A1A1A] flex items-center justify-center">
        {mediaObj ? (
          mediaObj.type === 'video' ? (
            <video 
              src={mediaObj.url} 
              autoPlay 
              loop 
              muted 
              className="h-full w-full object-cover"
            />
          ) : (
            <img 
              src={mediaObj.url} 
              alt={title} 
              className="h-full w-full object-cover"
            />
          )
        ) : (
          <div className="flex flex-col items-center gap-2 text-text-muted animate-pulse">
            <Activity size={24} />
            <span className="text-xs">Connecting to stream...</span>
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
