import { useState } from 'react';
import { motion } from 'framer-motion';
import { matchesAPI } from '@/services/api';

interface TossSelectorProps {
  matchId: number;
  teamA: any;
  teamB: any;
  onComplete: () => void;
}

export function TossSelector({ matchId, teamA, teamB, onComplete }: TossSelectorProps) {
  const [winnerTeamId, setWinnerTeamId] = useState<number | null>(null);
  const [decision, setDecision] = useState<'bat' | 'bowl' | null>(null);
  const [loading, setLoading] = useState(false);

  const handleToss = async () => {
    if (!winnerTeamId || !decision) return;
    setLoading(true);
    try {
      await matchesAPI.setToss(matchId, {
        winner_team_id: winnerTeamId,
        decision: decision
      });
      onComplete();
    } catch (err) {
      console.error(err);
      alert('Failed to save toss result.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="glass-card border border-dark-border p-6 rounded-2xl mb-6">
      <h2 className="text-xl font-black text-white mb-4">Toss Details</h2>
      
      <div className="mb-6">
        <label className="block text-sm font-medium text-gray-400 mb-2">Who won the toss?</label>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setWinnerTeamId(teamA?.id)}
            className={`p-3 rounded-xl border font-bold transition ${
              winnerTeamId === teamA?.id ? 'bg-brand-500 border-brand-400 text-white' : 'bg-dark-card border-dark-border text-gray-300 hover:border-gray-500'
            }`}
          >
            {teamA?.name}
          </button>
          <button
            onClick={() => setWinnerTeamId(teamB?.id)}
            className={`p-3 rounded-xl border font-bold transition ${
              winnerTeamId === teamB?.id ? 'bg-brand-500 border-brand-400 text-white' : 'bg-dark-card border-dark-border text-gray-300 hover:border-gray-500'
            }`}
          >
            {teamB?.name}
          </button>
        </div>
      </div>

      <div className="mb-8">
        <label className="block text-sm font-medium text-gray-400 mb-2">Decision</label>
        <div className="grid grid-cols-2 gap-3">
          <button
            onClick={() => setDecision('bat')}
            className={`p-3 rounded-xl border font-bold transition ${
              decision === 'bat' ? 'bg-gold-500 border-gold-400 text-white' : 'bg-dark-card border-dark-border text-gray-300 hover:border-gray-500'
            }`}
          >
            Bat First
          </button>
          <button
            onClick={() => setDecision('bowl')}
            className={`p-3 rounded-xl border font-bold transition ${
              decision === 'bowl' ? 'bg-red-500 border-red-400 text-white' : 'bg-dark-card border-dark-border text-gray-300 hover:border-gray-500'
            }`}
          >
            Bowl First
          </button>
        </div>
      </div>

      <button
        onClick={handleToss}
        disabled={!winnerTeamId || !decision || loading}
        className="w-full p-4 rounded-xl bg-brand-500 hover:bg-brand-600 text-white font-black text-lg disabled:opacity-50 disabled:cursor-not-allowed transition"
      >
        {loading ? 'Saving...' : 'Start 1st Innings 🏏'}
      </button>
    </div>
  );
}
