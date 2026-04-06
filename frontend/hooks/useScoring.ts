'use client';

/**
 * useScoring — Backend Mirror Hook
 *
 * CONTRACT (NON-NEGOTIABLE):
 * - This hook stores ONLY raw backend data.
 * - It does NOT derive, compute, or transform any value.
 * - It does NOT store: currentInning, runRate, target, teamNames, or any derived flag.
 * - All data comes from API responses and is stored exactly as received.
 *
 * RETURNED STATE:
 *   match        — raw getMatch() response data
 *   scorecard    — match.scorecard from getMatch(), or res.scorecard from ball response
 *   progress     — match.progress from getMatch(), or res.progress from ball response
 *   squads       — getSquad() response data (keyed by team_id string)
 *   timelineTick — integer counter, incremented after every ball, undo, or refreshMatch
 *   isLoading    — true during any in-flight fetch
 *   error        — backend error string (e.response?.data?.detail), null when none
 *
 * FUNCTIONS:
 *   initMatch(matchId)  — initial parallel fetch of getMatch + getSquad
 *   refreshMatch()      — re-fetch getMatch + getSquad, increment timelineTick
 *   onBallResult(res)   — update scorecard + progress from ball response, increment tick
 *   onUndoResult(res)   — identical to onBallResult (same response shape)
 *   setError(msg)       — store backend error string without touching other state
 *   clearError()        — clear error to null
 *
 * FORBIDDEN (never add to this hook):
 *   - currentInning (use match.current_inning directly)
 *   - isLive, isPaused, isCompleted derived flags
 *   - strikerId, nonStrikerId, bowlerId (page-level user intent state)
 *   - Any arithmetic on runs, overs, or balls
 *   - Any team derivation logic
 */

import { useState, useCallback, useRef } from 'react';
import { matchesAPI } from '@/services/api';

export function useScoring(matchId: number) {
  const [match, setMatch] = useState<any>(null);
  const [scorecard, setScorecard] = useState<any>(null);
  const [progress, setProgress] = useState<any>(null);
  const [squads, setSquads] = useState<any>(null);
  const [timelineTick, setTimelineTick] = useState<number>(0);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setErrorState] = useState<string | null>(null);

  // AbortController ref — cancels in-flight initMatch/refreshMatch if called again.
  // Prevents stale response from overwriting fresh state on rapid mount/unmount.
  const abortRef = useRef<AbortController | null>(null);

  /**
   * initMatch — Parallel fetch of match data and squad data.
   * Called on page mount. Populates all four backend state fields.
   * If called while a previous fetch is in-flight, cancels the previous one.
   */
  const initMatch = useCallback(async (id: number) => {
    // Cancel any previous in-flight request
    if (abortRef.current) {
      abortRef.current.abort();
    }
    abortRef.current = new AbortController();

    setIsLoading(true);
    setErrorState(null);
    try {
      const signal = abortRef.current!.signal;
      const [matchRes, squadRes] = await Promise.all([
        matchesAPI.getMatch(id, { signal }),
        matchesAPI.getSquad(id, { signal }),
      ]);

      setMatch(matchRes.data);
      setScorecard(matchRes.data.scorecard ?? null);
      setProgress(matchRes.data.progress ?? null);
      setSquads(squadRes.data.squads ?? null);
    } catch (e: any) {
      if (e?.name === 'CanceledError' || e?.code === 'ERR_CANCELED') {
        // Request was cancelled by a subsequent call — do not update state
        return;
      }
      setErrorState(e?.response?.data?.detail ?? 'Failed to load match data');
    } finally {
      setIsLoading(false);
    }
  }, []);

  /**
   * refreshMatch — Re-fetch match + squad from backend.
   * Used after: innings transition (innings_break → innings_2 start), toss completion.
   * Increments timelineTick to trigger BallTimelinePanel re-fetch.
   * Clears local error state.
   * Clears all backend-mirrored state fields with fresh data.
   */
  const refreshMatch = useCallback(async () => {
    if (!matchId) return;

    // Cancel any previous in-flight request
    if (abortRef.current) {
      abortRef.current.abort();
    }
    abortRef.current = new AbortController();

    setIsLoading(true);
    setErrorState(null);
    try {
      const signal = abortRef.current!.signal;
      const [matchRes, squadRes] = await Promise.all([
        matchesAPI.getMatch(matchId, { signal }),
        matchesAPI.getSquad(matchId, { signal }),
      ]);

      setMatch(matchRes.data);
      setScorecard(matchRes.data.scorecard ?? null);
      setProgress(matchRes.data.progress ?? null);
      setSquads(squadRes.data.squads ?? null);
      // Increment tick so BallTimelinePanel re-fetches after state transitions
      setTimelineTick((t) => t + 1);
    } catch (e: any) {
      if (e?.name === 'CanceledError' || e?.code === 'ERR_CANCELED') return;
      setErrorState(e?.response?.data?.detail ?? 'Failed to refresh match data');
    } finally {
      setIsLoading(false);
    }
  }, [matchId]);

  /**
   * onBallResult — Called after a successful recordBall API response.
   * Updates scorecard and progress from the response.
   * Increments timelineTick to trigger BallTimelinePanel re-fetch.
   * Clears any existing error.
   *
   * NOTE: If res.progress.innings_completed === true, the PAGE (not this hook)
   * must call refreshMatch() to pull the updated match.match_state.
   *
   * NEVER called with transformed data. Always called with raw res.data.
   */
  const onBallResult = useCallback((res: any) => {
    setScorecard(res.scorecard ?? null);
    setProgress(res.progress ?? null);
    setTimelineTick((t) => t + 1);
    setErrorState(null);
  }, []);

  /**
   * onUndoResult — Called after a successful undoLastBall API response.
   * Identical behaviour to onBallResult — same response shape, same handling.
   * The hook does not distinguish between a ball result and an undo result.
   */
  const onUndoResult = useCallback((res: any) => {
    setScorecard(res.scorecard ?? null);
    setProgress(res.progress ?? null);
    setTimelineTick((t) => t + 1);
    setErrorState(null);
  }, []);

  /**
   * setError — Store a backend error string for display.
   * Does NOT modify scorecard, progress, match, or squads.
   * Called by the page after a failed ball submission.
   * The string should be e.response?.data?.detail from the caught error.
   */
  const setError = useCallback((msg: string) => {
    setErrorState(msg);
  }, []);

  /**
   * clearError — Clear the error string back to null.
   * Called at the start of a new submission attempt (before the API call).
   */
  const clearError = useCallback(() => {
    setErrorState(null);
  }, []);

  return {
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
  };
}