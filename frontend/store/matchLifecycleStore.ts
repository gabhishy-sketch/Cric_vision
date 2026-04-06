import { create } from 'zustand';

interface MatchLifecycleState {
  status: string | null;
  pauseReason: string | null;
  isPaused: boolean;
  isAbandoned: boolean;
  setMatchState: (status: string, pauseReason?: string | null) => void;
}

export const useMatchLifecycleStore = create<MatchLifecycleState>((set) => ({
  status: null,
  pauseReason: null,
  isPaused: false,
  isAbandoned: false,
  
  setMatchState: (status: string, pauseReason: string | null = null) => set({
    status,
    pauseReason,
    isPaused: status.toLowerCase() === 'paused',
    isAbandoned: status.toLowerCase() === 'abandoned',
  }),
}));
