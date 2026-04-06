import api from '@/services/api';

// PHANTOM APIs REMOVED: cancelMatch, pauseMatch, resumeMatch
// These endpoints do not exist in the backend state machine.
// DO NOT re-add without a corresponding backend implementation.
export const matchService = {
  deleteMatch: (matchId: number) => api.delete(`/api/matches/${matchId}`),
  abandonMatch: (matchId: number, reason?: string) => api.post(`/api/matches/${matchId}/abandon`, { reason }),
  completeMatch: (matchId: number) => api.post(`/api/matches/${matchId}/complete`),
  addScorer: (matchId: number, userId: number) => api.post(`/api/matches/${matchId}/add-scorer`, { user_id: userId }),
  conductToss: (matchId: number, data: { toss_winner_id: number; decision: string }) => api.post(`/api/matches/${matchId}/toss`, data),
};