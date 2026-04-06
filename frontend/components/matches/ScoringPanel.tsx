import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { matchesAPI } from '@/services/api';

const DISMISSAL_TYPES = ['bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket'] as const;

interface ScoringPanelProps {
  matchId: number;
  strikerId: number | null;
  nonStrikerId: number | null;
  bowlerId: number | null;
  onBallRecorded: () => void;
}

export function ScoringPanel({ matchId, strikerId, nonStrikerId, bowlerId, onBallRecorded }: ScoringPanelProps) {
  const [loading, setLoading] = useState(false);
  const [selectedExtra, setSelectedExtra] = useState<string | null>(null);
  const [showWicket, setShowWicket] = useState(false);
  const [dismissalType, setDismissalType] = useState<string>('bowled');

  const handleScore = async (runs: number, isWicket = false, dismissal?: string) => {
    if (!strikerId || !nonStrikerId || !bowlerId) {
      alert("Please select striker, non-striker, and bowler first.");
      return;
    }

    setLoading(true);
    try {
      const payload: Record<string, unknown> = {
        runs: runs,
        extra_runs: 0,
        is_wide: selectedExtra === 'wd',
        is_no_ball: selectedExtra === 'nb',
        is_bye: selectedExtra === 'b',
        is_leg_bye: selectedExtra === 'lb',
        is_wicket: isWicket,
        striker_id: strikerId,
        non_striker_id: nonStrikerId,
        bowler_id: bowlerId,
      };

      if (isWicket && dismissal) payload.dismissal_type = dismissal;
      if (selectedExtra && runs > 0) {
        payload.runs = 0;
        payload.extra_runs = runs;
      }

      await matchesAPI.recordBall(matchId, payload);
      setSelectedExtra(null);
      setShowWicket(false);
      onBallRecorded();
    } catch (err) {
      console.error(err);
      alert('Failed to record ball.');
    } finally {
      setLoading(false);
    }
  };

  const handleUndo = async () => {
    if (!confirm('Undo last ball?')) return;
    setLoading(true);
    try {
      await matchesAPI.undoLastBall(matchId);
      onBallRecorded();
    } catch (err) {
      console.error(err);
      alert('Failed to undo.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card border border-dark-border p-5 rounded-2xl relative">
      <h3 className="text-sm font-bold text-gray-400 mb-3 uppercase tracking-wider">Scoring</h3>
      {loading && (
        <div className="absolute inset-0 bg-dark-bg/50 backdrop-blur-sm z-10 flex items-center justify-center rounded-2xl">
          <div className="w-6 h-6 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* Extras */}
      <div className="flex gap-2 mb-4 overflow-x-auto pb-1">
        {[
          { id: 'wd', label: 'Wide' },
          { id: 'nb', label: 'No Ball' },
          { id: 'b', label: 'Bye' },
          { id: 'lb', label: 'Leg Bye' }
        ].map(ext => (
          <button
            key={ext.id}
            onClick={() => setSelectedExtra(selectedExtra === ext.id ? null : ext.id)}
            className={`px-4 py-2 rounded-xl text-sm font-bold whitespace-nowrap transition ${
              selectedExtra === ext.id
                ? 'bg-amber-500 text-dark-bg'
                : 'bg-dark-card border border-dark-border text-gray-400 hover:text-white'
            }`}
          >
            {ext.label}
          </button>
        ))}
      </div>

      {/* Run buttons: 0, 1, 2, 3, 4, 6 */}
      <div className="grid grid-cols-3 sm:grid-cols-4 gap-3 mb-4">
        {[0, 1, 2, 3, 4, 6].map((runs) => (
          <button
            key={runs}
            onClick={() => handleScore(runs)}
            disabled={loading}
            className={`py-4 rounded-xl text-xl font-black transition disabled:opacity-50 ${
              runs === 4
                ? 'bg-brand-500 hover:bg-brand-600 text-white shadow-[0_0_15px_rgba(0,255,136,0.3)]'
                : runs === 6
                ? 'bg-amber-500 hover:bg-amber-400 text-black shadow-[0_0_15px_rgba(245,158,11,0.3)]'
                : 'bg-dark-card border border-dark-border text-white hover:border-gray-500 hover:bg-dark-muted'
            }`}
          >
            {runs}
          </button>
        ))}
        <button
          onClick={() => setShowWicket((v) => !v)}
          disabled={loading}
          className="py-4 bg-red-500 hover:bg-red-600 text-white text-xl font-black rounded-xl shadow-[0_0_15px_rgba(239,68,68,0.3)] transition disabled:opacity-50 col-span-1"
        >
          W
        </button>
      </div>

      {/* Wicket panel: dismissal type + runs */}
      <AnimatePresence>
        {showWicket && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="mb-4 p-4 rounded-xl border border-red-500/30 bg-red-500/5 overflow-hidden"
          >
            <h4 className="text-sm font-bold text-red-400 mb-2">Dismissal type</h4>
            <div className="flex flex-wrap gap-2 mb-3">
              {DISMISSAL_TYPES.map((d) => (
                <button
                  key={d}
                  onClick={() => setDismissalType(d)}
                  className={`px-3 py-1.5 rounded-lg text-sm font-medium capitalize border transition ${
                    dismissalType === d
                      ? 'bg-red-500/20 border-red-500/50 text-red-400'
                      : 'border-dark-border text-gray-400 hover:text-white'
                  }`}
                >
                  {d.replace('_', ' ')}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-2">
              {[0, 1, 2].map((r) => (
                <button
                  key={r}
                  onClick={() => handleScore(r, true, dismissalType)}
                  disabled={loading}
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white font-bold rounded-lg text-sm transition disabled:opacity-50"
                >
                  Out + {r} run{r !== 1 ? 's' : ''}
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Undo */}
      <div className="flex justify-between items-center mt-4">
        <button
          onClick={handleUndo}
          disabled={loading}
          className="text-sm text-gray-400 hover:text-red-400 font-medium px-2 py-1 disabled:opacity-50"
        >
          ⟲ Undo last ball
        </button>
      </div>
    </div>
  );
}
