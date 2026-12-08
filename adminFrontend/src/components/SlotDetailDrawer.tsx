import React from 'react';
import {
  X,
  Car,
  ShieldAlert,
  Video,
  ExternalLink
} from 'lucide-react';
import { slotCodeOf } from '../lib/ids';

interface SlotDetailDrawerProps {
  slot: any | null;
  onClose: () => void;
  onNavigateToAlerts?: () => void;
}

export const SlotDetailDrawer: React.FC<SlotDetailDrawerProps> = ({
  slot,
  onClose,
  onNavigateToAlerts
}) => {
  if (!slot) return null;

  const session = slot.parking_sessions?.[0];
  const cameras = slot.primary_camera ? [slot.primary_camera] : [];

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'AVAILABLE':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 text-xs font-semibold text-emerald-700">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            AVAILABLE
          </span>
        );
      case 'OCCUPIED':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-50 border border-rose-200 px-2.5 py-0.5 text-xs font-semibold text-rose-700">
            <span className="h-1.5 w-1.5 rounded-full bg-rose-500" />
            OCCUPIED
          </span>
        );
      case 'RESERVED':
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 border border-amber-200 px-2.5 py-0.5 text-xs font-semibold text-amber-700">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
            RESERVED
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 border border-slate-300 px-2.5 py-0.5 text-xs font-semibold text-slate-600">
            <span className="h-1.5 w-1.5 rounded-full bg-slate-400" />
            MAINTENANCE / BLOCKED
          </span>
        );
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-black/60 backdrop-blur-sm animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl bg-white dark:bg-[#140d0f] border border-slate-200 dark:border-rose-500/25 shadow-2xl p-5 sm:p-6 transition-all animate-scale-in"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-3.5 border-b border-slate-100 dark:border-rose-500/20">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-teal-50 dark:bg-rose-950/40 border border-teal-200 dark:border-rose-500/30 text-teal-700 dark:text-rose-400 font-mono font-bold text-lg shadow-sm">
              {slotCodeOf(slot)}
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-800 dark:text-white">
                Slot Inspector
              </h3>
              <p className="text-xs text-slate-400 dark:text-slate-300 font-mono">
                Bay ID #{slot.slot_id ?? slot.id} • {slot.zone?.name ?? `Zone ${slot.zone_id}`}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            type="button"
            className="rounded-xl p-2 text-slate-400 hover:bg-slate-100 dark:hover:bg-rose-950/40 hover:text-slate-600 dark:hover:text-white transition-colors cursor-pointer"
            title="Close modal"
          >
            <X size={18} />
          </button>
        </div>

        <div className="mt-4 space-y-3.5 text-xs">
          {/* Status & Type */}
          <div className="flex items-center justify-between bg-slate-50 dark:bg-[#1c1114] p-3 rounded-xl border border-slate-100 dark:border-rose-500/20">
            <span className="text-slate-500 dark:text-slate-300 font-medium">Current Status</span>
            {getStatusBadge(slot.status)}
          </div>

          <div className="grid grid-cols-2 gap-2.5 text-slate-600 dark:text-slate-200">
            <div className="bg-slate-50/70 dark:bg-[#1c1114] p-2.5 rounded-xl border border-slate-100 dark:border-rose-500/20">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 block uppercase font-mono">Slot Type</span>
              <span className="font-semibold text-slate-800 dark:text-white font-mono text-sm">
                {slot.slot_type ?? slot.type ?? 'STANDARD'}
              </span>
            </div>
            <div className="bg-slate-50/70 dark:bg-[#1c1114] p-2.5 rounded-xl border border-slate-100 dark:border-rose-500/20">
              <span className="text-[10px] text-slate-400 dark:text-slate-400 block uppercase font-mono">Last Activity</span>
              <span className="font-semibold text-slate-800 dark:text-white font-mono text-sm">
                {slot.last_status_updated_at
                  ? new Date(slot.last_status_updated_at).toLocaleTimeString()
                  : 'Recent'}
              </span>
            </div>
          </div>

          {/* Active Session & Vehicle */}
          <div className="rounded-xl border border-slate-100 dark:border-rose-500/20 bg-white dark:bg-[#180d10] p-3.5 shadow-sm space-y-2.5">
            <div className="flex items-center justify-between text-slate-400 border-b border-slate-100 dark:border-rose-500/20 pb-2">
              <span className="flex items-center gap-1.5 font-semibold text-xs text-slate-700 dark:text-slate-200">
                <Car size={14} className="text-teal-600 dark:text-rose-400" /> Active Session Telemetry
              </span>
              <span className="font-mono text-[11px] text-slate-400">
                {session ? `#SESS-${session.session_id ?? session.id}` : 'Bay Idle'}
              </span>
            </div>

            {session ? (
              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-300">Vehicle License Plate:</span>
                  <span className="font-mono font-bold text-slate-800 dark:text-white bg-slate-100 dark:bg-rose-950/40 px-2.5 py-1 rounded-md border border-slate-200 dark:border-rose-500/30 text-xs">
                    {session.vehicle?.license_plate ??
                      (session.vehicle_id ? `Vehicle #${session.vehicle_id}` : 'UNREGISTERED')}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-slate-500 dark:text-slate-300">Check-in Timestamp:</span>
                  <span className="font-mono text-slate-700 dark:text-slate-200">
                    {session.entry_time
                      ? new Date(session.entry_time).toLocaleTimeString()
                      : 'Awaiting entry'}
                  </span>
                </div>
              </div>
            ) : (
              <div className="py-2.5 text-center text-slate-400 dark:text-slate-400 italic">
                No vehicle actively occupying or reserving this slot.
              </div>
            )}
          </div>

          {/* Vision & Hardware Source */}
          <div className="rounded-xl border border-slate-100 dark:border-rose-500/20 bg-white dark:bg-[#180d10] p-3 shadow-sm space-y-1.5">
            <span className="flex items-center gap-1.5 font-semibold text-xs text-slate-700 dark:text-slate-200">
              <Video size={14} className="text-blue-500 dark:text-blue-400" /> Monitored Sensors
            </span>
            <p className="text-slate-500 dark:text-slate-300 text-xs">
              {cameras.length > 0
                ? `Connected: ${cameras.map((c: any) => c.name || `CAM-${c.camera_id}`).join(', ')}`
                : 'Primary overhead CV camera configured for zone detection.'}
            </p>
          </div>

          {/* Operator Quick Actions */}
          <div className="pt-2 flex gap-2">
            {onNavigateToAlerts && (
              <button
                type="button"
                onClick={onNavigateToAlerts}
                className="flex-1 flex items-center justify-center gap-2 rounded-xl border border-slate-200 dark:border-rose-500/30 bg-slate-50 dark:bg-[#1c1114] px-4 py-2.5 font-medium text-slate-700 dark:text-white hover:bg-slate-100 dark:hover:bg-rose-950/40 transition-colors shadow-sm cursor-pointer"
              >
                <ShieldAlert size={15} className="text-amber-500" />
                <span>Review Facility Alerts</span>
                <ExternalLink size={13} className="text-slate-400" />
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-xl bg-slate-200 dark:bg-rose-600/30 text-slate-700 dark:text-white font-medium hover:bg-slate-300 dark:hover:bg-rose-600/50 transition-colors cursor-pointer"
            >
              Done
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
