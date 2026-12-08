import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { getFacilityMap, saveFacilityMap } from '../api/facilities';
import { useAuthStore } from '../store/authStore';
import { MapPin, GitCommit, Save, Trash2, Plus, AlertCircle, CheckCircle2, Layers } from 'lucide-react';

type NavNodeType = 'GATE' | 'JUNCTION' | 'ZONE_ENTRY' | 'RAMP' | 'ELEVATOR' | 'SLOT';

interface MapNode {
  id: string;
  label: string;
  type: NavNodeType;
  x: number;
  y: number;
  floor: number;
  zoneId?: number;
  gateId?: number;
  slotId?: number;
}

interface MapEdge {
  from: string;
  to: string;
  distance: number;
  directionHint?: string;
  floorChange?: boolean;
}

export const FacilityMapConfig: React.FC = () => {
  const { activeFacilityId } = useAuthStore();
  const queryClient = useQueryClient();

  const [floor, setFloor] = useState<number>(1);
  const [mode, setMode] = useState<'SELECT' | 'ADD_NODE' | 'CONNECT'>('ADD_NODE');
  const [nodeType, setNodeType] = useState<NavNodeType>('JUNCTION');
  const [selectedGateId, setSelectedGateId] = useState<number | undefined>();
  const [selectedSlotId, setSelectedSlotId] = useState<number | undefined>();
  const [connectFrom, setConnectFrom] = useState<string | null>(null);
  const [nodes, setNodes] = useState<MapNode[]>([]);
  const [edges, setEdges] = useState<MapEdge[]>([]);
  const [statusMsg, setStatusMsg] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['facility-map', activeFacilityId],
    queryFn: () => getFacilityMap(activeFacilityId!),
    enabled: !!activeFacilityId,
  });

  useEffect(() => {
    if (data?.map) {
      setNodes(data.map.nodes || []);
      setEdges(data.map.edges || []);
    } else {
      setNodes([]);
      setEdges([]);
    }
  }, [data]);

  const saveMutation = useMutation({
    mutationFn: () =>
      saveFacilityMap(activeFacilityId!, {
        width: 1000,
        height: 600,
        nodes,
        edges,
        zones: [],
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['facility-map', activeFacilityId] });
      setStatusMsg({ type: 'ok', text: 'Indoor navigation map saved and validated.' });
    },
    onError: (err: any) => {
      setStatusMsg({
        type: 'err',
        text: err?.response?.data?.error || 'Failed to save map. Check connections.',
      });
    },
  });

  const handleCanvasClick = (e: React.MouseEvent<SVGSVGElement>) => {
    if (mode !== 'ADD_NODE') return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = Math.round(((e.clientX - rect.left) / rect.width) * 1000);
    const y = Math.round(((e.clientY - rect.top) / rect.height) * 600);

    let label = `${nodeType} ${nodes.length + 1}`;
    if (nodeType === 'GATE' && selectedGateId) {
      const g = data?.gates?.find((gt: any) => gt.gate_id === selectedGateId);
      if (g) label = g.name;
    } else if (nodeType === 'SLOT' && selectedSlotId) {
      const s = data?.slots?.find((sl: any) => sl.slot_id === selectedSlotId);
      if (s) label = s.slot_code;
    }

    const newNode: MapNode = {
      id: `n_${Date.now()}`,
      label,
      type: nodeType,
      x,
      y,
      floor,
      gateId: nodeType === 'GATE' ? selectedGateId : undefined,
      slotId: nodeType === 'SLOT' ? selectedSlotId : undefined,
    };
    setNodes((prev) => [...prev, newNode]);
    setStatusMsg(null);
  };

  const handleNodeClick = (e: React.MouseEvent, node: MapNode) => {
    e.stopPropagation();
    if (mode === 'CONNECT') {
      if (!connectFrom) {
        setConnectFrom(node.id);
      } else if (connectFrom === node.id) {
        setConnectFrom(null);
      } else {
        const exists = edges.some(
          (ed) =>
            (ed.from === connectFrom && ed.to === node.id) ||
            (ed.from === node.id && ed.to === connectFrom),
        );
        if (exists) {
          setStatusMsg({ type: 'err', text: 'Connection already exists between these nodes.' });
          setConnectFrom(null);
          return;
        }
        const fromNode = nodes.find((n) => n.id === connectFrom)!;
        const distMeters = Math.max(
          2,
          Math.round(Math.hypot(node.x - fromNode.x, node.y - fromNode.y) / 10),
        );
        setEdges((prev) => [
          ...prev,
          {
            from: connectFrom,
            to: node.id,
            distance: distMeters,
            floorChange: fromNode.floor !== node.floor,
          },
        ]);
        setConnectFrom(null);
        setStatusMsg(null);
      }
    }
  };

  const removeNode = (id: string) => {
    setNodes((prev) => prev.filter((n) => n.id !== id));
    setEdges((prev) => prev.filter((ed) => ed.from !== id && ed.to !== id));
  };

  if (!activeFacilityId) {
    return (
      <div className="rounded-[var(--radius-clay)] bg-bg-surface p-8 text-center shadow-clay">
        <p className="text-text-secondary">Select a facility from the top bar to configure its indoor map.</p>
      </div>
    );
  }

  const floorNodes = nodes.filter((n) => n.floor === floor);
  const nodeColor = (type: NavNodeType) => {
    switch (type) {
      case 'GATE':
        return '#0d9488';
      case 'SLOT':
        return '#2563eb';
      case 'RAMP':
      case 'ELEVATOR':
        return '#d97706';
      default:
        return '#475569';
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-text-primary">Indoor Navigation Map</h1>
          <p className="text-sm text-text-secondary">
            Place gates, junctions, ramps, and slots, then connect them to enable turn-by-turn navigation.
          </p>
        </div>
        <button
          onClick={() => saveMutation.mutate()}
          disabled={saveMutation.isPending}
          className="flex items-center gap-2 rounded-[var(--radius-clay-sm)] bg-accent-brand px-4 py-2.5 text-sm font-semibold text-white shadow-clay-sm transition hover:opacity-95 disabled:opacity-50"
        >
          <Save size={16} />
          {saveMutation.isPending ? 'Saving...' : 'Save Map Layout'}
        </button>
      </div>

      {statusMsg && (
        <div
          className={`flex items-center gap-2 rounded-[var(--radius-clay-sm)] border px-4 py-3 text-sm ${
            statusMsg.type === 'ok'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-red-200 bg-red-50 text-red-800'
          }`}
        >
          {statusMsg.type === 'ok' ? <CheckCircle2 size={16} /> : <AlertCircle size={16} />}
          <span>{statusMsg.text}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Controls Bento Card */}
        <div className="space-y-4 rounded-[var(--radius-clay)] border border-border-hairline bg-bg-surface p-5 shadow-clay">
          <div>
            <label className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-text-muted">
              <Layers size={14} /> Floor Level
            </label>
            <div className="flex gap-2">
              {[1, 2, 3].map((f) => (
                <button
                  key={f}
                  onClick={() => setFloor(f)}
                  className={`flex-1 rounded-lg py-1.5 text-sm font-medium transition ${
                    floor === f
                      ? 'bg-accent-brand text-white shadow-sm'
                      : 'bg-bg-base text-text-secondary hover:bg-bg-elevated'
                  }`}
                >
                  F{f}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-text-muted">
              Tool Mode
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => {
                  setMode('ADD_NODE');
                  setConnectFrom(null);
                }}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${
                  mode === 'ADD_NODE' ? 'bg-accent-brand text-white' : 'bg-bg-base text-text-secondary'
                }`}
              >
                <Plus size={14} /> Place Node
              </button>
              <button
                onClick={() => setMode('CONNECT')}
                className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-semibold ${
                  mode === 'CONNECT' ? 'bg-accent-brand text-white' : 'bg-bg-base text-text-secondary'
                }`}
              >
                <GitCommit size={14} /> Connect
              </button>
            </div>
          </div>

          {mode === 'ADD_NODE' && (
            <div className="space-y-3 border-t border-border-hairline pt-3">
              <label className="block text-xs font-semibold uppercase tracking-wider text-text-muted">
                Node Type
              </label>
              <select
                value={nodeType}
                onChange={(e) => setNodeType(e.target.value as NavNodeType)}
                className="w-full rounded-lg border border-border-hairline bg-bg-base px-3 py-2 text-sm text-text-primary"
              >
                <option value="GATE">Entry / Exit Gate</option>
                <option value="JUNCTION">Aisle Junction</option>
                <option value="RAMP">Ramp / Floor Transition</option>
                <option value="ELEVATOR">Elevator</option>
                <option value="SLOT">Parking Slot</option>
              </select>

              {nodeType === 'GATE' && (
                <select
                  value={selectedGateId || ''}
                  onChange={(e) => setSelectedGateId(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full rounded-lg border border-border-hairline bg-bg-base px-3 py-2 text-sm text-text-primary"
                >
                  <option value="">Link Gate (optional)</option>
                  {data?.gates?.map((g: any) => (
                    <option key={g.gate_id} value={g.gate_id}>
                      {g.name}
                    </option>
                  ))}
                </select>
              )}

              {nodeType === 'SLOT' && (
                <select
                  value={selectedSlotId || ''}
                  onChange={(e) => setSelectedSlotId(e.target.value ? Number(e.target.value) : undefined)}
                  className="w-full rounded-lg border border-border-hairline bg-bg-base px-3 py-2 text-sm text-text-primary"
                >
                  <option value="">Link Slot (optional)</option>
                  {data?.slots?.map((s: any) => (
                    <option key={s.slot_id} value={s.slot_id}>
                      {s.slot_code} ({s.slot_type})
                    </option>
                  ))}
                </select>
              )}
            </div>
          )}

          <div className="border-t border-border-hairline pt-3">
            <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-text-muted">
              Nodes on Floor {floor} ({floorNodes.length})
            </p>
            <div className="max-h-48 space-y-1.5 overflow-y-auto">
              {floorNodes.map((n) => (
                <div
                  key={n.id}
                  className="flex items-center justify-between rounded-lg bg-bg-base px-2.5 py-1.5 text-xs"
                >
                  <span className="flex items-center gap-1.5 font-medium text-text-primary">
                    <MapPin size={12} style={{ color: nodeColor(n.type) }} />
                    {n.label}
                  </span>
                  <button onClick={() => removeNode(n.id)} className="text-text-muted hover:text-red-500">
                    <Trash2 size={13} />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 2D Map Canvas */}
        <div className="rounded-[var(--radius-clay)] border border-border-hairline bg-bg-surface p-4 shadow-clay lg:col-span-3">
          {isLoading ? (
            <div className="flex h-[520px] items-center justify-center text-sm text-text-muted">
              Loading facility map...
            </div>
          ) : (
            <svg
              viewBox="0 0 1000 600"
              onClick={handleCanvasClick}
              className="h-[520px] w-full cursor-crosshair rounded-xl border border-border-hairline bg-[#f8fafc]"
            >
              {/* Grid */}
              <defs>
                <pattern id="grid" width="50" height="50" patternUnits="userSpaceOnUse">
                  <path d="M 50 0 L 0 0 0 50" fill="none" stroke="#e2e8f0" strokeWidth="1" />
                </pattern>
              </defs>
              <rect width="1000" height="600" fill="url(#grid)" />

              {/* Edges */}
              {edges.map((ed, idx) => {
                const a = nodes.find((n) => n.id === ed.from);
                const b = nodes.find((n) => n.id === ed.to);
                if (!a || !b) return null;
                if (a.floor !== floor && b.floor !== floor) return null;
                return (
                  <g key={idx}>
                    <line
                      x1={a.x}
                      y1={a.y}
                      x2={b.x}
                      y2={b.y}
                      stroke={ed.floorChange ? '#d97706' : '#64748b'}
                      strokeWidth="3"
                      strokeDasharray={ed.floorChange ? '6,4' : undefined}
                    />
                    <text
                      x={(a.x + b.x) / 2}
                      y={(a.y + b.y) / 2 - 6}
                      fontSize="11"
                      fill="#475569"
                      textAnchor="middle"
                    >
                      {ed.distance}m
                    </text>
                  </g>
                );
              })}

              {/* Nodes */}
              {floorNodes.map((n) => {
                const isSelected = connectFrom === n.id;
                return (
                  <g key={n.id} onClick={(e) => handleNodeClick(e, n)} className="cursor-pointer">
                    <circle
                      cx={n.x}
                      cy={n.y}
                      r={isSelected ? 14 : 10}
                      fill={nodeColor(n.type)}
                      stroke={isSelected ? '#0f172a' : '#ffffff'}
                      strokeWidth="3"
                    />
                    <text
                      x={n.x}
                      y={n.y + 22}
                      fontSize="12"
                      fontWeight="600"
                      fill="#1e293b"
                      textAnchor="middle"
                    >
                      {n.label}
                    </text>
                  </g>
                );
              })}
            </svg>
          )}
        </div>
      </div>
    </div>
  );
};
