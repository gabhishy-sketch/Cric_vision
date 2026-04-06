'use client';
import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft, Play, Eye, Settings, Edit2 } from 'lucide-react';
import { matchesAPI } from '@/services/api';
import { MatchCardMenu } from '@/components/matches/widgets/MatchCardMenu';
import { MatchControlsDialog } from '@/components/matches/dialogs/MatchControlsDialog';

export default function MatchOverviewPage() {
  const params = useParams();
  const router = useRouter();
  const matchId = Number(params.id);

  const [match, setMatch] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [showControls, setShowControls] = useState(false);

  const fetchMatch = async () => {
    try {
      const res = await matchesAPI.getMatch(matchId);
      setMatch(res.data);
    } catch (e) {
      console.error("Failed to load match", e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchMatch();
  }, [matchId]);

  useEffect(() => {
    if (match && match.match_state === "scheduled" && match.permissions?.is_owner) {
      router.replace(`/matches/${matchId}/toss`);
    }
  }, [match, matchId, router]);

  if (loading) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"/>
      </div>
    );
  }

  if (!match) {
    return (
      <div className="min-h-screen pt-20 flex flex-col items-center justify-center text-gray-400">
        <p>Match not found.</p>
        <Link href="/matches" className="text-brand-400 mt-4 hover:underline">Back to matches</Link>
      </div>
    );
  }

  // Use match_state (backend's MatchState enum) — NOT match.status
  const state = match.match_state || 'scheduled';
  const isLive = ['innings_1', 'innings_2', 'innings_break', 'toss_pending'].includes(state);
  const isCompleted = ['completed', 'abandoned'].includes(state);

  return (
    <div className="min-h-screen pt-20 px-4 max-w-4xl mx-auto pb-10">
      {/* Header and Back navigation */}
      <div className="flex items-center justify-between mb-6">
        <div className="flex items-center gap-4">
          <Link href="/matches" className="p-2 bg-dark-card border border-dark-border rounded-xl hover:bg-white/5 transition">
            <ChevronLeft className="w-5 h-5 text-gray-400" />
          </Link>
          <div>
            <h1 className="text-xl font-bold font-heading text-white">Match Overview</h1>
            <p className="text-sm text-gray-500">{match.venue || match.city || 'Unknown Venue'}</p>
          </div>
        </div>
        
        <div className="flex items-center gap-2">
          {isLive && match?.permissions?.can_score && (
            <button 
              onClick={() => setShowControls(true)}
              className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl transition tooltip-trigger"
              title="Match Controls"
            >
              <Settings className="w-5 h-5" />
            </button>
          )}
          {match?.permissions?.can_edit && (
            <Link href={`/matches/${matchId}/edit`} className="p-2 bg-gray-800 hover:bg-gray-700 text-gray-300 rounded-xl transition tooltip-trigger" title="Edit Match">
              <Edit2 className="w-5 h-5" />
            </Link>
          )}
          <MatchCardMenu match={match} onActionComplete={fetchMatch} />
        </div>
      </div>

      {/* Main Score & Teams Card */}
      <div className="glass-card border border-dark-border rounded-2xl overflow-hidden mb-8 relative">
        <div className="p-6">
          <div className="flex justify-between items-center mb-6">
            <span className={`px-3 py-1 text-xs font-bold rounded-full ${
              isLive ? 'bg-red-500/20 text-red-500 border border-red-500/30' : 
              isCompleted ? 'bg-gray-500/20 text-gray-400 border border-gray-500/30' :
              'bg-gold-500/20 text-gold-400 border border-gold-500/30'
            }`}>
              {match.status?.toUpperCase() || 'SCHEDULED'}
            </span>
            <span className="text-gray-400 font-medium">{match.match_type} • {match.overs} Overs</span>
          </div>

          <div className="flex items-center justify-between">
            <div className="text-center flex-1">
              <div className="w-16 h-16 bg-brand-500/20 rounded-full flex items-center justify-center mx-auto mb-3 shadow-[0_0_15px_rgba(255,51,102,0.2)]">
                <span className="text-brand-400 font-bold text-xl">{match.team_a?.name?.[0]}</span>
              </div>
              <h3 className="font-bold text-white text-lg">{match.team_a?.name}</h3>
            </div>
            
            <div className="px-4 text-center">
              <div className="text-gray-600 font-black text-2xl italic">VS</div>
            </div>

            <div className="text-center flex-1">
              <div className="w-16 h-16 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto mb-3 shadow-[0_0_15px_rgba(168,85,247,0.2)]">
                <span className="text-purple-400 font-bold text-xl">{match.team_b?.name?.[0]}</span>
              </div>
              <h3 className="font-bold text-white text-lg">{match.team_b?.name}</h3>
            </div>
          </div>
          
          {match.result && (
            <div className="mt-6 pt-4 border-t border-dark-border text-center">
              <p className="text-brand-400 font-bold text-sm tracking-wide">{match.result}</p>
            </div>
          )}
        </div>
      </div>

      {/* Action Navigation */}
      {match.match_state === "scheduled" || match.match_state === "toss_pending" ? (
        <div className="text-center mt-10 text-gray-400">
            Complete Toss First
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        {match?.permissions?.can_score && (
          <Link 
            href={`/matches/${matchId}/score`} 
            className="group block p-5 glass-card border border-dark-border hover:border-brand-500/50 rounded-2xl transition"
          >
            <div className="flex items-center justify-between mb-2">
              <div className="w-10 h-10 bg-brand-500/20 rounded-full flex items-center justify-center group-hover:bg-brand-500 transition">
                 <Play className="w-5 h-5 text-brand-400 group-hover:text-white" />
              </div>
            </div>
            <h3 className="text-lg font-bold text-white mb-1">Scoring Console</h3>
            <p className="text-sm text-gray-500">Record balls, update score, and manage match state.</p>
          </Link>
        )}

        <Link 
          href={`/matches/${matchId}/scorecard`} 
          className="group block p-5 glass-card border border-dark-border hover:border-blue-500/50 rounded-2xl transition"
        >
          <div className="flex items-center justify-between mb-2">
            <div className="w-10 h-10 bg-blue-500/20 rounded-full flex items-center justify-center group-hover:bg-blue-500 transition">
               <Eye className="w-5 h-5 text-blue-400 group-hover:text-white" />
            </div>
          </div>
          <h3 className="text-lg font-bold text-white mb-1">Full Scorecard</h3>
          <p className="text-sm text-gray-500">View detailed innings breakdown, batting & bowling stats.</p>
        </Link>
      </div>
      )}

      {showControls && (
        <MatchControlsDialog 
          match={match} 
          onClose={() => setShowControls(false)} 
          onRefresh={fetchMatch} 
        />
      )}

    </div>
  );
}