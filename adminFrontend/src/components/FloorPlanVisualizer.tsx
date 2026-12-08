import React, { useMemo, useState, useRef } from 'react';
import {
  ZoomIn,
  ZoomOut,
  Car,
  DoorOpen,
  ArrowRight,
  RotateCcw
} from 'lucide-react';
import { slotCodeOf, slotIdOf } from '../lib/ids';

export interface FloorInfo {
  level: number;
  label: string;
  name: string;
  zones: any[];
  totalSlots: number;
  availableSlots: number;
  occupiedSlots: number;
  reservedSlots: number;
  unavailableSlots: number;
}

interface FloorPlanVisualizerProps {
  floor: FloorInfo;
  slots: any[];
  gates?: any[];
  selectedSlot: any | null;
  pulseSlotId?: number;
  onSelectSlot: (slot: any) => void;
  theme?: 'light' | 'dark';
}

/**
 * ParkIt Official Palette:
 * Deep Forest: #1B211A (Occupied / Hero surface)
 * Olive Green: #628141 (Selected / Active accents)
 * Soft Sage:   #8BAE66 (Available / Open bays)
 * Warm Sand:   #EBD5AB (Reserved / Highlights)
 */
export const FloorPlanVisualizer: React.FC<FloorPlanVisualizerProps> = ({
  floor,
  slots,
  gates = [],
  selectedSlot,
  pulseSlotId,
  onSelectSlot,
  theme = 'light'
}) => {
  const [zoom, setZoom] = useState<number>(1);
  const [hoveredSlot, setHoveredSlot] = useState<any | null>(null);
  const [tooltipPos, setTooltipPos] = useState<{ x: number; y: number } | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const isDark = theme === 'dark';

  // Deterministic schematic arrangement into lanes & parking rows
  const { rows, topGates, bottomGates } = useMemo(() => {
    // Sort slots deterministically by code or id
    const sorted = [...slots].sort((a, b) => {
      const codeA = slotCodeOf(a) || '';
      const codeB = slotCodeOf(b) || '';
      return codeA.localeCompare(codeB, undefined, { numeric: true });
    });

    // Partition into lanes of ~8 to 12 slots per row
    const perRow = 8;
    const chunkedRows: any[][] = [];
    for (let i = 0; i < sorted.length; i += perRow) {
      chunkedRows.push(sorted.slice(i, i + perRow));
    }

    // Filter gates associated with this floor (or Ground level if level === 0 or 1)
    const floorGates = gates.filter(() => {
      if (floor.level === 0 || floor.level === 1) return true;
      return false;
    });

    const entryGates = floorGates.filter(
      (g: any) => (g.gate_type ?? g.type ?? '').toUpperCase() === 'ENTRY'
    );
    const exitGates = floorGates.filter(
      (g: any) => (g.gate_type ?? g.type ?? '').toUpperCase() === 'EXIT'
    );

    return {
      rows: chunkedRows,
      topGates: entryGates,
      bottomGates: exitGates
    };
  }, [slots, gates, floor.level]);

  const handleZoomIn = () => setZoom((z) => Math.min(z + 0.15, 1.8));
  const handleZoomOut = () => setZoom((z) => Math.max(z - 0.15, 0.65));
  const handleResetZoom = () => setZoom(1);

  const handleSlotMouseEnter = (slot: any, e: React.MouseEvent) => {
    setHoveredSlot(slot);
    const rect = e.currentTarget.getBoundingClientRect();
    const parentRect = containerRef.current?.getBoundingClientRect();
    if (parentRect) {
      setTooltipPos({
        x: rect.left - parentRect.left + rect.width / 2,
        y: rect.top - parentRect.top - 10
      });
    }
  };

  const handleSlotMouseLeave = () => {
    setHoveredSlot(null);
    setTooltipPos(null);
  };

  // Helper for slot state styling according to ParkIt official palette
  const getSlotVisuals = (status: string, isSelected: boolean) => {
    if (isSelected) {
      return {
        bg: 'bg-[#628141] text-white border-2 border-white shadow-[0_0_16px_rgba(98,129,65,0.7)] scale-[1.04]',
        carColor: '#ffffff',
        indicator: '#ffffff',
        statusText: 'SELECTED'
      };
    }

    switch (status) {
      case 'AVAILABLE':
        return {
          bg: isDark
            ? 'bg-[#8BAE66]/20 border border-[#8BAE66]/50 text-[#8BAE66] hover:bg-[#8BAE66]/35'
            : 'bg-[#8BAE66]/25 border border-[#8BAE66] text-[#1B211A] hover:bg-[#8BAE66]/40',
          carColor: '#8BAE66',
          indicator: '#8BAE66',
          statusText: 'AVAILABLE'
        };
      case 'OCCUPIED':
        return {
          bg: isDark
            ? 'bg-[#1B211A] border border-rose-500/40 text-rose-300 hover:border-rose-400'
            : 'bg-[#1B211A] border border-[#1B211A] text-white hover:bg-[#283226]',
          carColor: isDark ? '#fb7185' : '#EBD5AB',
          indicator: isDark ? '#f43f5e' : '#f87171',
          statusText: 'OCCUPIED'
        };
      case 'RESERVED':
        return {
          bg: isDark
            ? 'bg-[#EBD5AB]/20 border border-[#EBD5AB]/60 text-[#EBD5AB] hover:bg-[#EBD5AB]/35'
            : 'bg-[#EBD5AB]/40 border border-[#c4a974] text-[#4a3b1a] hover:bg-[#EBD5AB]/60',
          carColor: '#EBD5AB',
          indicator: '#d97706',
          statusText: 'RESERVED'
        };
      default:
        return {
          bg: isDark
            ? 'bg-slate-800/40 border border-slate-700/60 text-slate-400'
            : 'bg-slate-200/60 border border-slate-300 text-slate-500',
          carColor: '#94a3b8',
          indicator: '#94a3b8',
          statusText: 'MAINTENANCE'
        };
    }
  };

  return (
    <div
      ref={containerRef}
      className={`relative w-full rounded-2xl overflow-hidden border transition-all duration-300 ${
        isDark
          ? 'bg-[#0f090b] border-rose-500/20 shadow-2xl'
          : 'bg-[#F9FAF8] border-slate-200 shadow-sm'
      }`}
    >
      {/* ── Floor Plan Blueprint Canvas Header ── */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 border-b border-black/5 dark:border-rose-500/20 bg-white/70 dark:bg-[#140b0e] backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#628141]/15 text-[#628141] dark:text-[#8BAE66] font-display font-bold text-sm border border-[#628141]/30">
            {floor.label}
          </div>
          <div>
            <h3 className="font-display text-base font-bold text-slate-900 dark:text-white flex items-center gap-2">
              {floor.name}
              <span className="text-[10px] font-mono font-normal uppercase px-2 py-0.5 rounded-full bg-slate-100 dark:bg-rose-950/40 text-slate-600 dark:text-rose-300">
                2D Schematic Blueprint
              </span>
            </h3>
            <p className="text-[11px] text-slate-400 font-mono">
              {floor.availableSlots} bays available • {floor.occupiedSlots} parked • {floor.totalSlots} configured
            </p>
          </div>
        </div>

        {/* Zoom & View Controls */}
        <div className="flex items-center gap-1.5 bg-slate-100 dark:bg-[#1a0f12] p-1 rounded-xl border border-slate-200/80 dark:border-rose-500/20">
          <button
            type="button"
            onClick={handleZoomIn}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-rose-950/50 hover:text-slate-900 transition-colors cursor-pointer"
            title="Zoom In"
          >
            <ZoomIn size={15} />
          </button>
          <span className="text-[11px] font-mono px-1 font-semibold text-slate-500 dark:text-slate-400">
            {Math.round(zoom * 100)}%
          </span>
          <button
            type="button"
            onClick={handleZoomOut}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-rose-950/50 hover:text-slate-900 transition-colors cursor-pointer"
            title="Zoom Out"
          >
            <ZoomOut size={15} />
          </button>
          <button
            type="button"
            onClick={handleResetZoom}
            className="p-1.5 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-rose-950/50 hover:text-slate-900 transition-colors cursor-pointer ml-0.5"
            title="Fit to Window"
          >
            <RotateCcw size={13} />
          </button>
        </div>
      </div>

      {/* ── Schematic Blueprint Viewport ── */}
      <div className="overflow-auto max-h-[620px] p-6 no-scrollbar flex items-center justify-center min-h-[460px]">
        <div
          style={{
            transform: `scale(${zoom})`,
            transformOrigin: 'top center',
            transition: 'transform 200ms cubic-bezier(0.2, 0, 0, 1)'
          }}
          className="relative inline-flex flex-col items-center gap-6 p-6 rounded-2xl border border-dashed border-slate-300 dark:border-rose-500/30 bg-white/50 dark:bg-[#130b0e] shadow-inner"
        >
          {/* Top Entry Gates (if configured on ground floor) */}
          {topGates.length > 0 && (
            <div className="w-full flex items-center justify-around pb-2 border-b-2 border-dashed border-emerald-500/40">
              {topGates.map((gate: any) => (
                <div
                  key={gate.gate_id ?? gate.id}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-300 dark:border-emerald-600/40 text-emerald-800 dark:text-emerald-300 shadow-sm"
                >
                  <DoorOpen size={16} className="text-emerald-600" />
                  <span className="font-mono text-xs font-bold uppercase tracking-wider">
                    {gate.name || 'ENTRY GATE'}
                  </span>
                  <ArrowRight size={14} className="text-emerald-500 animate-pulse" />
                </div>
              ))}
            </div>
          )}

          {/* Floor Level Watermark Tag */}
          <div className="absolute top-3 left-4 pointer-events-none select-none opacity-40">
            <span className="font-display font-extrabold text-3xl tracking-widest uppercase text-slate-400 dark:text-rose-500/30">
              {floor.name}
            </span>
          </div>

          {/* Parking Rows & Driving Lanes Layout */}
          {rows.length === 0 ? (
            <div className="py-16 px-12 text-center text-slate-400">
              <Car size={32} className="mx-auto mb-2 opacity-50 text-slate-400" />
              <p className="text-sm font-medium">No parking bays configured on this floor.</p>
              <p className="text-xs text-slate-500 mt-1">Configure slots in the Configuration section.</p>
            </div>
          ) : (
            rows.map((rowSlots, rowIndex) => {
              return (
                <React.Fragment key={`row-${rowIndex}`}>
                  {/* Top Driving Lane between pairs of rows */}
                  {rowIndex > 0 && rowIndex % 2 === 0 && (
                    <div className="w-full h-12 rounded-lg bg-slate-100/80 dark:bg-black/40 border-y border-dashed border-slate-300 dark:border-rose-500/30 flex items-center justify-between px-6 my-1 select-none pointer-events-none">
                      <div className="flex items-center gap-2 text-[10px] font-mono tracking-widest text-slate-400 dark:text-rose-400/50 uppercase">
                        <span>DRIVE LANE</span>
                        <ArrowRight size={13} className="text-slate-400" />
                      </div>
                      <div className="flex-1 mx-4 h-0 border-b border-dashed border-amber-400/50" />
                      <div className="flex items-center gap-2 text-[10px] font-mono tracking-widest text-slate-400 dark:text-rose-400/50 uppercase">
                        <ArrowRight size={13} className="text-slate-400" />
                        <span>SPEED 10 KM/H</span>
                      </div>
                    </div>
                  )}

                  {/* Parking Spaces in this Row */}
                  <div className="flex flex-wrap items-center justify-center gap-3">
                    {rowSlots.map((slot: any) => {
                      const id = slotIdOf(slot);
                      const code = slotCodeOf(slot);
                      const isSelected = selectedSlot && slotIdOf(selectedSlot) === id;
                      const isPulsing = pulseSlotId === id;
                      const slotType = slot.slot_type ?? slot.type;
                      const session = slot.parking_sessions?.[0];
                      const isOccupied = slot.status === 'OCCUPIED';

                      const visuals = getSlotVisuals(slot.status, isSelected);

                      return (
                        <div
                          key={id ?? code}
                          onClick={() => onSelectSlot(slot)}
                          onMouseEnter={(e) => handleSlotMouseEnter(slot, e)}
                          onMouseLeave={handleSlotMouseLeave}
                          className={`group relative flex flex-col items-center justify-between w-16 h-24 sm:w-18 sm:h-28 rounded-lg p-1.5 transition-all duration-200 cursor-pointer select-none ${
                            visuals.bg
                          } ${isPulsing ? 'animate-bounce' : ''}`}
                        >
                          {/* Top Bay Line & Status Dot */}
                          <div className="w-full flex items-center justify-between">
                            <span className="font-mono text-[10px] font-extrabold tracking-tight truncate">
                              {code}
                            </span>
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: visuals.indicator }}
                            />
                          </div>

                          {/* Center: Vehicle Silhouette or Vacant Bay Symbol */}
                          <div className="my-auto flex flex-col items-center justify-center">
                            {isOccupied ? (
                              <div className="flex flex-col items-center transform transition-transform group-hover:scale-110">
                                <Car
                                  size={26}
                                  className="stroke-[1.8]"
                                  style={{ color: visuals.carColor }}
                                />
                                {session?.vehicle?.license_plate && (
                                  <span className="text-[8px] font-mono font-bold uppercase truncate max-w-[58px] mt-0.5 bg-black/40 px-1 rounded text-white">
                                    {session.vehicle.license_plate.slice(-4)}
                                  </span>
                                )}
                              </div>
                            ) : (
                              <div className="flex flex-col items-center opacity-40 group-hover:opacity-80 transition-opacity">
                                <div className="w-8 h-12 border border-dashed border-current rounded-sm flex items-center justify-center text-[9px] font-mono">
                                  P
                                </div>
                              </div>
                            )}
                          </div>

                          {/* Bottom Slot Type indicator */}
                          <div className="w-full flex items-center justify-between text-[8px] font-mono opacity-70 border-t border-current/20 pt-0.5">
                            <span className="uppercase">{slotType ? slotType.slice(0, 3) : 'STD'}</span>
                            <span>#{id}</span>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </React.Fragment>
              );
            })
          )}

          {/* Bottom Exit Gates (if configured on ground level) */}
          {bottomGates.length > 0 && (
            <div className="w-full flex items-center justify-around pt-3 border-t-2 border-dashed border-rose-500/40">
              {bottomGates.map((gate: any) => (
                <div
                  key={gate.gate_id ?? gate.id}
                  className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-300 dark:border-rose-600/40 text-rose-800 dark:text-rose-300 shadow-sm"
                >
                  <ArrowRight size={14} className="text-rose-500 rotate-180" />
                  <span className="font-mono text-xs font-bold uppercase tracking-wider">
                    {gate.name || 'EXIT GATE'}
                  </span>
                  <DoorOpen size={16} className="text-rose-600" />
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* ── Compact Live Hover Tooltip ── */}
      {hoveredSlot && tooltipPos && (
        <div
          style={{
            position: 'absolute',
            left: tooltipPos.x,
            top: tooltipPos.y,
            transform: 'translate(-50%, -100%)',
            pointerEvents: 'none'
          }}
          className="z-50 px-3 py-2 rounded-xl bg-[#1B211A] text-white shadow-xl border border-white/20 text-xs animate-scale-in"
        >
          <div className="flex items-center gap-1.5 font-bold font-mono">
            <span>{slotCodeOf(hoveredSlot)}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded bg-white/20 uppercase font-sans">
              {hoveredSlot.status}
            </span>
          </div>
          <div className="text-[10px] text-slate-300 font-mono mt-1 space-y-0.5">
            <p>Zone: {hoveredSlot.zone?.name ?? `Zone #${hoveredSlot.zone_id}`}</p>
            {hoveredSlot.parking_sessions?.[0]?.vehicle?.license_plate && (
              <p className="text-emerald-300 font-bold">
                Plate: {hoveredSlot.parking_sessions[0].vehicle.license_plate}
              </p>
            )}
            <p className="text-amber-200">Click bay to open Slot Inspector</p>
          </div>
        </div>
      )}

      {/* ── Blueprint Legend Footer ── */}
      <div className="p-3 border-t border-black/5 dark:border-rose-500/20 bg-white/80 dark:bg-[#140b0e] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
          <span className="text-slate-400 font-mono uppercase text-[10px]">PALETTE:</span>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-[#8BAE66] border border-[#628141]" />
            <span className="text-slate-700 dark:text-slate-200 text-xs">Available (Soft Sage)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-[#1B211A] border border-white/40" />
            <span className="text-slate-700 dark:text-slate-200 text-xs">Occupied (Deep Forest)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-[#EBD5AB] border border-[#c4a974]" />
            <span className="text-slate-700 dark:text-slate-200 text-xs">Reserved (Warm Sand)</span>
          </div>
          <div className="flex items-center gap-1.5">
            <span className="w-3.5 h-3.5 rounded bg-[#628141] border border-white" />
            <span className="text-slate-700 dark:text-slate-200 text-xs">Selected (Olive Green)</span>
          </div>
        </div>

        <div className="text-[11px] font-mono text-slate-400">
          Showing Level {floor.level} • {slots.length} Bays Active
        </div>
      </div>
    </div>
  );
};
