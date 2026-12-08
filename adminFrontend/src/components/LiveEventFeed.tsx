import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Clock,
  Radio,
  Car,
  Video,
  Pause,
  Play,
  Filter
} from 'lucide-react';

export interface FeedEvent {
  id: string | number;
  type: 'OCCUPANCY' | 'GATE' | 'CAMERA' | 'ALERT';
  title: string;
  subtitle?: string;
  timestamp: string | Date;
  status?: string;
  source?: string;
  badgeColor?: string;
}

interface LiveEventFeedProps {
  events: FeedEvent[];
  isLive: boolean;
}

export const LiveEventFeed: React.FC<LiveEventFeedProps> = ({ events, isLive }) => {
  const [filter, setFilter] = useState<'ALL' | 'OCCUPANCY' | 'GATE' | 'CAMERA' | 'ALERT'>('ALL');
  const [isPaused, setIsPaused] = useState(false);
  const [frozenEvents, setFrozenEvents] = useState<FeedEvent[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);

  const togglePause = () => {
    if (!isPaused) {
      setFrozenEvents(events);
      setIsPaused(true);
      setUnreadCount(0);
    } else {
      setIsPaused(false);
      setUnreadCount(0);
    }
  };

  // Track unread if paused
  React.useEffect(() => {
    if (isPaused) {
      setUnreadCount((prev) => prev + 1);
    }
  }, [events, isPaused]);

  const displayList = isPaused ? frozenEvents : events;
  const filteredEvents = displayList.filter((e) => {
    if (filter === 'ALL') return true;
    return e.type === filter;
  });

  const getEventIcon = (type: FeedEvent['type']) => {
    switch (type) {
      case 'OCCUPANCY':
        return <Activity size={14} className="text-emerald-500" />;
      case 'GATE':
        return <Car size={14} className="text-teal-600" />;
      case 'CAMERA':
        return <Video size={14} className="text-blue-500" />;
      case 'ALERT':
        return <AlertTriangle size={14} className="text-rose-500" />;
    }
  };

  return (
    <div className="flex flex-col h-full rounded-[var(--radius-clay-lg)] bg-white/80 backdrop-blur-md border border-slate-200/80 shadow-clay-raised p-4">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-slate-100">
        <div className="flex items-center gap-2">
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-teal-50 text-teal-600">
            <Radio size={16} className={isLive && !isPaused ? 'animate-pulse' : ''} />
          </div>
          <div>
            <h3 className="font-display text-base font-semibold tracking-wide text-slate-800">
              LIVE EVENT TIMELINE
            </h3>
            <p className="text-[11px] text-slate-400">Real-time facility telemetry stream</p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          {isPaused && unreadCount > 0 && (
            <span className="rounded-full bg-teal-500 px-2 py-0.5 text-[10px] font-bold text-white shadow-sm animate-pulse">
              +{unreadCount} new
            </span>
          )}
          <button
            type="button"
            onClick={togglePause}
            className={`flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition-all ${
              isPaused
                ? 'bg-amber-100 text-amber-800 hover:bg-amber-200'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
            title={isPaused ? 'Resume live feed updates' : 'Pause feed view'}
          >
            {isPaused ? <Play size={12} /> : <Pause size={12} />}
            <span>{isPaused ? 'Resume' : 'Pause'}</span>
          </button>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-1 py-2.5 overflow-x-auto text-[11px] no-scrollbar">
        <Filter size={12} className="text-slate-400 mr-1 shrink-0" />
        {(['ALL', 'OCCUPANCY', 'GATE', 'CAMERA', 'ALERT'] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`rounded-full px-2.5 py-0.5 whitespace-nowrap transition-all font-medium ${
              filter === tab
                ? 'bg-teal-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {tab === 'ALL' ? 'All' : tab.charAt(0) + tab.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {/* Event Stream */}
      <div className="flex-1 overflow-y-auto space-y-2 pr-1 min-h-[220px] max-h-[360px] lg:max-h-[500px]">
        {filteredEvents.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-32 text-center text-slate-400 text-xs">
            <Radio size={24} className="mb-2 opacity-30" />
            <p>No recent {filter.toLowerCase()} events detected.</p>
          </div>
        ) : (
          filteredEvents.map((event) => (
            <div
              key={event.id}
              className="flex items-start gap-2.5 rounded-xl border border-slate-100 bg-white/70 p-2.5 shadow-sm hover:shadow-md transition-shadow"
            >
              <div className="mt-0.5 shrink-0 rounded-lg p-1.5 bg-slate-50 border border-slate-100">
                {getEventIcon(event.type)}
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-1">
                  <span className="font-mono text-xs font-semibold text-slate-800 truncate">
                    {event.title}
                  </span>
                  <span className="font-mono text-[10px] text-slate-400 shrink-0 flex items-center gap-0.5">
                    <Clock size={10} />
                    {new Date(event.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                  </span>
                </div>
                {event.subtitle && (
                  <p className="mt-0.5 text-[11px] text-slate-500 line-clamp-1">{event.subtitle}</p>
                )}
                {event.status && (
                  <div className="mt-1 flex items-center gap-1.5">
                    <span className="inline-flex items-center gap-1 text-[10px] font-medium font-mono text-slate-600 bg-slate-100 px-1.5 py-0.2 rounded">
                      <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                      {event.status}
                    </span>
                    {event.source && (
                      <span className="text-[10px] text-slate-400 truncate">via {event.source}</span>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
