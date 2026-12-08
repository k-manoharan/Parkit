import React, { useEffect, useState } from 'react';
import { Outlet, useLocation, useNavigate, Link } from 'react-router-dom';
import {
  LogOut,
  Building2,
  Wifi,
  WifiOff
} from 'lucide-react';
import { useAuthStore } from '../store/authStore';
import { getFacilities } from '../api/facilities';
import { useQuery } from '@tanstack/react-query';
import { facilityIdOf } from '../lib/ids';
import { DevPanel } from './DevPanel';
import { socketManager } from '../sockets/socketManager';
import { PillNav } from './PillNav';
import { ProfileModal } from './ProfileModal';
import { ThemeToggle } from './ThemeToggle';
import { useTheme } from '../context/ThemeContext';

export const Layout: React.FC = () => {
  const { user, logout, token, activeFacilityId, setActiveFacility } = useAuthStore();
  const { theme } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [socketLive, setSocketLive] = useState(false);
  const [profileModalOpen, setProfileModalOpen] = useState(false);

  const { data: facilities } = useQuery({
    queryKey: ['facilities'],
    queryFn: getFacilities,
    enabled: !!user,
  });

  useEffect(() => {
    // If not connected yet or reconnecting, ensure connection attempt
    if (token && (!socketManager.getDashboardSocket() || !socketManager.getDashboardSocket()?.connected)) {
      socketManager.connect(token, activeFacilityId);
    }

    const socket = socketManager.getDashboardSocket();
    if (!socket) return;

    const on = () => setSocketLive(true);
    const off = () => setSocketLive(false);

    socket.on('connect', on);
    socket.on('disconnect', off);
    socket.on('connect_error', off);

    // Initial status check
    setSocketLive(socket.connected);

    // Check periodically in case connection drops or re-establishes silently
    const interval = setInterval(() => {
      const s = socketManager.getDashboardSocket();
      if (s) {
        setSocketLive(s.connected);
      }
    }, 3000);

    return () => {
      socket.off('connect', on);
      socket.off('disconnect', off);
      socket.off('connect_error', off);
      clearInterval(interval);
    };
  }, [token, activeFacilityId]);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const navItems = [
    { label: 'Live Monitoring', href: '/monitoring' },
    { label: 'Configuration', href: '/configuration' },
    { label: 'Indoor Map', href: '/map-config' },
    { label: 'Entry & Exit', href: '/entry-exit' },
    { label: 'Vehicles', href: '/vehicles' },
    { label: 'Alerts', href: '/alerts' },
    { label: 'Reports', href: '/reports' },
  ];

  return (
    <div className="min-h-screen bg-[#F0F3F8] text-slate-800 font-sans flex flex-col">
      {/* Top Floating / Header Bar with PillNav */}
      <header className="sticky top-0 z-30 w-full bg-white/70 backdrop-blur-xl border-b border-slate-200/80 px-4 py-2.5 shadow-sm">
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-3">
          {/* Logo & Facility Title */}
          <div className="flex items-center gap-3 w-full md:w-auto justify-between md:justify-start">
            <Link to="/monitoring" className="flex items-center gap-2.5 group">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-white border border-slate-200/80 p-1 shadow-sm group-hover:scale-105 transition-transform">
                <img
                  src="/parkit_logo.png"
                  alt="ParkIt"
                  className="h-full w-full object-contain"
                />
              </div>
              <div>
                <div className="flex items-center gap-1.5 leading-none">
                  <span className="font-display text-lg font-bold tracking-wider text-slate-900">PARKIT</span>
                  <span className="rounded bg-teal-50 border border-teal-200 px-1 py-0.2 text-[9px] font-mono uppercase text-teal-700 font-semibold">
                    Admin
                  </span>
                </div>
                <p className="text-[10px] text-slate-400 font-mono">Autonomous Facility Ops</p>
              </div>
            </Link>

            {/* Live Connection & Mobile Facility Selector */}
            <div className="flex items-center gap-2 md:hidden">
              <span
                className={`flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-mono font-medium ${socketLive ? 'bg-emerald-50 text-emerald-700 border border-emerald-200' : 'bg-slate-100 text-slate-500'
                  }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${socketLive ? 'bg-emerald-500 animate-pulse' : 'bg-slate-400'}`} />
                {socketLive ? 'LIVE' : 'OFF'}
              </span>
            </div>
          </div>

          {/* Centered PillNav from React Bits with Theme Toggle */}
          <div className="w-full md:w-auto flex items-center justify-center gap-2 py-0.5">
            <PillNav
              items={navItems}
              activeHref={location.pathname}
              linkComponent={Link}
              theme={theme}
              itemStyle="pill"
              hoverEffect="fill"
              indicator="dot"
              highlightColor={theme === 'dark' ? '#e11d48' : '#0d9488'}
              highlightTextColor="#ffffff"
              onItemClick={(item) => {
                if (item.href) navigate(item.href);
              }}
            />
            {/* Theme switch on pill nav bar */}
            <ThemeToggle className="ml-1" />
          </div>

          {/* Right Controls: Facility Selector & Profile / Logout */}
          <div className="hidden md:flex items-center gap-3">
            {/* Live Status Pill */}
            <div
              className={`flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all ${socketLive
                ? 'border-emerald-200 bg-emerald-50 text-emerald-700'
                : 'border-slate-200 bg-slate-50 text-slate-500'
                }`}
            >
              {socketLive ? (
                <>
                  <Wifi size={13} className="text-emerald-500" />
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
                  </span>
                  <span className="font-mono text-[11px]">LIVE</span>
                </>
              ) : (
                <>
                  <WifiOff size={13} className="text-slate-400" />
                  <span className="h-2 w-2 rounded-full bg-slate-400" />
                  <span className="font-mono text-[11px]">OFFLINE</span>
                </>
              )}
            </div>

            {/* Facility Selector */}
            <div className="flex items-center gap-1.5 bg-slate-50 border border-slate-200/80 rounded-xl px-2.5 py-1 shadow-inner">
              <Building2 size={14} className="text-teal-600 shrink-0" />
              <select
                value={activeFacilityId || ''}
                onChange={(e) => setActiveFacility(Number(e.target.value) || null)}
                className="bg-transparent text-xs font-medium text-slate-800 focus:outline-none cursor-pointer max-w-[140px] truncate"
              >
                <option value="">Select Facility…</option>
                {facilities?.map((f: any) => {
                  const id = facilityIdOf(f);
                  return (
                    <option key={id} value={id}>
                      {f.name}
                    </option>
                  );
                })}
              </select>
            </div>

            {/* Profile Avatar & Logout */}
            <div className="flex items-center gap-2 pl-1 border-l border-slate-200">
              <button
                type="button"
                onClick={() => setProfileModalOpen(true)}
                className="flex h-8.5 w-8.5 items-center justify-center rounded-xl bg-teal-50 text-teal-800 font-display font-bold text-xs shadow-sm border border-teal-200 hover:bg-teal-100/80 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                title="View Operator Profile"
              >
                {user?.name?.charAt(0).toUpperCase() || 'A'}
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="flex h-8.5 w-8.5 items-center justify-center rounded-xl text-slate-400 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                title="Logout Session"
              >
                <LogOut size={15} />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Profile Modal */}
      <ProfileModal
        isOpen={profileModalOpen}
        onClose={() => setProfileModalOpen(false)}
        user={user}
        facilityName={facilities?.find((f: any) => facilityIdOf(f) === activeFacilityId)?.name}
        onLogout={handleLogout}
      />

      {/* Main Workspace Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 lg:p-6 overflow-x-hidden">
        <Outlet />
      </main>

      <DevPanel />
    </div>
  );
};
