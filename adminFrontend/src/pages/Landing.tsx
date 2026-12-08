import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getOnboardingStatus } from '../api/onboarding';
import { useAuthStore } from '../store/authStore';
import { Loader2, ArrowRight, Settings2, ShieldCheck } from 'lucide-react';

export const Landing: React.FC = () => {
  const navigate = useNavigate();
  const token = useAuthStore((s) => s.token);
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<Awaited<ReturnType<typeof getOnboardingStatus>> | null>(null);

  useEffect(() => {
    getOnboardingStatus()
      .then((s) => {
        setStatus(s);
        // Logged-in: go to the right place immediately
        if (token && s.onboardingStatus === 'IN_PROGRESS') { navigate('/onboarding', { replace: true }); return; }
        if (token && s.onboardingStatus === 'COMPLETED')   { navigate('/monitoring',  { replace: true }); return; }
        // Not logged in but a facility already exists → go to login
        if (s.hasFacility && !token) { navigate('/login', { replace: true }); return; }
        // Otherwise: no facility yet → stay on landing so they can start onboarding
      })
      .catch(() => {
        setStatus({ hasFacility: false, hasAdmin: false, onboardingStatus: null, onboardingStep: 0, facilityId: null });
      })
      .finally(() => setLoading(false));
  }, [navigate, token]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-bg-base">
        <Loader2 className="animate-spin text-accent-brand" size={28} />
      </div>
    );
  }

  const canStart = !status?.hasFacility;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-bg-base p-6">

      {/* ── Logo block ─────────────────────────────────────────────── */}
      <div className="mb-10 flex flex-col items-center gap-3">
        <div
          className="flex h-16 w-16 items-center justify-center rounded-[var(--radius-clay-md)] bg-accent-brand shadow-clay-raised"
        >
          {/* Parking "P" icon */}
          <svg width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
            <rect x="3" y="3" width="18" height="18" rx="3" />
            <path d="M9 17V7h4a3 3 0 0 1 0 6H9" />
          </svg>
        </div>
        <div className="text-center">
          <h1 className="font-display text-4xl font-bold tracking-wide text-text-primary">PARKIT SYSTEM</h1>
          <p className="mt-1 text-sm text-text-muted">
            Facility control room &amp; smart parking intelligence — onboard once, then run live.
          </p>
        </div>
      </div>

      {/* ── Action cards ───────────────────────────────────────────── */}
      <div className="grid w-full max-w-2xl gap-5 md:grid-cols-2">

        {/* Start Onboarding */}
        <button
          type="button"
          disabled={!canStart}
          onClick={() => navigate('/onboarding')}
          className="group flex flex-col items-start rounded-[var(--radius-clay-lg)] bg-bg-surface p-7 text-left shadow-clay-raised transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[8px_10px_20px_rgba(163,177,198,0.5),-2px_-3px_8px_rgba(255,255,255,0.95)] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:translate-y-0"
        >
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-[var(--radius-clay-sm)] bg-accent-brand/10 shadow-clay-sm">
            <Settings2 size={20} className="text-accent-brand" />
          </div>
          <p className="font-display text-2xl font-semibold tracking-wide text-text-primary">Start Onboarding</p>
          <p className="mt-2 text-sm text-text-muted">
            {canStart
              ? 'Register this facility, cameras, slots, gates, and pricing.'
              : 'A facility already exists on this install.'}
          </p>
          <div className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-accent-brand group-disabled:opacity-0">
            Begin wizard
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>

        {/* Log In */}
        <button
          type="button"
          onClick={() => navigate('/login')}
          className="group flex flex-col items-start rounded-[var(--radius-clay-lg)] bg-bg-surface p-7 text-left shadow-clay-raised transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[8px_10px_20px_rgba(163,177,198,0.5),-2px_-3px_8px_rgba(255,255,255,0.95)]"
        >
          <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-[var(--radius-clay-sm)] bg-accent-brand/10 shadow-clay-sm">
            <ShieldCheck size={20} className="text-accent-brand" />
          </div>
          <p className="font-display text-2xl font-semibold tracking-wide text-text-primary">Log In</p>
          <p className="mt-2 text-sm text-text-muted">
            Open the live monitoring control room.
          </p>
          <div className="mt-5 flex items-center gap-1.5 text-sm font-semibold text-accent-brand">
            Sign in
            <ArrowRight size={15} className="transition-transform group-hover:translate-x-0.5" />
          </div>
        </button>

      </div>
    </div>
  );
};
