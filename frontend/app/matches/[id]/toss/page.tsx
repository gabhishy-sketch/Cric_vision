'use client';

import React, { useState, useEffect } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { matchesAPI } from '@/services/api';
import { matchService } from '@/services/api/matchService';

export default function TossPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = Number(params.id);

  const [match, setMatch] = useState<any>(null);
  const [pageLoading, setPageLoading] = useState(true);
  const [loading, setLoading] = useState(false);
  const [selectedTeamId, setSelectedTeamId] = useState<number | null>(null);
  const [decision, setDecision] = useState<'bat' | 'bowl' | null>(null);

  useEffect(() => {
    const fetchMatch = async () => {
      try {
        const res = await matchesAPI.getMatch(matchId);
        setMatch(res.data);
      } catch (err) {
        console.error("Failed to fetch match:", err);
      } finally {
        setPageLoading(false);
      }
    };
    fetchMatch();
  }, [matchId]);

  if (pageLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center pt-20">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-screen pt-20 text-center text-gray-400 flex flex-col items-center gap-4">
        <p>Match not found.</p>
        <Link href="/matches" className="text-brand-500 hover:underline">Return to Matches</Link>
      </div>
    );
  }

  if (match.permissions?.is_owner !== true) {
    return (
      <div className="min-h-screen pt-20 text-center flex flex-col items-center gap-4">
        <p className="text-red-500 font-bold text-lg">You are not authorized to conduct toss</p>
        <Link href={`/matches/${matchId}`} className="text-brand-500 hover:underline">Return to Match</Link>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (!selectedTeamId || !decision) return;

    try {
      setLoading(true);

      await matchService.conductToss(matchId, {
        toss_winner_id: selectedTeamId,
        decision: decision
      });

      router.push(`/matches/${matchId}`);
    } catch (err: any) {
      console.error(err);
      alert("Failed to conduct toss");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen pt-24 px-4 max-w-lg mx-auto pb-10">
      <h1 className="text-3xl font-bold font-heading text-white text-center mb-8">Conduct Toss</h1>

      <div className="bg-gray-900 border border-dark-border rounded-xl p-6 shadow-2xl space-y-8">
        
        {/* Match Teams */}
        <div>
          <h2 className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-4 text-center">Who won the toss?</h2>
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => setSelectedTeamId(match.team_a?.id)}
              className={`p-4 rounded-xl border font-bold transition flex flex-col items-center justify-center gap-2 ${
                selectedTeamId === match.team_a?.id
                  ? 'bg-brand-500/20 border-brand-500 text-white'
                  : 'bg-gray-800 border-dark-border text-gray-400 hover:border-gray-500 hover:text-gray-300'
              }`}
            >
              {match.team_a?.name || "Team A"}
            </button>
            <button
              onClick={() => setSelectedTeamId(match.team_b?.id)}
              className={`p-4 rounded-xl border font-bold transition flex flex-col items-center justify-center gap-2 ${
                selectedTeamId === match.team_b?.id
                  ? 'bg-brand-500/20 border-brand-500 text-white'
                  : 'bg-gray-800 border-dark-border text-gray-400 hover:border-gray-500 hover:text-gray-300'
              }`}
            >
              {match.team_b?.name || "Team B"}
            </button>
          </div>
        </div>

        {/* Toss Decision */}
        {selectedTeamId && (
          <div className="animate-in fade-in slide-in-from-bottom-2 duration-300">
            <h2 className="text-gray-400 text-sm font-bold uppercase tracking-wider mb-4 text-center">Decision</h2>
            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => setDecision('bat')}
                className={`p-4 rounded-xl border font-bold transition ${
                  decision === 'bat'
                    ? 'bg-blue-500/20 border-blue-500 text-white'
                    : 'bg-gray-800 border-dark-border text-gray-400 hover:border-gray-500 hover:text-gray-300'
                }`}
              >
                Bat
              </button>
              <button
                onClick={() => setDecision('bowl')}
                className={`p-4 rounded-xl border font-bold transition ${
                  decision === 'bowl'
                    ? 'bg-orange-500/20 border-orange-500 text-white'
                    : 'bg-gray-800 border-dark-border text-gray-400 hover:border-gray-500 hover:text-gray-300'
                }`}
              >
                Bowl
              </button>
            </div>
          </div>
        )}

        {/* Submit */}
        <button
          onClick={handleSubmit}
          disabled={!selectedTeamId || !decision || loading}
          className="w-full py-4 rounded-xl font-bold bg-brand-500 hover:bg-brand-600 text-white transition disabled:opacity-50 disabled:cursor-not-allowed mt-8"
        >
          {loading ? 'Submitting...' : 'Submit Toss'}
        </button>

      </div>
    </div>
  );
}
