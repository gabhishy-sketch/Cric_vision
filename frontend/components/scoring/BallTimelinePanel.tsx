'use client';

import { useEffect, useState } from 'react';
import { matchesAPI } from '@/services/api';

interface BallTimelinePanelProps {
  matchId: number;
  refreshTrigger?: number;
  maxBalls?: number;
  className?: string;
}

interface TimelineEvent {
  id: number;
  inning: number;
  over: number;
  ball: number;
  label: string;
  runs: number;
  is_wicket: boolean;
}

export function BallTimelinePanel({
  matchId,
  refreshTrigger = 0,
  maxBalls = 24,
  className = '',
}: BallTimelinePanelProps) {
  const [timeline, setTimeline] = useState<TimelineEvent[]>([]);

  useEffect(() => {
    matchesAPI
      .getTimeline(matchId)
      .then((res) => setTimeline(res.data.timeline ?? []))
      .catch(() => setTimeline([]));
  }, [matchId, refreshTrigger]);

  if (!timeline.length) {
    return (
      <div className={`glass-card border border-dark-border p-4 rounded-2xl ${className}`}>
        <h3 className="text-sm font-bold text-gray-400 mb-3">Ball timeline</h3>
        <div className="flex flex-wrap gap-1.5 min-h-[2.5rem] items-center text-gray-500 text-sm">
          No balls yet
        </div>
      </div>
    );
  }

  const displayBalls = timeline.slice(-maxBalls);

  const getBallStyle = (e: TimelineEvent) => {
    if (e.is_wicket) return 'bg-red-500/25 text-red-400 border-red-500/40';
    if (e.label === '6') return 'bg-amber-500/25 text-amber-400 border-amber-500/40';
    if (e.label === '4') return 'bg-emerald-500/25 text-emerald-400 border-emerald-500/40';
    if (e.label === '0') return 'bg-dark-muted text-gray-500 border-dark-border';
    return 'bg-slate-800/80 text-gray-300 border-slate-600';
  };

  return (
    <div className={`glass-card border border-dark-border p-4 rounded-2xl ${className}`}>
      <h3 className="text-sm font-bold text-gray-400 mb-3">Ball timeline</h3>
      <div className="flex flex-wrap gap-1.5">
        {displayBalls.map((e) => (
          <div
            key={e.id}
            className={`w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold border ${getBallStyle(e)}`}
            title={`Over ${e.over}.${e.ball} • Innings ${e.inning}`}
          >
            {e.label}
          </div>
        ))}
      </div>
    </div>
  );
}
