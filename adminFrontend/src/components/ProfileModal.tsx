import React from 'react';
import {
  X,
  Mail,
  Shield,
  Building2,
  Key,
  LogOut,
  CheckCircle2
} from 'lucide-react';

interface ProfileModalProps {
  isOpen: boolean;
  onClose: () => void;
  user: any;
  facilityName?: string;
  onLogout: () => void;
}

export const ProfileModal: React.FC<ProfileModalProps> = ({
  isOpen,
  onClose,
  user,
  facilityName,
  onLogout
}) => {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-slate-900/40 backdrop-blur-sm transition-opacity"
        onClick={onClose}
      />

      {/* Modal Dialog */}
      <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl border border-slate-200/80 animate-clay-modal z-10">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-gradient-to-tr from-teal-600 to-emerald-400 text-white font-display text-xl font-bold shadow-md shadow-teal-700/20">
              {user?.name?.charAt(0).toUpperCase() || 'A'}
            </div>
            <div>
              <h3 className="font-display text-lg font-bold text-slate-900 leading-tight">
                {user?.name || 'Administrator'}
              </h3>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-teal-700 bg-teal-50 px-2 py-0.5 rounded-full border border-teal-200 font-semibold mt-0.5">
                <Shield size={11} />
                {user?.role || 'FACILITY_ADMIN'}
              </span>
            </div>
          </div>
          <button
            onClick={onClose}
            className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Profile Details List */}
        <div className="mt-4 space-y-3 text-xs">
          {/* Email */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="flex items-center gap-2 text-slate-500 font-medium">
              <Mail size={15} className="text-teal-600" /> Email Account
            </span>
            <span className="font-mono text-slate-800 font-semibold truncate max-w-[200px]">
              {user?.email || 'admin@centralplaza.com'}
            </span>
          </div>

          {/* User ID */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="flex items-center gap-2 text-slate-500 font-medium">
              <Key size={15} className="text-teal-600" /> Operator ID
            </span>
            <span className="font-mono text-slate-800 font-semibold">
              #ADM-{user?.id ?? user?.admin_id ?? 1}
            </span>
          </div>

          {/* Assigned Facility */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="flex items-center gap-2 text-slate-500 font-medium">
              <Building2 size={15} className="text-teal-600" /> Active Facility
            </span>
            <span className="font-mono text-slate-800 font-semibold truncate max-w-[200px]">
              {facilityName || 'Central Plaza Parking'}
            </span>
          </div>

          {/* System Access Level */}
          <div className="flex items-center justify-between p-3 rounded-xl bg-slate-50 border border-slate-100">
            <span className="flex items-center gap-2 text-slate-500 font-medium">
              <CheckCircle2 size={15} className="text-emerald-500" /> Session Security
            </span>
            <span className="font-mono text-emerald-600 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
              JWT Bearer Verified
            </span>
          </div>
        </div>

        {/* Modal Actions */}
        <div className="mt-6 flex items-center justify-between gap-3 pt-4 border-t border-slate-100">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 transition-colors text-center"
          >
            Close
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-rose-500/10 border border-rose-200 px-4 py-2.5 text-xs font-semibold text-rose-600 hover:bg-rose-500/20 transition-colors shadow-sm"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>
    </div>
  );
};
