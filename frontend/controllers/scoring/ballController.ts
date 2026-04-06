/**
 * ballController — Pure Payload Builder
 *
 * CONTRACT (NON-NEGOTIABLE):
 * - Accepts ONLY raw, explicit values — no derived fields, no role strings.
 * - Constructs payload verbatim from params — zero transformation.
 * - Delegates entirely to backend. Returns raw AxiosResponse.
 * - NEVER catches errors — caller handles all error cases.
 * - NEVER imports from scoringService — uses matchesAPI directly.
 *
 * FORBIDDEN (never add to this controller):
 *   - dismissedBatsmanRole: 'striker' | 'non-striker'  (role string derivation)
 *   - extras: Record<string, boolean>  (open object spread — must be explicit params)
 *   - Any conditional that transforms the payload (no if/else on payload fields)
 *   - extra_runs field (backend computes extras penalties internally)
 *   - Any import from scoringService.ts
 */

import { matchesAPI } from '@/services/api';

export interface BallControllerParams {
  matchId: number;
  strikerId: number;              // raw player ID — must be confirmed before calling
  nonStrikerId: number;           // raw player ID — must be confirmed before calling
  bowlerId: number;               // raw player ID — must be confirmed before calling
  runs: number;                   // 0–6, runs off the bat
  is_wide: boolean;
  is_no_ball: boolean;
  is_bye: boolean;
  is_leg_bye: boolean;
  is_wicket: boolean;
  dismissal_type: string | null;  // null when is_wicket is false
  dismissed_player_id: number | null; // raw player ID from user selection, null when no wicket
                                       // NEVER derived from a role string
                                       // NEVER computed from dismissedBatsmanRole
                                       // Set by caller: progress.striker_id or progress.non_striker_id
}

/**
 * submitBall — Send a ball event to the backend.
 *
 * Called ONLY from score/page.tsx after all IDs are confirmed non-null.
 * Returns the raw AxiosResponse — caller calls onBallResult(res.data).
 * Throws on error — caller calls setError(e?.response?.data?.detail).
 *
 * Pre-conditions enforced by CALLER (not by this function):
 *   - strikerId, nonStrikerId, bowlerId are all non-null
 *   - if is_wicket, dismissal_type is set and dismissed_player_id is set (for run_out)
 */
export async function submitBall(params: BallControllerParams) {
  const {
    matchId,
    strikerId,
    nonStrikerId,
    bowlerId,
    runs,
    is_wide,
    is_no_ball,
    is_bye,
    is_leg_bye,
    is_wicket,
    dismissal_type,
    dismissed_player_id,
  } = params;

  // Payload is constructed verbatim from params.
  // NO conditional transformations.
  // NO role-based dismissed_player_id computation.
  const payload = {
    striker_id: strikerId,
    non_striker_id: nonStrikerId,
    bowler_id: bowlerId,
    runs,
    is_wide,
    is_no_ball,
    is_bye,
    is_leg_bye,
    is_wicket,
    dismissal_type,
    dismissed_player_id,
  };

  // Delegates entirely to backend. Returns raw response.
  // Throws AxiosError on failure — do NOT catch here.
  return await matchesAPI.recordBall(matchId, payload);
}