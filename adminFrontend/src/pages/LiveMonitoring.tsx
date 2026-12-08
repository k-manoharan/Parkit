import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { getZones, getFacilitySlots } from '../api/facilities';
import { getGates } from '../api/gates';
import { FloorPlanVisualizer, type FloorInfo } from '../components/FloorPlanVisualizer';
import { getDetections } from '../api/sessions';
import { useSlotStatusEvents, useAlertEvents } from '../hooks/useSocketEvents';
import {
  Loader2,
  RefreshCw,
  Search,
  Layers,
  CheckCircle2,
  Car,
  Clock,
  Accessibility,
  Bike,
  Zap,
  X,
  LayoutGrid,
  List,
  Sparkles
} from 'lucide-react';
import { slotCodeOf, slotIdOf, zoneIdOf } from '../lib/ids';
import { EmptyState } from '../components/ui';
import { LiveEventFeed, type FeedEvent } from '../components/LiveEventFeed';
import { SlotDetailDrawer } from '../components/SlotDetailDrawer';
import { socketManager } from '../sockets/socketManager';
import { MagicBento, type MagicBentoItem } from '../components/MagicBento';
import { useTheme } from '../context/ThemeContext';

export const LiveMonitoring: React.FC = () => {
  const { activeFacilityId } = useAuthStore();
  const { theme } = useTheme();
  const navigate = useNavigate();

  // State
  const [zoneFilter, setZoneFilter] = useState<number | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [typeFilter, setTypeFilter] = useState<string>('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSlot, setSelectedSlot] = useState<any>(null);
  const [pulseId, setPulseId] = useState<number | undefined>();
  const [lastUpdated, setLastUpdated] = useState<Date>(new Date());
  const [viewDensity, setViewDensity] = useState<'normal' | 'compact'>('normal');

  const [selectedFloorLevel, setSelectedFloorLevel] = useState<number | 'all'>('all');
  const [selectedViewMode, setSelectedViewMode] = useState<'floorplan' | 'grid'>('floorplan');

  // Real-time Socket Subscriptions
  useSlotStatusEvents(activeFacilityId);
  useAlertEvents(activeFacilityId);

  // Queries
  const { data: zones, isLoading: zonesLoading, refetch: refetchZones } = useQuery({
    queryKey: ['facilities', activeFacilityId, 'zones'],
    queryFn: () => getZones(activeFacilityId!),
    enabled: !!activeFacilityId,
  });

  const {
    data: facilitySlots,
    isLoading: slotsLoading,
    isRefetching: slotsRefetching,
    refetch: refetchSlots,
  } = useQuery({
    queryKey: ['facilities', activeFacilityId, 'slots'],
    queryFn: async () => {
      const data = await getFacilitySlots(activeFacilityId!);
      setLastUpdated(new Date());
      return data;
    },
    enabled: !!activeFacilityId,
    retry: false,
  });

  const { data: detections, refetch: refetchDetections } = useQuery({
    queryKey: ['detections'],
    queryFn: getDetections,
    retry: false,
  });

  const { data: facilityGates } = useQuery({
    queryKey: ['gates'],
    queryFn: getGates,
  });

  // Calculate Metrics from Live Data
  const counts = useMemo(() => {
    const list = facilitySlots || [];
    const total = list.length;
    const available = list.filter((s: any) => s.status === 'AVAILABLE').length;
    const occupied = list.filter((s: any) => s.status === 'OCCUPIED').length;
    const reserved = list.filter((s: any) => s.status === 'RESERVED').length;
    const unavailable = list.filter(
      (s: any) => !['AVAILABLE', 'OCCUPIED', 'RESERVED'].includes(s.status)
    ).length;

    const occupancyRate = total > 0 ? Math.round((occupied / total) * 100) : 0;
    const availableRate = total > 0 ? Math.round((available / total) * 100) : 0;
    const reservedRate = total > 0 ? Math.round((reserved / total) * 100) : 0;
    const unavailableRate = total > 0 ? Math.round((unavailable / total) * 100) : 0;

    return {
      total,
      available,
      occupied,
      reserved,
      unavailable,
      occupancyRate,
      availableRate,
      reservedRate,
      unavailableRate,
    };
  }, [facilitySlots]);

  // Transform Detections into standard feed timeline
  const feedEvents: FeedEvent[] = useMemo(() => {
    if (!detections || detections.length === 0) return [];
    return detections.map((d: any, idx: number) => {
      if (d.detection_type === 'VEHICLE_PLATE') {
        return {
          id: d.detection_id ?? idx,
          type: 'GATE',
          title: `Gate ${d.gate_id ?? 'ANPR'} • ${d.license_plate_detected ?? 'Plate detected'}`,
          subtitle: `Confidence ${(d.confidence ? Math.round(d.confidence * 100) : 98)}% • Direction ${d.direction || 'IN'}`,
          timestamp: d.timestamp || d.created_at || new Date().toISOString(),
          status: 'PROCESSED',
          source: 'ANPR Camera',
        };
      }
      return {
        id: d.detection_id ?? idx,
        type: 'OCCUPANCY',
        title: `Slot ${d.slot?.slot_code ?? d.slot_id} → ${d.detected_status}`,
        subtitle: `Occupancy sensor status transitioned to ${d.detected_status}`,
        timestamp: d.timestamp || d.created_at || new Date().toISOString(),
        status: d.detected_status,
        source: 'Vision AI',
      };
    });
  }, [detections]);

  // MagicBento feature & metric cards configuration
  const bentoItems: MagicBentoItem[] = useMemo(() => {
    return [
      {
        id: 'total-slots',
        label: 'CAPACITY',
        title: `${counts.total} Total Slots`,
        description: 'Facility total active parking bays',
        icon: <Layers size={16} className="text-teal-600" />,
        colSpan: 1,
        content: (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between text-slate-500">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Total Slots</span>
              <Layers size={16} className="text-teal-600" />
            </div>
            <div>
              <span className="font-display text-3xl font-bold text-slate-800">{counts.total}</span>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">100% capacity registered</p>
            </div>
            <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
              <div className="h-full bg-slate-400 rounded-full" style={{ width: '100%' }} />
            </div>
          </div>
        )
      },
      {
        id: 'available-slots',
        label: 'AVAILABLE',
        title: `${counts.available} Open Bays`,
        description: `${counts.availableRate}% available for drivers`,
        icon: <CheckCircle2 size={16} className="text-emerald-500" />,
        colSpan: 1,
        content: (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between text-emerald-700">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Available</span>
              <CheckCircle2 size={16} className="text-emerald-500" />
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="font-display text-3xl font-bold text-emerald-600">{counts.available}</span>
                <span className="text-xs font-mono font-semibold text-emerald-600">{counts.availableRate}%</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">Ready for allocation</p>
            </div>
            <div className="h-1.5 w-full bg-emerald-100 rounded-full overflow-hidden">
              <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${counts.availableRate}%` }} />
            </div>
          </div>
        )
      },
      {
        id: 'occupied-slots',
        label: 'OCCUPIED',
        title: `${counts.occupied} Occupied`,
        description: `${counts.occupancyRate}% occupancy utilization`,
        icon: <Car size={16} className="text-rose-500" />,
        colSpan: 1,
        content: (
          <div className="flex flex-col justify-between h-full">
            <div className="flex items-center justify-between text-rose-700">
              <span className="text-[11px] font-semibold uppercase tracking-wider">Occupied</span>
              <Car size={16} className="text-rose-500" />
            </div>
            <div>
              <div className="flex items-baseline justify-between">
                <span className="font-display text-3xl font-bold text-rose-600">{counts.occupied}</span>
                <span className="text-xs font-mono font-semibold text-rose-600">{counts.occupancyRate}%</span>
              </div>
              <p className="text-[11px] text-slate-400 font-mono mt-0.5">Active vehicles parked</p>
            </div>
            <div className="h-1.5 w-full bg-rose-100 rounded-full overflow-hidden">
              <div className="h-full bg-rose-500 rounded-full" style={{ width: `${counts.occupancyRate}%` }} />
            </div>
          </div>
        )
      },
      {
        id: 'analytics-flow',
        label: 'PEAK FLOW ARTWORK',
        title: 'Occupancy Flow Rate',
        description: 'Real-time telemetry trend',
        visual: 'analytics',
        colSpan: 1
      }
    ];
  }, [counts]);

  // Dynamic Floor Structure derived directly from backend zones & slots
  const floors: FloorInfo[] = useMemo(() => {
    const list = facilitySlots || [];
    const zoneList = zones || [];

    // Map each zone to its floor level
    const zoneFloorMap = new Map<number, number>();
    zoneList.forEach((z: any) => {
      const zid = zoneIdOf(z);
      if (zid != null) {
        // floor_level or floorLevel
        const level = z.floor_level ?? z.floorLevel ?? 0;
        zoneFloorMap.set(zid, level);
      }
    });

    // Group slots by floor level
    const floorMap = new Map<number, any[]>();
    list.forEach((s: any) => {
      const zid = s.zone_id;
      const level = zoneFloorMap.get(zid) ?? s.floor ?? 0;
      if (!floorMap.has(level)) {
        floorMap.set(level, []);
      }
      floorMap.get(level)!.push(s);
    });

    // If no slots exist yet, ensure at least Ground Floor
    if (floorMap.size === 0) {
      floorMap.set(0, []);
    }

    const formatFloorName = (lvl: number) => {
      if (lvl === 0) return 'Ground Floor';
      if (lvl === 1) return 'First Floor';
      if (lvl > 1) return `Level ${lvl}`;
      if (lvl === -1) return 'Basement 1';
      if (lvl < -1) return `Basement ${Math.abs(lvl)}`;
      return `Floor ${lvl}`;
    };

    const formatFloorLabel = (lvl: number) => {
      if (lvl === 0) return 'G';
      if (lvl > 0) return `F${lvl}`;
      return `B${Math.abs(lvl)}`;
    };

    const levels = Array.from(floorMap.keys()).sort((a, b) => a - b);

    return levels.map((lvl) => {
      const floorSlots = floorMap.get(lvl) || [];
      const total = floorSlots.length;
      const available = floorSlots.filter((s: any) => s.status === 'AVAILABLE').length;
      const occupied = floorSlots.filter((s: any) => s.status === 'OCCUPIED').length;
      const reserved = floorSlots.filter((s: any) => s.status === 'RESERVED').length;
      const unavailable = floorSlots.filter(
        (s: any) => !['AVAILABLE', 'OCCUPIED', 'RESERVED'].includes(s.status)
      ).length;

      return {
        level: lvl,
        label: formatFloorLabel(lvl),
        name: formatFloorName(lvl),
        zones: zoneList.filter((z: any) => (zoneFloorMap.get(zoneIdOf(z)!) ?? 0) === lvl),
        totalSlots: total,
        availableSlots: available,
        occupiedSlots: occupied,
        reservedSlots: reserved,
        unavailableSlots: unavailable,
      };
    });
  }, [facilitySlots, zones]);

  // Default selected floor level
  const currentFloor = useMemo(() => {
    if (floors.length === 0) return null;
    if (selectedFloorLevel === 'all') {
      // Prefer Ground (0) or First level (1) by default
      const ground = floors.find((f) => f.level === 0) || floors[0];
      return ground;
    }
    return floors.find((f) => f.level === selectedFloorLevel) || floors[0];
  }, [floors, selectedFloorLevel]);

  // Filter slots
  const filteredSlots = useMemo(() => {
    let list = facilitySlots || [];

    // Filter by selected floor if in floorplan or specific floor view
    if (selectedFloorLevel !== 'all') {
      const zoneList = zones || [];
      const floorZoneIds = new Set(
        zoneList
          .filter((z: any) => (z.floor_level ?? z.floorLevel ?? 0) === selectedFloorLevel)
          .map((z: any) => zoneIdOf(z))
      );
      list = list.filter((s: any) => floorZoneIds.has(s.zone_id) || s.floor === selectedFloorLevel);
    }

    if (zoneFilter !== 'all') {
      list = list.filter((s: any) => s.zone_id === zoneFilter);
    }
    if (statusFilter !== 'ALL') {
      list = list.filter((s: any) => s.status === statusFilter);
    }
    if (typeFilter !== 'ALL') {
      list = list.filter((s: any) => (s.slot_type ?? s.type) === typeFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      list = list.filter(
        (s: any) =>
          slotCodeOf(s).toLowerCase().includes(q) ||
          String(slotIdOf(s)).includes(q) ||
          s.zone?.name?.toLowerCase().includes(q)
      );
    }

    return list;
  }, [facilitySlots, selectedFloorLevel, zoneFilter, statusFilter, typeFilter, searchQuery, zones]);

  // Group filtered slots by zone
  const slotsByZone = useMemo(() => {
    const map = new Map<number, any[]>();
    filteredSlots.forEach((slot: any) => {
      const zid = slot.zone_id;
      if (!map.has(zid)) {
        map.set(zid, []);
      }
      map.get(zid)!.push(slot);
    });
    return map;
  }, [filteredSlots]);

  const handleSelectSlot = (slot: any) => {
    setSelectedSlot(slot);
    const id = slotIdOf(slot);
    setPulseId(id);
    window.setTimeout(() => setPulseId(undefined), 300);
  };

  const handleManualRefresh = () => {
    refetchSlots();
    refetchZones();
    refetchDetections();
    setLastUpdated(new Date());
  };

  const resetFilters = () => {
    setZoneFilter('all');
    setStatusFilter('ALL');
    setTypeFilter('ALL');
    setSearchQuery('');
  };

  const isFiltered =
    zoneFilter !== 'all' || statusFilter !== 'ALL' || typeFilter !== 'ALL' || searchQuery !== '';

  const getSlotTypeIcon = (type?: string) => {
    switch (type) {
      case 'EV_CHARGING':
      case 'EV':
        return <Zap size={11} className="text-teal-600" />;
      case 'ACCESSIBLE':
        return <Accessibility size={11} className="text-blue-600" />;
      case 'TWO_WHEELER':
      case 'BIKE':
        return <Bike size={11} className="text-amber-600" />;
      default:
        return null;
    }
  };

  const getSlotCardStyle = (status: string, isSelected: boolean) => {
    let base =
      'group relative flex flex-col items-center justify-between p-2.5 rounded-xl border transition-all duration-200 cursor-pointer shadow-sm hover:shadow-md ';

    if (isSelected) {
      base += 'ring-2 ring-teal-500 ring-offset-2 scale-[1.02] ';
    }

    switch (status) {
      case 'AVAILABLE':
        return (
          base +
          'bg-emerald-50/60 border-emerald-200/80 text-emerald-950 hover:bg-emerald-50 hover:border-emerald-300'
        );
      case 'OCCUPIED':
        return (
          base +
          'bg-rose-50/60 border-rose-200/80 text-rose-950 hover:bg-rose-50 hover:border-rose-300'
        );
      case 'RESERVED':
        return (
          base +
          'bg-amber-50/60 border-amber-200/80 text-amber-950 hover:bg-amber-50 hover:border-amber-300'
        );
      default:
        return (
          base +
          'bg-slate-100/70 border-slate-200 text-slate-700 hover:bg-slate-100 hover:border-slate-300'
        );
    }
  };

  const getStatusDot = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />;
      case 'OCCUPIED':
        return <span className="h-2 w-2 rounded-full bg-rose-500" />;
      case 'RESERVED':
        return <span className="h-2 w-2 rounded-full bg-amber-500" />;
      default:
        return <span className="h-2 w-2 rounded-full bg-slate-400" />;
    }
  };

  if (!activeFacilityId) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[400px]">
        <EmptyState
          title="No Facility Selected"
          hint="Select a facility from the top header selector to initialize the live control room telemetry."
        />
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* ── Top Bar / Telemetry Header ───────────────────────── */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-slate-200/80 shadow-sm">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="font-display text-2xl font-bold tracking-tight text-slate-900">
              OPERATIONAL CONTROL ROOM
            </h1>
            <span className="rounded-full bg-teal-50 border border-teal-200/80 px-2.5 py-0.5 text-[11px] font-mono font-semibold text-teal-700">
              LIVE TELEMETRY
            </span>
          </div>
          <p className="text-xs text-slate-500">
            Real-time computer vision slot occupancy, gate scanning, and reservation states.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <span className="text-[11px] font-mono text-slate-400 flex items-center gap-1">
            <Clock size={12} />
            Updated {lastUpdated.toLocaleTimeString()}
          </span>
          <button
            type="button"
            onClick={handleManualRefresh}
            disabled={slotsRefetching}
            className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-sm hover:bg-slate-50 hover:text-slate-900 transition-all active:scale-95 disabled:opacity-60"
            title="Refresh telemetry"
          >
            <RefreshCw size={13} className={slotsRefetching ? 'animate-spin text-teal-600' : ''} />
            <span>{slotsRefetching ? 'Syncing...' : 'Sync Data'}</span>
          </button>
        </div>
      </div>

      {/* ── React Bits MagicBento: Cursor Edge-Light & Click Wave Overview ─ */}
      <div className="w-full">
        <MagicBento
          items={bentoItems}
          columns={4}
          rowHeight={150}
          gap={12}
          radius={18}
          theme={theme === 'dark' ? 'dark' : 'light'}
          glowColor={theme === 'dark' ? '#e11d48' : '#0d9488'}
          enableBorderGlow={true}
          enableSpotlight={true}
          spotlightRadius={280}
          clickEffect={true}
        />
      </div>

      {/* ── Occupancy Segment Bar & Quick Filters ────────────── */}
      <div className="rounded-2xl bg-white/80 p-3.5 border border-slate-200/80 shadow-sm flex flex-col gap-2.5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between text-xs font-medium text-slate-600 gap-2">
          <span className="flex items-center gap-1.5">
            <span className="font-bold text-slate-800">Facility Occupancy Ratio:</span>
            <span className="font-mono text-teal-600 font-bold">{counts.occupancyRate}% Occupied</span>
          </span>
          <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'AVAILABLE' ? 'ALL' : 'AVAILABLE')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                statusFilter === 'AVAILABLE'
                  ? 'bg-emerald-500 text-white font-bold shadow-sm'
                  : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${statusFilter === 'AVAILABLE' ? 'bg-white' : 'bg-emerald-500'}`} />
              Available ({counts.available})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'OCCUPIED' ? 'ALL' : 'OCCUPIED')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                statusFilter === 'OCCUPIED'
                  ? 'bg-rose-500 text-white font-bold shadow-sm'
                  : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${statusFilter === 'OCCUPIED' ? 'bg-white' : 'bg-rose-500'}`} />
              Occupied ({counts.occupied})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'RESERVED' ? 'ALL' : 'RESERVED')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                statusFilter === 'RESERVED'
                  ? 'bg-amber-500 text-white font-bold shadow-sm'
                  : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${statusFilter === 'RESERVED' ? 'bg-white' : 'bg-amber-500'}`} />
              Reserved ({counts.reserved})
            </button>
            <button
              type="button"
              onClick={() => setStatusFilter(statusFilter === 'UNAVAILABLE' ? 'ALL' : 'UNAVAILABLE')}
              className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full transition-all cursor-pointer ${
                statusFilter === 'UNAVAILABLE'
                  ? 'bg-slate-500 text-white font-bold shadow-sm'
                  : 'hover:bg-slate-100 text-slate-600'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${statusFilter === 'UNAVAILABLE' ? 'bg-white' : 'bg-slate-400'}`} />
              Inactive ({counts.unavailable})
            </button>
          </div>
        </div>

        {/* Multi-segmented bar */}
        <div className="h-2.5 w-full bg-slate-100 rounded-full overflow-hidden flex shadow-inner">
          <div
            style={{ width: `${counts.availableRate}%` }}
            className="bg-emerald-500 transition-all duration-500 hover:opacity-90"
            title={`Available: ${counts.availableRate}%`}
          />
          <div
            style={{ width: `${counts.occupancyRate}%` }}
            className="bg-rose-500 transition-all duration-500 hover:opacity-90"
            title={`Occupied: ${counts.occupancyRate}%`}
          />
          <div
            style={{ width: `${counts.reservedRate}%` }}
            className="bg-amber-500 transition-all duration-500 hover:opacity-90"
            title={`Reserved: ${counts.reservedRate}%`}
          />
          <div
            style={{ width: `${counts.unavailableRate}%` }}
            className="bg-slate-400 transition-all duration-500 hover:opacity-90"
            title={`Unavailable: ${counts.unavailableRate}%`}
          />
        </div>
      </div>

      {/* ── Search & Filter Toolbar ──────────────────────────── */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-white/80 p-3 rounded-2xl border border-slate-200/80 shadow-sm">
        {/* Search */}
        <div className="relative flex-1 max-w-md">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search slot (e.g. S01, A-12, Basement)..."
            className="w-full rounded-xl border border-slate-200 bg-slate-50/70 pl-9 pr-8 py-1.5 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-1 focus:ring-teal-500 transition-all"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Filters */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
          >
            <option value="ALL">All Statuses</option>
            <option value="AVAILABLE">Available</option>
            <option value="OCCUPIED">Occupied</option>
            <option value="RESERVED">Reserved</option>
            <option value="UNAVAILABLE">Maintenance / Other</option>
          </select>

          {/* Type Filter */}
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 shadow-sm focus:outline-none focus:ring-1 focus:ring-teal-500 cursor-pointer"
          >
            <option value="ALL">All Slot Types</option>
            <option value="STANDARD">Standard</option>
            <option value="EV_CHARGING">EV Charging</option>
            <option value="ACCESSIBLE">Accessible</option>
            <option value="TWO_WHEELER">Two Wheeler / Bike</option>
          </select>

          {isFiltered && (
            <button
              type="button"
              onClick={resetFilters}
              className="flex items-center gap-1 rounded-xl bg-slate-100 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-200 transition-colors cursor-pointer"
            >
              <X size={12} />
              <span>Reset</span>
            </button>
          )}

          {/* Density Switch */}
          <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
            <button
              type="button"
              onClick={() => setViewDensity('normal')}
              className={`flex items-center justify-center p-1.5 rounded-lg transition-all ${
                viewDensity === 'normal'
                  ? 'bg-white text-teal-600 shadow-sm'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
              title="Standard Grid"
            >
              <LayoutGrid size={13} />
            </button>
            <button
              type="button"
              onClick={() => setViewDensity('compact')}
              className={`flex items-center justify-center p-1.5 rounded-lg transition-all ${
                viewDensity === 'compact'
                  ? 'bg-white text-teal-600 shadow-sm'
                  : 'text-slate-400 hover:text-slate-600'
              }`}
              title="High-Density Compact Grid"
            >
              <List size={13} />
            </button>
          </div>
        </div>
      </div>

      {/* ── Floor Selector Rail (Ground Floor, Basements, Upper Levels) ── */}
      <div className="rounded-2xl bg-white/90 dark:bg-[#140b0e] p-4 border border-slate-200/80 dark:border-rose-500/20 shadow-sm flex flex-col gap-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-rose-500/20 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#628141]/20 text-[#628141] dark:text-[#8BAE66] font-bold text-xs">
              <Layers size={15} />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-slate-800 dark:text-white uppercase tracking-wider">
                Multi-Level Floor Selector
              </h2>
              <p className="text-[11px] text-slate-400 font-mono">
                Select a floor level to view its physical top-down schematic layout and driving lanes
              </p>
            </div>
          </div>

          {/* View Mode Switch (2D Floor Plan vs Standard Grid) */}
          <div className="flex items-center gap-1.5 self-start sm:self-auto bg-slate-100 dark:bg-[#1c1114] p-1 rounded-xl border border-slate-200/80 dark:border-rose-500/20">
            <button
              type="button"
              onClick={() => setSelectedViewMode('floorplan')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedViewMode === 'floorplan'
                  ? 'bg-[#1B211A] text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <Sparkles size={13} className="text-[#8BAE66]" />
              <span>2D Digital Twin Map</span>
            </button>
            <button
              type="button"
              onClick={() => setSelectedViewMode('grid')}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                selectedViewMode === 'grid'
                  ? 'bg-white dark:bg-rose-950/60 text-slate-900 dark:text-white shadow-sm'
                  : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              <LayoutGrid size={13} />
              <span>Grid View</span>
            </button>
          </div>
        </div>

        {/* Floor Selection Cards Navigation */}
        <div className="flex items-center gap-2.5 overflow-x-auto pb-1 no-scrollbar">
          {floors.map((fl) => {
            const isSelected =
              selectedFloorLevel === fl.level ||
              (selectedFloorLevel === 'all' && currentFloor?.level === fl.level);

            return (
              <button
                key={fl.level}
                type="button"
                onClick={() => setSelectedFloorLevel(fl.level)}
                className={`flex-1 min-w-[130px] sm:min-w-[150px] p-3 rounded-xl border text-left transition-all duration-200 cursor-pointer ${
                  isSelected
                    ? 'bg-[#1B211A] text-white border-[#628141] shadow-lg ring-2 ring-[#628141]/50 scale-[1.02]'
                    : 'bg-slate-50/70 dark:bg-[#1a0f12] border-slate-200 dark:border-rose-500/20 text-slate-700 dark:text-slate-200 hover:bg-white dark:hover:bg-[#201317]'
                }`}
              >
                <div className="flex items-center justify-between mb-1.5">
                  <span
                    className={`font-display font-extrabold text-sm px-2 py-0.5 rounded-md ${
                      isSelected
                        ? 'bg-[#628141] text-white'
                        : 'bg-slate-200 dark:bg-rose-950/50 text-slate-800 dark:text-rose-300'
                    }`}
                  >
                    {fl.label}
                  </span>
                  <span
                    className={`text-[10px] font-mono font-bold ${
                      fl.availableSlots > 0 ? 'text-[#8BAE66]' : 'text-rose-400'
                    }`}
                  >
                    {fl.availableSlots} Free
                  </span>
                </div>
                <h4 className="font-semibold text-xs truncate">{fl.name}</h4>
                <div className="flex items-center justify-between text-[10px] font-mono opacity-80 mt-1">
                  <span>{fl.occupiedSlots} Parked</span>
                  <span>{fl.totalSlots} Total</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* ── Main Layout: Visual Floor Plan / Grid + Live Feed ─ */}
      {slotsLoading || zonesLoading ? (
        <div className="flex flex-col items-center justify-center p-16 bg-white/50 rounded-2xl border border-slate-200/80">
          <Loader2 className="h-8 w-8 animate-spin text-teal-600" />
          <p className="mt-2 text-xs font-medium text-slate-500 font-mono">
            Loading facility telemetry and floor plan models...
          </p>
        </div>
      ) : filteredSlots.length === 0 ? (
        <div className="p-8 bg-white/70 rounded-2xl border border-slate-200/80 text-center">
          <EmptyState
            title="No matching parking slots found"
            hint={isFiltered ? 'Try clearing or modifying your filter criteria.' : 'No slots configured for this facility or floor level.'}
          />
          {isFiltered && (
            <button
              onClick={resetFilters}
              className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-600 hover:underline cursor-pointer"
            >
              Clear all filters
            </button>
          )}
        </div>
      ) : (
        <div className="grid gap-5 lg:grid-cols-[1fr_320px] xl:grid-cols-[1fr_360px]">
          {/* Left: 2D Digital Twin Floor Plan or Grid Mode */}
          <div className="space-y-4">
            {selectedViewMode === 'floorplan' && currentFloor ? (
              <FloorPlanVisualizer
                floor={currentFloor}
                slots={filteredSlots}
                gates={facilityGates || []}
                selectedSlot={selectedSlot}
                pulseSlotId={pulseId}
                onSelectSlot={handleSelectSlot}
                theme={theme === 'dark' ? 'dark' : 'light'}
              />
            ) : (
              Array.from(slotsByZone.entries()).map(([zid, slots]) => {
                const zone = zones?.find((z: any) => zoneIdOf(z) === zid);
                const zoneName = zone?.name || `Zone #${zid}`;
                const availableInZone = slots.filter((s: any) => s.status === 'AVAILABLE').length;

                return (
                  <div
                    key={zid}
                    className="rounded-2xl bg-white/80 dark:bg-[#140b0e] backdrop-blur-md border border-slate-200/80 dark:border-rose-500/20 p-4 shadow-sm"
                  >
                    {/* Zone Header */}
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-rose-500/20 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="flex h-6 w-6 items-center justify-center rounded-lg bg-teal-50 dark:bg-rose-950/40 border border-teal-100 dark:border-rose-500/30 text-teal-700 dark:text-rose-400 font-bold text-xs">
                          Z
                        </span>
                        <h3 className="font-display text-base font-bold text-slate-800 dark:text-white tracking-wide">
                          {zoneName}
                        </h3>
                      </div>
                      <span className="text-[11px] font-mono text-slate-500 dark:text-slate-400">
                        <strong className="text-emerald-600 dark:text-emerald-400">{availableInZone}</strong> of {slots.length} available
                      </span>
                    </div>

                    {/* Slot Cards Grid */}
                    <div className={`grid gap-2.5 ${
                      viewDensity === 'compact'
                        ? 'grid-cols-3 sm:grid-cols-6 md:grid-cols-8 xl:grid-cols-12'
                        : 'grid-cols-2 sm:grid-cols-4 md:grid-cols-6 xl:grid-cols-8'
                    }`}>
                      {slots.map((slot: any) => {
                        const id = slotIdOf(slot);
                        const code = slotCodeOf(slot);
                        const isSelected = selectedSlot && slotIdOf(selectedSlot) === id;
                        const isPulsing = pulseId === id;
                        const slotType = slot.slot_type ?? slot.type;
                        const session = slot.parking_sessions?.[0];

                        return (
                          <button
                            key={id ?? code}
                            type="button"
                            onClick={() => handleSelectSlot(slot)}
                            className={getSlotCardStyle(slot.status, isSelected) + (isPulsing ? ' slot-pulse' : '')}
                          >
                            {/* Card Top: Code & Slot Type */}
                            <div className="flex w-full items-center justify-between gap-1 mb-1">
                              <span className="font-mono text-xs font-bold tracking-tight text-slate-900 dark:text-white">
                                {code}
                              </span>
                              <div className="flex items-center gap-1">
                                {getSlotTypeIcon(slotType)}
                                {getStatusDot(slot.status)}
                              </div>
                            </div>

                            {/* Card Middle: Plate or Status */}
                            <div className="w-full py-1 text-center font-mono">
                              {slot.status === 'OCCUPIED' ? (
                                <span className="block truncate text-[10px] font-semibold text-rose-700 bg-rose-100/60 rounded px-1">
                                  {session?.vehicle?.license_plate
                                    ? `${session.vehicle.license_plate.slice(0, 4)}..`
                                    : 'OCCUPIED'}
                                </span>
                              ) : slot.status === 'RESERVED' ? (
                                <span className="block truncate text-[10px] font-semibold text-amber-700 bg-amber-100/60 rounded px-1">
                                  RESERVED
                                </span>
                              ) : slot.status === 'AVAILABLE' ? (
                                <span className="block truncate text-[10px] font-semibold text-emerald-700">
                                  AVAILABLE
                                </span>
                              ) : (
                                <span className="block truncate text-[10px] text-slate-500">
                                  MAINT
                                </span>
                              )}
                            </div>

                            {/* Card Bottom: Sensor marker */}
                            <div className="w-full flex items-center justify-between text-[9px] text-slate-400 pt-1 border-t border-black/5 dark:border-rose-500/20">
                              <span className="font-mono uppercase">{slotType ? slotType.slice(0, 3) : 'STD'}</span>
                              <span className="font-mono">#{id}</span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Right: Live Feed Panel */}
          <aside className="space-y-4">
            {/* Live Feed Timeline */}
            <LiveEventFeed
              events={feedEvents}
              isLive={socketManager.getDashboardSocket()?.connected ?? false}
            />
          </aside>
        </div>
      )}

      {/* Pop-up Modal when any slot is touched / selected */}
      {selectedSlot && (
        <SlotDetailDrawer
          slot={selectedSlot}
          onClose={() => setSelectedSlot(null)}
          onNavigateToAlerts={() => navigate('/alerts')}
        />
      )}
    </div>
  );
};
