'use client';

/**
 * ScoringPanel — Phase 3 Scoring UI
 *
 * CONTRACT (NON-NEGOTIABLE):
 * - PURE INPUT LAYER. Zero business logic.
 * - Renders run buttons (0–6), extras toggles, wicket toggle, dismissal selector,
 *   run-out player buttons (by name from progress), and undo button.
 * - All submission is done by calling onSubmit(params) with raw user input.
 * - onSubmit is wired to ballController.submitBall in page.tsx.
 * - This component does NOT call any API.
 * - This component does NOT import useScoring.
 * - All player names come from props (progress fields). NO derivation.
 *
 * FORBIDDEN:
 *   - Any calculation (runs + extras, over count, etc.)
 *   - Role strings ('striker' | 'non-striker')
 *   - Player filtering
 *   - API calls
 *   - useScoring import
 *   - extra_runs field in any form
 *
 * SCORING LOCK:
 *   - isSelectionPending prop must be true to disable all buttons.
 *   - Computed inline in page.tsx from progress fields. NOT stored here.
 *
 * RUN-OUT RULE:
 *   - Shows two buttons: striker_name and non_striker_name (from props).
 *   - On click: sets dismissedPlayerId to striker_id or non_striker_id directly.
 *   - NO role string derivation.
 *
 * EXTRAS RULE:
 *   - Extras toggle buttons ONLY set boolean flags (is_wide, is_no_ball, is_bye, is_leg_bye).
 *   - Frontend sends ONLY boolean flags. No extra_runs. No numeric extras.
 *   - Backend computes all extras penalties internally.
 */

import { useState } from 'react';
import { RotateCcw } from 'lucide-react';

// Dismissal types exactly as defined in backend DismissalType enum.
// DO NOT rename. DO NOT reorder. DO NOT add types not in this list.
const DISMISSAL_TYPES = [
  { value: 'bowled',       label: 'Bowled' },
  { value: 'caught',       label: 'Caught' },
  { value: 'lbw',          label: 'LBW' },
  { value: 'run_out',      label: 'Run Out' },
  { value: 'stumped',      label: 'Stumped' },
  { value: 'hit_wicket',   label: 'Hit Wicket' },
  { value: 'retired_hurt', label: 'Retired Hurt' },
  { value: 'obstructing',  label: 'Obstructing' },
] as const;

interface ScoringPanelProps {
  // Player IDs — raw from progress (confirmed by backend)
  strikerId: number;
  nonStrikerId: number;
  bowlerId: number;

  // Player names — raw from progress (for run-out UI display only)
  strikerName: string | null;
  nonStrikerName: string | null;

  // Scoring lock — computed inline in page.tsx from progress fields
  // ALL buttons MUST be disabled when this is true.
  isSelectionPending: boolean;

  // Submission = raw params → ballController → backend
  onSubmit: (params: {
    strikerId: number;
    nonStrikerId: number;
    bowlerId: number;
    runs: number;
    is_wide: boolean;
    is_no_ball: boolean;
    is_bye: boolean;
    is_leg_bye: boolean;
    is_wicket: boolean;
    dismissal_type: string | null;
    dismissed_player_id: number | null;
  }) => void;

  // Undo raw API call — triggered from page.tsx
  onUndo: () => void;

  // Submission in-flight flag — disables buttons during pending request
  isSubmitting: boolean;
}

export function ScoringPanel({
  strikerId,
  nonStrikerId,
  bowlerId,
  strikerName,
  nonStrikerName,
  isSelectionPending,
  onSubmit,
  onUndo,
  isSubmitting,
}: ScoringPanelProps) {

  // ─── Local input state — user intent ONLY ───────────────────────────────────
  // These hold the user's current ball configuration before submission.
  // They are reset to defaults after each successful submission (from page.tsx
  // via the resetPanel callback — NOT managed here).
  //
  // NONE of these are derived from backend state.
  // NONE of these are sent to the hook.
  const [runs, setRuns] = useState<number>(0);
  const [isWide, setIsWide] = useState<boolean>(false);

  const [isNoBall, setIsNoBall] = useState<boolean>(false);
  const [isBye, setIsBye] = useState<boolean>(false);
  const [isLegBye, setIsLegBye] = useState<boolean>(false);
  const [isWicket, setIsWicket] = useState<boolean>(false);
  const [dismissalType, setDismissalType] = useState<string | null>(null);
  // dismissedPlayerId: raw ID set by clicking a player name button.
  // NOT derived from role. NOT from string matching.
  const [dismissedPlayerId, setDismissedPlayerId] = useState<number | null>(null);

  // Whether all buttons should be disabled
  const disabled = isSelectionPending || isSubmitting;

  // Reset panel inputs to defaults. Called by page.tsx after successful submission.
  // Exported via a ref pattern — or page.tsx resets by unmounting (key prop).
  const resetInputs = () => {
    setRuns(0);
    setIsWide(false);
    setIsNoBall(false);
    setIsBye(false);
    setIsLegBye(false);
    setIsWicket(false);
    setDismissalType(null);
    setDismissedPlayerId(null);
  };

  // Toggle extras. Wide and no-ball are mutually exclusive (backend also validates).
  // Bye and leg-bye are mutually exclusive.
  const handleWide = () => {
    const next = !isWide;
    setIsWide(next);
    if (next) setIsNoBall(false); // wide + no-ball forbidden by backend
    if (next) setRuns(0);         // wide requires runs = 0 (backend enforces)
  };

  const handleNoBall = () => {
    const next = !isNoBall;
    setIsNoBall(next);
    if (next) setIsWide(false);
  };

  const handleBye = () => {
    const next = !isBye;
    setIsBye(next);
    if (next) setIsLegBye(false);
  };

  const handleLegBye = () => {
    const next = !isLegBye;
    setIsLegBye(next);
    if (next) setIsBye(false);
  };

  const handleWicket = () => {
    const next = !isWicket;
    setIsWicket(next);
    if (!next) {
      // Clearing wicket also clears dismissal fields
      setDismissalType(null);
      setDismissedPlayerId(null);
    }
  };

  const handleDismissalType = (type: string) => {
    setDismissalType(type);
    // Clearing dismissed_player_id when switching away from run_out
    if (type !== 'run_out') {
      setDismissedPlayerId(null);
    }
  };

  // Build and submit payload verbatim from local inputs + props.
  // NO transformation. NO derivation. Exact pass-through to ballController.
  const handleSubmit = (runsClicked: number) => {
    if (disabled) return;
    onSubmit({
      strikerId,
      nonStrikerId,
      bowlerId,
      runs: runsClicked,
      is_wide: isWide,
      is_no_ball: isNoBall,
      is_bye: isBye,
      is_leg_bye: isLegBye,
      is_wicket: isWicket,
      dismissal_type: isWicket ? dismissalType : null,
      dismissed_player_id: (isWicket && dismissalType === 'run_out') ? dismissedPlayerId : null,
    });
    resetInputs();
  };

  const isRunOut = isWicket && dismissalType === 'run_out';

  return (
    <div className="mt-6 glass-card border border-dark-border rounded-2xl p-5 space-y-5">

      {/* Current Ball Context */}
      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>
          Striker: <span className="text-gray-300 font-semibold">{strikerName ?? strikerId}</span>
        </span>
        <span>
          Bowler: <span className="text-gray-300 font-semibold">#{bowlerId}</span>
        </span>
      </div>

      {/* ── Extras Toggles ─────────────────────────────────────────────────── */}
      {/* Each button ONLY sets a boolean flag. No run modification. */}
      <div>
        <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wider">Extras</p>
        <div className="flex flex-wrap gap-2">
          {[
            { label: 'Wide', active: isWide, onClick: handleWide },
            { label: 'No Ball', active: isNoBall, onClick: handleNoBall },
            { label: 'Bye', active: isBye, onClick: handleBye },
            { label: 'Leg Bye', active: isLegBye, onClick: handleLegBye },
          ].map(({ label, active, onClick }) => (
            <button
              key={label}
              onClick={onClick}
              disabled={disabled}
              className={`px-3 py-1.5 rounded-lg text-sm font-semibold border transition-all
                ${active
                  ? 'bg-amber-500/20 border-amber-500/60 text-amber-300'
                  : 'bg-dark-muted border-dark-border text-gray-400 hover:border-gray-500'
                }
                disabled:opacity-40 disabled:cursor-not-allowed`}
            >
              {label}
            </button>
          ))}
        </div>

      </div>

      {/* ── Wicket Toggle ──────────────────────────────────────────────────── */}
      <div>
        <button
          onClick={handleWicket}
          disabled={disabled}
          className={`w-full py-2.5 rounded-xl text-sm font-bold border transition-all
            ${isWicket
              ? 'bg-red-500/20 border-red-500/60 text-red-300'
              : 'bg-dark-muted border-dark-border text-gray-400 hover:border-red-500/30'
            }
            disabled:opacity-40 disabled:cursor-not-allowed`}
        >
          {isWicket ? '🔴 Wicket — ON' : 'Wicket'}
        </button>

        {/* Dismissal type selector — only shown when wicket is toggled ON */}
        {isWicket && (
          <div className="mt-3">
            <p className="text-xs text-gray-500 mb-2">Dismissal type</p>
            <div className="flex flex-wrap gap-2">
              {DISMISSAL_TYPES.map(({ value, label }) => (
                <button
                  key={value}
                  onClick={() => handleDismissalType(value)}
                  disabled={disabled}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all
                    ${dismissalType === value
                      ? 'bg-red-500/20 border-red-500/50 text-red-300'
                      : 'bg-dark-muted border-dark-border text-gray-400 hover:border-red-500/20'
                    }
                    disabled:opacity-40 disabled:cursor-not-allowed`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Run-out player selection — shown ONLY when dismissal_type === 'run_out' */}
        {/* Buttons show PLAYER NAMES from progress props. NOT role strings. */}
        {/* On click: sets dismissedPlayerId to the raw ID directly from progress. */}
        {isRunOut && (
          <div className="mt-3">
            <p className="text-xs text-gray-500 mb-2">
              Who was run out? (select player)
            </p>
            <div className="flex gap-2">
              {/* Striker button — name from progress.striker_name, ID from strikerId prop */}
              <button
                onClick={() => setDismissedPlayerId(strikerId)}
                disabled={disabled}
                className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all
                  ${dismissedPlayerId === strikerId
                    ? 'bg-red-500/20 border-red-500/50 text-red-300'
                    : 'bg-dark-muted border-dark-border text-gray-300 hover:border-red-500/20'
                  }
                  disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {/* Display player name. strikerId is used as ID. No role string stored. */}
                {strikerName ?? `Player #${strikerId}`}
              </button>

              {/* Non-striker button — name from progress.non_striker_name, ID from nonStrikerId prop */}
              <button
                onClick={() => setDismissedPlayerId(nonStrikerId)}
                disabled={disabled}
                className={`flex-1 py-2 rounded-lg text-xs font-bold border transition-all
                  ${dismissedPlayerId === nonStrikerId
                    ? 'bg-red-500/20 border-red-500/50 text-red-300'
                    : 'bg-dark-muted border-dark-border text-gray-300 hover:border-red-500/20'
                  }
                  disabled:opacity-40 disabled:cursor-not-allowed`}
              >
                {nonStrikerName ?? `Player #${nonStrikerId}`}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* ── Run Buttons (0–6) ──────────────────────────────────────────────── */}
      {/* Each button click → handleSubmit(runs) → onSubmit(params) → ballController */}
      {/* Disabled when isSelectionPending OR isSubmitting OR (wicket ON but no dismissal type) */}
      {/* Disabled on wide because wide requires runs = 0 (backend enforces) */}
      <div>
        <p className="text-xs text-gray-500 mb-2 font-medium uppercase tracking-wider">Runs</p>
        <div className="grid grid-cols-7 gap-2">
          {[0, 1, 2, 3, 4, 5, 6].map((r) => {
            const isDisabledForWide = isWide && r !== 0;
            const isDisabledForWicket = isWicket && !dismissalType;
            const isDisabledForRunOut = isRunOut && dismissedPlayerId === null;
            const buttonDisabled = disabled || isDisabledForWide || isDisabledForWicket || isDisabledForRunOut;

            return (
              <button
                key={r}
                onClick={() => handleSubmit(r)}
                disabled={buttonDisabled}
                className={`
                  aspect-square rounded-xl font-black text-lg border transition-all active:scale-95
                  ${r === 4 ? 'bg-blue-500/10 border-blue-500/30 text-blue-300 hover:bg-blue-500/20' :
                    r === 6 ? 'bg-brand-500/10 border-brand-500/30 text-brand-400 hover:bg-brand-500/20' :
                    r === 0 ? 'bg-dark-muted border-dark-border text-gray-400 hover:border-gray-500' :
                    'bg-dark-muted border-dark-border text-gray-200 hover:border-brand-500/30 hover:text-brand-400'
                  }
                  disabled:opacity-30 disabled:cursor-not-allowed disabled:active:scale-100
                `}
              >
                {r}
              </button>
            );
          })}
        </div>
        {isWide && (
          <p className="text-xs text-amber-500/70 mt-1">Wide: only dot ball (0) is valid. Use extra runs above for runs scored.</p>
        )}
        {isWicket && !dismissalType && (
          <p className="text-xs text-red-500/70 mt-1">Select dismissal type before recording runs.</p>
        )}
        {isRunOut && dismissedPlayerId === null && (
          <p className="text-xs text-red-500/70 mt-1">Select who was run out before recording.</p>
        )}
      </div>

      {/* ── Undo Button ────────────────────────────────────────────────────── */}
      {/* Calls onUndo() → page.tsx → matchesAPI.undoLastBall → onUndoResult */}
      {/* Does NOT manually revert any state. Backend is truth. */}
      <button
        onClick={onUndo}
        disabled={isSubmitting}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl border border-dark-border text-gray-400 hover:border-red-500/30 hover:text-red-400 transition-all text-sm font-semibold disabled:opacity-40 disabled:cursor-not-allowed"
      >
        <RotateCcw className="w-4 h-4" />
        Undo Last Ball
      </button>

    </div>
  );
}
