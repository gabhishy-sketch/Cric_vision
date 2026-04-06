import { useEffect, useState } from 'react';
import { matchesAPI } from '@/services/api';

interface TimelineProps {
  matchId: number;
  refreshTrigger: number; // Increment to re-fetch
}

export function MatchTimeline({ matchId, refreshTrigger }: TimelineProps) {
  const [timeline, setTimeline] = useState<any[]>([]);

  useEffect(() => {
    matchesAPI.getTimeline(matchId)
      .then(res => setTimeline(res.data.timeline))
      .catch(console.error);
  }, [matchId, refreshTrigger]);

  if (!timeline.length) return null;

  // Group by over
  const overs = timeline.reduce((acc: any, event: any) => {
    const key = `Innings ${event.inning} - Over ${event.over}`;
    if (!acc[key]) acc[key] = [];
    acc[key].push(event);
    return acc;
  }, {});

  return (
    <div className="glass-card border border-dark-border p-4 rounded-2xl mb-6">
      <h3 className="text-sm font-bold text-gray-400 mb-3">Match Timeline</h3>
      
      <div className="flex flex-col gap-4">
        {Object.entries(overs).reverse().slice(0, 5).map(([overKey, events]: [string, any]) => (
          <div key={overKey} className="flex flex-col sm:flex-row sm:items-center gap-2">
            <span className="text-xs text-gray-500 font-medium whitespace-nowrap min-w-[120px]">
              {overKey}
            </span>
            <div className="flex flex-wrap gap-1.5 pl-2 sm:border-l border-dark-border">
              {events.map((e: any) => (
                <div
                  key={e.id}
                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold border ${
                    e.is_wicket ? 'bg-red-500/20 text-red-400 border-red-500/30' :
                    e.label === '4' ? 'bg-brand-500/20 text-brand-400 border-brand-500/30' :
                    e.label === '6' ? 'bg-gold-500/20 text-gold-400 border-gold-500/30' :
                    e.label === '0' ? 'bg-dark-bg text-gray-500 border-dark-border' :
                    'bg-slate-800 text-white border-slate-700'
                  }`}
                >
                  {e.label}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
