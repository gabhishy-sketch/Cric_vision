/**
 * DEAD ABSTRACTION — DELETE THIS FILE.
 *
 * This file only re-exports matchesAPI.recordBall with no added value.
 * The indirection: ballController → scoringService → matchesAPI adds a layer
 * that serves no purpose and makes the import chain harder to trace.
 *
 * ballController.ts has been updated to import matchesAPI directly.
 * This file is no longer imported anywhere.
 *
 * ACTION: Delete this file. Do NOT import it in any new code.
 */
import { matchesAPI } from '@/services/api';

export const recordBallEvent = async (matchId: number, payload: any) => {
  return await matchesAPI.recordBall(matchId, payload);
};