import { matchService } from '@/services/api/matchService';

// PHANTOM METHODS REMOVED: cancelMatch, pauseMatch, resumeMatch
// Corresponding backend endpoints do not exist in the state machine.
// DO NOT re-add without a corresponding backend implementation.
export const matchLifecycleController = {

  deleteMatch: async (match: any) => {
    return matchService.deleteMatch(match.id);
  },

  abandonMatch: async (match: any, reason?: string) => {
    return matchService.abandonMatch(match.id, reason);
  },

  completeMatch: async (match: any) => {
    return matchService.completeMatch(match.id);
  }
};