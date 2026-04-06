/**
 * DO NOT USE — ARCHITECTURE VIOLATION — DO NOT WIRE TO PHASE 2 AS-IS
 *
 * KNOWN VIOLATIONS:
 *
 * 1. RUN-OUT ROLE STRING VIOLATION (lines 32-33, 127-151):
 *    dismissedBatsmanRole: 'striker' | 'non-striker' is FORBIDDEN.
 *    The UI renders "Striker" and "Non-Striker" buttons for run-out selection.
 *    ballController then derives dismissed_player_id from this role string.
 *    This is frontend business logic — the controller must not derive player IDs.
 *    Fix: Replace run-out section with two buttons labeled with actual player names
 *    from progress.striker_name and progress.non_striker_name.
 *    User click directly sets dismissed_player_id = progress.striker_id or progress.non_striker_id.
 *
 * 2. AMBIGUOUS RUN + WICKET SUBMISSION (line 65):
 *    onClick={() => submitBall(btn.runs, showWicket)}
 *    Clicking any run button while wicket toggle is active submits a ball WITH wicket.
 *    Run buttons should only record runs. Wicket confirmation requires an explicit step.
 *    Fix: Run buttons submit runs only. A separate confirm button submits the wicket.
 *
 * THIS FILE MUST NOT BE CONNECTED TO ballController OR useScoring UNTIL FIXED.
 */
'use client';
import { CheckCircle } from 'lucide-react';

const BALL_BUTTONS = [
  { label: '0', runs: 0, color: 'bg-gray-700 hover:bg-gray-600 text-white' },
  { label: '1', runs: 1, color: 'bg-blue-600 hover:bg-blue-500 text-white' },
  { label: '2', runs: 2, color: 'bg-cyan-600 hover:bg-cyan-500 text-white' },
  { label: '3', runs: 3, color: 'bg-teal-600 hover:bg-teal-500 text-white' },
  { label: '4', runs: 4, color: 'bg-brand-600 hover:bg-brand-500 text-white border-2 border-brand-400' },
  { label: '6', runs: 6, color: 'bg-gold-500 hover:bg-gold-400 text-black border-2 border-gold-400' },
];

const EXTRA_BUTTONS = [
  { label: 'Wide', key: 'is_wide' },
  { label: 'No Ball', key: 'is_no_ball' },
  { label: 'Bye', key: 'is_bye' },
  { label: 'Leg Bye', key: 'is_leg_bye' },
];

const DISMISSAL_TYPES = ['bowled', 'caught', 'lbw', 'run_out', 'stumped', 'hit_wicket'];

interface ScoringInputPanelProps {
  loading: boolean;
  submitted: boolean;
  submitBall: (runs: number, isWicket?: boolean) => void;
  extras: Record<string, boolean>;
  setExtras: React.Dispatch<React.SetStateAction<Record<string, boolean>>>;
  showWicket: boolean;
  setShowWicket: (val: boolean) => void;
  dismissalType: string;
  setDismissalType: (val: string) => void;
  dismissedBatsmanRole?: 'striker' | 'non-striker';
  setDismissedBatsmanRole?: (val: 'striker' | 'non-striker') => void;
  isScoringLocked?: boolean;
}

export function ScoringInputPanel({
  loading,
  submitted,
  submitBall,
  extras,
  setExtras,
  showWicket,
  setShowWicket,
  dismissalType,
  setDismissalType,
  dismissedBatsmanRole,
  setDismissedBatsmanRole,
  isScoringLocked = false
}: ScoringInputPanelProps) {
  return (
    <div className="glass-card border border-dark-border p-5 rounded-xl">
      <h3 className="text-sm font-bold text-gray-400 mb-3">Record Runs</h3>
      {submitted && (
        <div className="mb-4 bg-green-500/20 text-green-400 p-2 rounded-lg flex items-center justify-center gap-2 text-sm font-bold">
          <CheckCircle className="w-4 h-4" /> Ball recorded
        </div>
      )}

      {/* Runs */}
      <div className="grid grid-cols-6 gap-2 mb-6">
        {BALL_BUTTONS.map((btn) => (
          <button
            key={btn.label}
            onClick={() => submitBall(btn.runs, showWicket)}
            disabled={loading || isScoringLocked}
            className={`py-4 rounded-xl font-black text-xl transition-all active:scale-95 disabled:opacity-50 ${btn.color}`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Wicket / Extras Row */}
      <div className="grid grid-cols-2 gap-4 mb-4">
        <button
          onClick={() => setShowWicket(!showWicket)}
          disabled={isScoringLocked}
          className={`py-3 rounded-xl font-bold transition-all border-2 disabled:opacity-50 ${
            showWicket
              ? 'bg-red-500 border-red-400 text-white shadow-[0_0_15px_rgba(239,68,68,0.5)]'
              : 'bg-dark-muted border-dark-border text-red-500 hover:bg-dark-card'
          }`}
        >
          WICKET / OUT
        </button>

        <div className="grid grid-cols-2 gap-2">
          {EXTRA_BUTTONS.map((ext) => (
            <button
              key={ext.key}
              onClick={() => setExtras((prev) => ({ ...prev, [ext.key]: !prev[ext.key] }))}
              disabled={isScoringLocked}
              className={`py-2 px-1 text-xs font-bold rounded-lg border transition-all disabled:opacity-50 ${
                extras[ext.key]
                  ? 'bg-amber-500/20 border-amber-500 text-amber-500'
                  : 'bg-dark-muted border-dark-border text-gray-400 hover:bg-dark-card'
              }`}
            >
              {ext.label}
            </button>
          ))}
        </div>
      </div>

      {/* Dismissal Type (if wicket) */}
      {showWicket && (
        <div className="p-4 bg-red-500/10 border border-red-500/30 rounded-xl mb-4 animate-in fade-in slide-in-from-top-2">
          <h4 className="text-xs font-bold text-red-400 mb-3">Dismissal Type</h4>
          <div className="grid grid-cols-3 gap-2">
            {DISMISSAL_TYPES.map((type) => (
              <button
                key={type}
                onClick={() => setDismissalType(type)}
                className={`py-2 text-xs font-bold rounded-lg capitalize border transition-all ${
                  dismissalType === type
                    ? 'bg-red-500 text-white border-red-400'
                    : 'bg-dark-card text-gray-400 border-dark-border hover:border-red-500/50'
                }`}
              >
                {type.replace('_', ' ')}
              </button>
            ))}
          </div>

          {/* Run-Out Specific: Who got out? */}
          {dismissalType === 'run_out' && setDismissedBatsmanRole && (
            <div className="mt-4 pt-4 border-t border-red-500/30">
              <h4 className="text-xs font-bold text-red-400 mb-2">Who was run out?</h4>
              <div className="flex gap-2">
                <button
                  onClick={() => setDismissedBatsmanRole('striker')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${
                    dismissedBatsmanRole === 'striker'
                      ? 'bg-red-500 text-white border-red-400 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                      : 'bg-dark-card text-gray-400 border-dark-border hover:border-red-500/50'
                  }`}
                >
                  Striker
                </button>
                <button
                  onClick={() => setDismissedBatsmanRole('non-striker')}
                  className={`flex-1 py-2 text-xs font-bold rounded-lg border transition-all ${
                    dismissedBatsmanRole === 'non-striker'
                      ? 'bg-red-500 text-white border-red-400 shadow-[0_0_10px_rgba(239,68,68,0.3)]'
                      : 'bg-dark-card text-gray-400 border-dark-border hover:border-red-500/50'
                  }`}
                >
                  Non-Striker
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
