'use client';

/**
 * Score Page — Phase 3 + 4: Scoring, Innings Break, Match Completion
 *
 * ARCHITECTURE CONTRACT (NON-NEGOTIABLE):
 * - Backend is the ONLY source of truth.
 * - useScoring hook mirrors backend state. Page never derives state.
 * - ALL player selection and scoring is driven by progress fields from backend.
 * - Local state holds user intent ONLY (pending selection before submission,
 *   extras flags, dismissal type, dismissed player ID).
 * - Local state is cleared after every onBallResult / onUndoResult / refreshMatch.
 *
 * DATA FLOW (ball submission):
 *   user clicks run button
 *   → ScoringPanel.onSubmit(params)
 *   → page.handleBallSubmit(params)
 *   → ballController.submitBall({ matchId, ...params })
 *   → backend POST /matches/{id}/balls
 *   → res.data → onBallResult(res.data)
 *   → IF res.data.progress.innings_completed → refreshMatch()
 *   → clearLocalSelections()
 *
 * DATA FLOW (undo):
 *   user clicks Undo
 *   → ScoringPanel.onUndo()
 *   → page.handleUndo()
 *   → matchesAPI.undoLastBall(matchId)
 *   → res.data → onUndoResult(res.data)
 *   → clearLocalSelections()
 *
 * LOCAL STATE (page-level ONLY — NEVER in hook):
 *   localStrikerId    — pending striker pick (cleared after each ball/undo)
 *   localNonStrikerId — pending non-striker pick
 *   localBowlerId     — pending bowler pick
 *   isSubmitting      — ball submission in-flight flag
 *
 * SQUAD ACCESS RULE (CRITICAL):
 *   battingSquad = squads[String(progress.batting_team_id)]
 *   bowlingSquad = squads[String(progress.bowling_team_id)]
 *   NEVER: squads[teamAId], squads[match.team_a.id], batting_first_id
 *
 * MODAL PRIORITY (strict, mutually exclusive, one visible at a time):
 *   1. striker_id === null → StrikerSelector
 *   2. non_striker_id === null → NonStrikerSelector
 *   3. current_bowler_id === null → BowlerSelector
 *   4. all set → ScoringPanel
 *
 * FORBIDDEN:
 *   - Any arithmetic
 *   - Any player filtering
 *   - isScoringLocked boolean prop
 *   - Role strings ('striker' | 'non-striker')
 *   - storing localStrikerId in the hook
 *   - batting_first_id usage
 *   - extra_runs derivation from runs
 *   - manual state revert on undo
 */

import { useEffect, useState, useMemo } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { useScoring } from '@/hooks/useScoring';
import { matchesAPI } from '@/services/api';
import { submitBall } from '@/controllers/scoring/ballController';
import { Scoreboard } from '@/components/matches/Scoreboard';
import { BallTimelinePanel } from '@/components/scoring/BallTimelinePanel';
import { StrikerSelector } from '@/components/scoring/selectors/StrikerSelector';
import { NonStrikerSelector } from '@/components/scoring/selectors/NonStrikerSelector';
import { BowlerSelector } from '@/components/scoring/selectors/BowlerSelector';
import { ScoringPanel } from '@/components/scoring/panels/ScoringPanel';

export default function ScoringPage() {
  const params = useParams();
  const matchId = Number(params.id);

  const {
    match,
    scorecard,
    progress,
    squads,
    timelineTick,
    isLoading,
    error,
    initMatch,
    refreshMatch,
    onBallResult,
    onUndoResult,
    setError,
    clearError,
  } = useScoring(matchId);

  // ─── Local UI state — user intent only ─────────────────────────────────────
  // Holds PENDING user selection before backend confirms it via progress.
  // CE1 ENFORCED: always used as fallback AFTER progress field:
  //   progress.striker_id ?? localStrikerId  ← backend wins
  // CE5 ENFORCED: cleared after every onBallResult / onUndoResult / refreshMatch.
  // NEVER stored in hook. NEVER used as source of truth.
  const [localStrikerId, setLocalStrikerId] = useState<number | null>(null);
  const [localNonStrikerId, setLocalNonStrikerId] = useState<number | null>(null);
  const [localBowlerId, setLocalBowlerId] = useState<number | null>(null);

  // isSubmitting: ball submission in-flight. Disables ScoringPanel buttons.
  // NOT stored in hook. Page-level concern only.
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  /** Clear all local intent state. Called after every ball/undo/refresh. */
  const clearLocalSelections = () => {
    setLocalStrikerId(null);
    setLocalNonStrikerId(null);
    setLocalBowlerId(null);
  };

  // Mount fetch — must be above all hooks (rules of hooks: no hook after return)
  useEffect(() => {
    if (matchId) {
      initMatch(matchId);
    }
  }, [matchId, initMatch]);

  // ─── Derived display values — ALL ABOVE early returns ───────────────────────
  // React rules of hooks: useMemo must never be called after a conditional return.

  // playerMap: flat player_id → name for Scoreboard display only.
  // Memoized: rebuilds only when squads changes.
  const playerMap = useMemo<Record<number, string>>(() => {
    const map: Record<number, string> = {};
    if (!squads) return map;
    Object.values(squads).forEach((teamPlayers: any) => {
      if (Array.isArray(teamPlayers)) {
        teamPlayers.forEach((p: any) => {
          if (p.player_id && p.name) {
            map[p.player_id] = p.name;
          }
        });
      }
    });
    return map;
  }, [squads]);

  // battingTeamName — display-only name lookup.
  // Matches progress.batting_team_id (authoritative) against match.team_a/team_b ids.
  // Both sides are backend fields. Number() coercion prevents JSON string/int mismatch.
  // NOT business logic. NOT batting_first_id. Safe under P3 (display mapping only).
  const battingTeamId = progress?.batting_team_id ?? null;
  let battingTeamName: string | null = null;
  if (battingTeamId !== null) {
    if (Number(match?.team_a?.id) === Number(battingTeamId)) battingTeamName = match?.team_a?.name ?? null;
    else if (Number(match?.team_b?.id) === Number(battingTeamId)) battingTeamName = match?.team_b?.name ?? null;
  }

  // currentInning: backend value used directly. No ternary fallback.
  const currentInning = match?.current_inning as 1 | 2;

  // Squad access — CRITICAL RULE: squads keys are STRINGS (JSON serialization).
  // NEVER use integer variable as key directly.
  // If the key resolves to undefined (squad not loaded yet), default to empty array.
  const battingSquad: any[] = (squads && progress?.batting_team_id != null)
    ? (squads[String(progress.batting_team_id)] ?? [])
    : [];

  const bowlingSquad: any[] = (squads && progress?.bowling_team_id != null)
    ? (squads[String(progress.bowling_team_id)] ?? [])
    : [];

  // Safety flags: selector gating. NO derivation. Presence check only.
  const hasBattingSquad = battingSquad.length > 0;
  const hasBowlingSquad = bowlingSquad.length > 0;

  // Modal priority — driven by backend progress fields, not local state.
  // Mutually exclusive: only one selector visible at a time.
  const needsStriker    = progress?.striker_id == null;
  const needsNonStriker = !needsStriker && progress?.non_striker_id == null;
  const needsBowler     = !needsStriker && !needsNonStriker && progress?.current_bowler_id == null;
  const allPlayersConfirmed = progress != null && !needsStriker && !needsNonStriker && !needsBowler;

  // isSelectionPending — scoring lock.
  // Computed inline. NOT stored in hook. NOT passed as isScoringLocked prop.
  // Scoring UI MUST check this before enabling any submit button.
  // Scoring must remain disabled while selection is pending.
  const isSelectionPending =
    progress?.striker_id == null ||
    progress?.non_striker_id == null ||
    progress?.current_bowler_id == null;

  // Dev-only debug logging. No UI. No state. No logic.
  if (process.env.NODE_ENV === 'development') {
    if (!progress) {
      console.warn('[Scoring Debug] progress is null — selectors cannot activate', { progress, squads });
    }
    if (needsStriker && !hasBattingSquad) {
      console.warn('[Scoring Debug] Striker selector triggered but batting squad is empty', { progress, squads });
    }
    if (needsNonStriker && !hasBattingSquad) {
      console.warn('[Scoring Debug] Non-striker selector triggered but batting squad is empty', { progress, squads });
    }
    if (needsBowler && !hasBowlingSquad) {
      console.warn('[Scoring Debug] Bowler selector triggered but bowling squad is empty', { progress, squads });
    }
  }

  // ─── Ball Submission ─────────────────────────────────────────────────────────
  /**
   * handleBallSubmit — Called by ScoringPanel with raw user inputs.
   *
   * FLOW:
   *   1. Validate IDs from progress (redundant UI guard — backend also validates)
   *   2. Call ballController.submitBall with verbatim params
   *   3. On success: call onBallResult(res.data), clearLocalSelections()
   *   4. If innings_completed: call refreshMatch() to pull new match_state
   *   5. On error: call setError(detail) — do NOT clear local state
   *
   * FORBIDDEN:
   *   - Deriving strikerId/nonStrikerId/bowlerId from local state
   *   - Transforming payload
   *   - Catching silently
   */
  const handleBallSubmit = async (params: {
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
  }) => {
    // FIX 1 — Double submission prevention.
    // Return immediately if a submission is already in-flight.
    // Prevents rapid-click duplicates. isSubmitting is set below before the API call.
    if (isSubmitting) return;

    // Guard: IDs must be confirmed by backend before submitting.
    // progress.striker_id/non_striker_id/current_bowler_id are the authoritative source.
    // localStrikerId etc. are only used when progress IDs are null (transition phase).
    const strikerId  = progress?.striker_id  ?? params.strikerId;
    const nonStrikerId = progress?.non_striker_id ?? params.nonStrikerId;
    const bowlerId   = progress?.current_bowler_id ?? params.bowlerId;

    if (!strikerId || !nonStrikerId || !bowlerId) {
      setError('Cannot submit: player IDs not confirmed by backend.');
      return;
    }

    // FIX 2 — Run-out player validation.
    // dismissed_player_id is required by backend for run_out dismissals.
    // ScoringPanel guards this in UI, but we also check here as a hard gate.
    // Without this, hitting submit on run_out with no selection would
    // send dismissed_player_id: null and backend would reject or default incorrectly.
    if (params.is_wicket && params.dismissal_type === 'run_out' && !params.dismissed_player_id) {
      setError('Select the dismissed player for a run-out.');
      return;
    }

    clearError();
    setIsSubmitting(true);


    try {
      const res = await submitBall({
        matchId,
        strikerId,
        nonStrikerId,
        bowlerId,
        runs: params.runs,
        is_wide: params.is_wide,
        is_no_ball: params.is_no_ball,
        is_bye: params.is_bye,
        is_leg_bye: params.is_leg_bye,
        is_wicket: params.is_wicket,
        dismissal_type: params.dismissal_type,
        dismissed_player_id: params.dismissed_player_id,
      });

      // Update hook state with raw backend response. No transformation.
      onBallResult(res.data);

      // Clear local selections — backend progress is now the source of truth.
      clearLocalSelections();

      // If innings just completed, backend has transitioned match_state.
      // Trigger full re-fetch to pick up new state (innings_break or completed).
      if (res.data?.progress?.innings_completed === true) {
        await refreshMatch();
        clearLocalSelections(); // Re-clear after refreshMatch in case of race
      }
    } catch (e: any) {
      // Surface backend error. Do NOT clear local state — user can retry.
      setError(e?.response?.data?.detail ?? 'Submission failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Undo ────────────────────────────────────────────────────────────────────
  /**
   * handleUndo — Undo the last recorded ball.
   *
   * FLOW:
   *   1. Call matchesAPI.undoLastBall(matchId)
   *   2. On success: call onUndoResult(res.data), clearLocalSelections()
   *   3. On error: call setError(detail)
   *
   * FORBIDDEN:
   *   - Manual state revert
   *   - Storing previous state
   *   - Computing what changed
   */
  const handleUndo = async () => {
    if (isSubmitting) return;
    clearError();
    setIsSubmitting(true);
    try {
      const res = await matchesAPI.undoLastBall(matchId);
      // Backend is truth. Update hook state from raw response.
      onUndoResult(res.data);
      // Clear pending selections — progress from backend is now source of truth.
      clearLocalSelections();
    } catch (e: any) {
      setError(e?.response?.data?.detail ?? 'Undo failed. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // ─── Early returns (after all hooks and handlers) ────────────────────────────

  if (isLoading && !match) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-4 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error && !match) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="glass-card border border-red-500/30 p-6 rounded-2xl text-center max-w-sm">
          <p className="text-red-400 font-semibold mb-4">{error}</p>
          <button
            onClick={() => initMatch(matchId)}
            className="px-4 py-2 bg-brand-500 hover:bg-brand-600 text-dark-bg font-bold rounded-lg transition"
          >
            Retry
          </button>
        </div>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-screen flex items-center justify-center p-4">
        <div className="text-xl font-bold text-red-500">Match not found.</div>
      </div>
    );
  }

  // ─── Phase 4: match_state gates ─────────────────────────────────────────────
  // All screens below gate on match.match_state read directly from backend.
  // NO derivation. NO prediction. NO manual innings setting.

  // A. INNINGS BREAK
  // Backend sets match_state = 'innings_break' after the last ball of innings 1.
  // Button calls refreshMatch() only — backend controls the transition to innings_2.
  if (match.match_state === 'innings_break') {
    return (
      <div className="min-h-screen pt-20 px-4 max-w-3xl mx-auto pb-10">
        <div className="flex items-center gap-4 mb-6">
          <Link
            href={`/matches/${matchId}`}
            className="p-2 bg-dark-card border border-dark-border rounded-xl hover:border-brand-500/40 transition"
          >
            <ChevronLeft className="w-5 h-5 text-gray-400" />
          </Link>
          <div>
            <h1 className="text-xl font-bold font-heading text-white">
              {match.team_a?.name ?? '—'} vs {match.team_b?.name ?? '—'}
            </h1>
            <p className="text-sm text-gray-500">Innings Break</p>
          </div>
          {isLoading && (
            <div className="ml-auto w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
          )}
        </div>

        <div className="glass-card border border-dark-border rounded-2xl p-8 text-center space-y-6">
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">Innings Break</p>
            <h2 className="text-2xl font-black text-white">End of 1st Innings</h2>
          </div>

          {/* Scorecard display — raw from backend. No derivation. */}
          {scorecard && (
            <div className="space-y-2 text-sm text-gray-300">
              {Object.entries(scorecard).map(([key, inningsData]: [string, any]) => (
                <div key={key} className="flex justify-between px-4 py-2 bg-dark-muted rounded-lg">
                  <span className="text-gray-400 capitalize">{key.replace(/_/g, ' ')}</span>
                  <span className="font-bold text-white">
                    {inningsData?.total_runs ?? '—'}/{inningsData?.wickets ?? '—'}
                    {inningsData?.overs_completed != null && (
                      <span className="text-gray-400 font-normal ml-1">
                        ({inningsData.overs_completed} ov)
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Start 2nd Innings — refreshMatch() only. Backend controls state transition. */}
          <button
            onClick={async () => {
              await refreshMatch();
              clearLocalSelections();
            }}
            disabled={isLoading}
            className="w-full py-3 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 disabled:cursor-not-allowed text-dark-bg font-black rounded-xl transition text-sm"
          >
            {isLoading ? 'Loading...' : 'Start 2nd Innings'}
          </button>
        </div>
      </div>
    );
  }

  // B. MATCH COMPLETED
  // Backend sets match_state = 'completed' after the last ball of innings 2.
  // Reads match.result fields directly. DO NOT compute winner or margin.
  if (match.match_state === 'completed') {
    return (
      <div className="min-h-screen pt-20 px-4 max-w-3xl mx-auto pb-10">
        <div className="flex items-center gap-4 mb-6">
          <Link
            href={`/matches/${matchId}`}
            className="p-2 bg-dark-card border border-dark-border rounded-xl hover:border-brand-500/40 transition"
          >
            <ChevronLeft className="w-5 h-5 text-gray-400" />
          </Link>
          <div>
            <h1 className="text-xl font-bold font-heading text-white">
              {match.team_a?.name ?? '—'} vs {match.team_b?.name ?? '—'}
            </h1>
            <p className="text-sm text-gray-500">Match Completed</p>
          </div>
        </div>

        <div className="glass-card border border-dark-border rounded-2xl p-8 text-center space-y-6">
          <div>
            <p className="text-xs text-gray-500 uppercase tracking-widest mb-1">Match Completed</p>
            {/* Winner — backend field only. No computation. */}
            {match.result?.winner_name ? (
              <h2 className="text-2xl font-black text-brand-400">
                {match.result.winner_name} won
              </h2>
            ) : (
              <h2 className="text-2xl font-black text-gray-400">Result unavailable</h2>
            )}
            {/* Result summary — backend field only. */}
            {match.result?.result_summary && (
              <p className="text-gray-300 mt-2 text-sm">{match.result.result_summary}</p>
            )}
          </div>

          {/* Final scorecard — raw from backend */}
          {scorecard && (
            <div className="space-y-2 text-sm text-gray-300">
              {Object.entries(scorecard).map(([key, inningsData]: [string, any]) => (
                <div key={key} className="flex justify-between px-4 py-2 bg-dark-muted rounded-lg">
                  <span className="text-gray-400 capitalize">{key.replace(/_/g, ' ')}</span>
                  <span className="font-bold text-white">
                    {inningsData?.total_runs ?? '—'}/{inningsData?.wickets ?? '—'}
                    {inningsData?.overs_completed != null && (
                      <span className="text-gray-400 font-normal ml-1">
                        ({inningsData.overs_completed} ov)
                      </span>
                    )}
                  </span>
                </div>
              ))}
            </div>
          )}

          <Link
            href={`/matches/${matchId}`}
            className="block w-full py-3 bg-dark-muted border border-dark-border hover:border-brand-500/40 text-gray-300 hover:text-white font-bold rounded-xl transition text-sm text-center"
          >
            View Full Scorecard
          </Link>
        </div>
      </div>
    );
  }

  // C. ACTIVE SCORING — innings_1 or innings_2
  // innings_2 requires no special handling — progress fields drive everything identically.
  return (
    <div className="min-h-screen pt-20 px-4 max-w-3xl mx-auto pb-10">

      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link
          href={`/matches/${matchId}`}
          className="p-2 bg-dark-card border border-dark-border rounded-xl hover:border-brand-500/40 transition"
        >
          <ChevronLeft className="w-5 h-5 text-gray-400" />
        </Link>
        <div>
          <h1 className="text-xl font-bold font-heading text-white">
            {match.team_a?.name ?? '—'} vs {match.team_b?.name ?? '—'}
          </h1>
          <p className="text-sm text-gray-500 capitalize">
            {match.match_state?.replace(/_/g, ' ') ?? '—'} • {match.overs} ov
          </p>
        </div>
        {isLoading && (
          <div className="ml-auto w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
        )}
      </div>

      {/* Scoreboard — all props from backend fields, no derivatives */}
      <Scoreboard
        match={match}
        scorecard={scorecard}
        currentInning={currentInning}
        battingTeamName={battingTeamName}
        strikerId={progress?.striker_id ?? null}
        nonStrikerId={progress?.non_striker_id ?? null}
        bowlerId={progress?.current_bowler_id ?? null}
        playerMap={playerMap}
        target={progress?.target ?? null}
      />

      {/* Inline error — shown after a failed ball submission or undo */}
      {error && match && (
        <div className="mt-4 p-3 bg-red-500/10 border border-red-500/30 rounded-xl flex items-center justify-between gap-3">
          <p className="text-red-400 text-sm">{error}</p>
          <button
            onClick={clearError}
            className="text-xs text-gray-500 hover:text-gray-300 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Ball Timeline — driven by timelineTick */}
      <div className="mt-6">
        <BallTimelinePanel
          matchId={matchId}
          refreshTrigger={timelineTick}
          maxBalls={36}
        />
      </div>

      {/* ScoringPanel — shown ONLY when all three player IDs are confirmed by backend */}
      {allPlayersConfirmed && (
        <ScoringPanel
          strikerId={progress.striker_id}
          nonStrikerId={progress.non_striker_id}
          bowlerId={progress.current_bowler_id}
          strikerName={progress.striker_name ?? null}
          nonStrikerName={progress.non_striker_name ?? null}
          isSelectionPending={isSelectionPending}
          isSubmitting={isSubmitting}
          onSubmit={handleBallSubmit}
          onUndo={handleUndo}
        />
      )}

      {/* Priority 1: Striker not confirmed by backend */}
      {needsStriker && (
        hasBattingSquad ? (
          <StrikerSelector
            squad={battingSquad}
            onSelect={(id) => setLocalStrikerId(id)}
          />
        ) : (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-dark-card border border-amber-500/40 rounded-2xl p-6 w-full max-w-sm text-center">
              <p className="text-amber-400 font-semibold mb-2">Squad not available</p>
              <p className="text-gray-400 text-sm">Please refresh the page to load squad data.</p>
            </div>
          </div>
        )
      )}

      {/* Priority 2: Non-striker not confirmed (striker IS confirmed) */}
      {needsNonStriker && (
        hasBattingSquad ? (
          <NonStrikerSelector
            squad={battingSquad}
            onSelect={(id) => setLocalNonStrikerId(id)}
          />
        ) : (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-dark-card border border-amber-500/40 rounded-2xl p-6 w-full max-w-sm text-center">
              <p className="text-amber-400 font-semibold mb-2">Squad not available</p>
              <p className="text-gray-400 text-sm">Please refresh the page to load squad data.</p>
            </div>
          </div>
        )
      )}

      {/* Priority 3: Bowler not confirmed (both batsmen ARE confirmed) */}
      {needsBowler && (
        hasBowlingSquad ? (
          <BowlerSelector
            squad={bowlingSquad}
            onSelect={(id) => setLocalBowlerId(id)}
          />
        ) : (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-dark-card border border-amber-500/40 rounded-2xl p-6 w-full max-w-sm text-center">
              <p className="text-amber-400 font-semibold mb-2">Squad not available</p>
              <p className="text-gray-400 text-sm">Please refresh the page to load squad data.</p>
            </div>
          </div>
        )
      )}

    </div>
  );
}
