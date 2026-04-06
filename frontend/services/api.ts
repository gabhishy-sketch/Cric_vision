import axios from 'axios';

const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_URL,
  headers: { 'Content-Type': 'application/json' },
  timeout: 15000,
});

// Request interceptor — attach JWT token
api.interceptors.request.use((config) => {
  if (typeof window !== 'undefined') {
    const token = localStorage.getItem('cricvision_token');
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
  }
  return config;
});

// Response interceptor — handle 401 globally
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && typeof window !== 'undefined') {
      localStorage.removeItem('cricvision_token');
      localStorage.removeItem('cricvision_user');
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export default api;

// ─── Auth ────────────────────────────────────────────────────────────────────
export const authAPI = {
  // signup sends phone (required), email (optional)
  signup: (data: any) => api.post('/api/auth/signup', data),
  // login uses 'identifier' (username OR phone) — backend picks the right lookup
  login:  (data: { identifier: string; password: string }) =>
    api.post('/api/auth/login', data),
  me:            () => api.get('/api/auth/me'),
  updateProfile: (data: any) => api.put('/api/auth/profile', data),
  changePassword:(data: any) => api.put('/api/auth/change-password', data),
};

// ─── Players ─────────────────────────────────────────────────────────────────
export const playersAPI = {
  // Create a ghost player (captain adds by name + phone)
  createPlayer: (data: { name: string; phone: string; player_role?: string }) =>
    api.post('/api/players/', data),
  // Search by name or phone for team-building UI
  searchPlayers: (q: string, includeGhosts = true) =>
    api.get('/api/players/search', { params: { q, include_ghosts: includeGhosts } }),
  getPlayer:      (id: number) => api.get(`/api/players/${id}`),
  getPlayerStats: (id: number) => api.get(`/api/players/${id}/stats`),
  getPlayerHistory: (id: number) => api.get(`/api/players/${id}/history`),
  getRankings:    (limit?: number) => api.get('/api/players/ranking', { params: { limit } }),
};

// ─── Teams ───────────────────────────────────────────────────────────────────
export const teamsAPI = {
  createTeam: (data: any) => api.post('/api/teams/', data),
  listTeams:  () => api.get('/api/teams/'),
  // Returns teams created by current user + can_create_match hint
  myTeams:    () => api.get('/api/teams/mine'),
  getTeam:    (id: number) => api.get(`/api/teams/${id}`),
  // Accepts { player_id } or { phone, name } (creates ghost player)
  addPlayer:  (teamId: number, data: any) => api.post(`/api/teams/${teamId}/players`, data),
  setCaptain: (teamId: number, data: { captain_id: number; vice_captain_id?: number }) =>
    api.put(`/api/teams/${teamId}/captain`, data),
  getAnalytics: (teamId: number) => api.get(`/api/teams/${teamId}/analytics`),
};

// ─── Matches ─────────────────────────────────────────────────────────────────
export const matchesAPI = {
  // Lifecycle
  createMatch:        (data: any) => api.post('/api/matches/', data),
  startMatch:         (id: number) => api.post(`/api/matches/${id}/start`),
  setToss:            (matchId: number, data: any) => api.post(`/api/matches/${matchId}/toss`, data),
  startSecondInnings: (id: number) => api.post(`/api/matches/${id}/start-innings-2`),
  completeMatch:      (id: number, resultText: string, winnerId?: number, momId?: number) =>
    api.post(`/api/matches/${id}/complete`, null, {
      params: { result_text: resultText, winner_id: winnerId, man_of_match_id: momId }
    }),

  // Scoring
  recordBall:  (matchId: number, data: any) => api.post(`/api/matches/${matchId}/balls`, data),
  undoLastBall:(matchId: number) => api.delete(`/api/matches/${matchId}/balls/last`),
  
  // Data Retrieval
  listMatches: (status?: string) => api.get('/api/matches/', { params: { status_filter: status } }),
  getMatch:    (id: number, config?: object) => api.get(`/api/matches/${id}`, config),
  getScorecard:(id: number) => api.get(`/api/matches/${id}/scorecard`),
  getHighlights:(id: number) => api.get(`/api/matches/${id}/highlights`),
  getTimeline: (id: number) => api.get(`/api/matches/${id}/timeline`),

  // Squad management
  setSquad:    (matchId: number, data: { team_id: number; player_ids: number[] }) =>
    api.post(`/api/matches/${matchId}/squad`, data),
  getSquad:    (matchId: number, config?: object) => api.get(`/api/matches/${matchId}/squad`, config),
  
  // Match management
  deleteMatch: (matchId: number) => api.delete(`/api/matches/${matchId}`),
  abandonMatch: (matchId: number) => api.post(`/api/matches/${matchId}/abandon`),
};

// ─── Tournaments ─────────────────────────────────────────────────────────────
export const tournamentsAPI = {
  createTournament: (data: any) => api.post('/api/tournaments/', data),
  listTournaments:  () => api.get('/api/tournaments/'),
  getTournament:    (id: number) => api.get(`/api/tournaments/${id}`),
  addTeam:          (tournamentId: number, teamId: number) =>
    api.post(`/api/tournaments/${tournamentId}/teams`, { team_id: teamId }),
  getFixtures:      (id: number) => api.get(`/api/tournaments/${id}/fixtures`),
  getPointsTable:   (id: number) => api.get(`/api/tournaments/${id}/points_table`),
  getLeaderboards:  (id: number) => api.get(`/api/tournaments/${id}/leaderboards`),
  generateFixtures: (id: number) => api.post(`/api/tournaments/${id}/generate_fixtures`),
};

// ─── Analytics ───────────────────────────────────────────────────────────────
export const analyticsAPI = {
  getPlayerAnalytics:  (id: number) => api.get(`/api/analytics/player/${id}`),
  getWinProbability:   (matchId: number) => api.get(`/api/analytics/match/${matchId}/win_probability`),
  getPhaseAnalysis:    (matchId: number, inning?: number) =>
    api.get(`/api/analytics/match/${matchId}/phase`, { params: { inning } }),
  getPartnerships:     (matchId: number, inning?: number) =>
    api.get(`/api/analytics/match/${matchId}/partnerships`, { params: { inning } }),
  getCaptainAssistant: (matchId: number, batsmanId: number) =>
    api.get(`/api/analytics/match/${matchId}/captain_assistant`, { params: { batsman_id: batsmanId } }),
  getTeamAnalytics:    (teamId: number) => api.get(`/api/analytics/team/${teamId}`),
};

// ─── Admin ───────────────────────────────────────────────────────────────────
export const adminAPI = {
  getStats:    () => api.get('/api/admin/stats'),
  getUsers:    () => api.get('/api/admin/users'),
  toggleUser:  (userId: number) => api.put(`/api/admin/users/${userId}/toggle`),
};
