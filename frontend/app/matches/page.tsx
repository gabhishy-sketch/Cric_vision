'use client';
import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Plus, Swords, Search, Filter, X, Play, Eye } from 'lucide-react';
import { matchesAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';
import { MatchCardMenu } from '@/components/matches/widgets/MatchCardMenu';

export default function MatchesPage() {
  const router = useRouter();
  const { isAuthenticated } = useAuthStore();
  const [matches, setMatches] = useState<any[]>([]);
  const [filter, setFilter] = useState('all');
  const [loading, setLoading] = useState(true);
  const [selectedLiveMatch, setSelectedLiveMatch] = useState<any>(null);

  useEffect(() => {
    async function load() {
      try {
        const status = filter === 'all' ? undefined : filter;
        const res = await matchesAPI.listMatches(status);
        setMatches(res.data);
      } catch (_) {}
      setLoading(false);
    }
    load();
  }, [filter]);

  const statusConfig: Record<string, { color: string; label: string }> = {
    live: { color: 'bg-red-500/20 text-red-400 border-red-500/30', label: '🔴 LIVE' },
    scheduled: { color: 'bg-gold-500/20 text-gold-400 border-gold-500/30', label: '⏰ SCHEDULED' },
    completed: { color: 'bg-gray-500/20 text-gray-400 border-gray-500/30', label: '✅ COMPLETED' },
  };

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-2">
            <Swords className="w-7 h-7 text-brand-400" /> Matches
          </h1>
          <p className="text-gray-500 mt-1">Live scores, recent results, and upcoming fixtures</p>
        </div>
        {isAuthenticated && (
          <Link href="/matches/new" className="flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-medium transition btn-glow text-sm">
            <Plus className="w-4 h-4" /> New Match
          </Link>
        )}
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 mb-6">
        {['all', 'live', 'scheduled', 'completed'].map((f) => (
          <button
            key={f}
            onClick={() => { setFilter(f); setLoading(true); }}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              filter === f
                ? 'bg-brand-500 text-white'
                : 'bg-dark-card border border-dark-border text-gray-400 hover:text-white'
            }`}
          >
            {f.charAt(0).toUpperCase() + f.slice(1)}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1,2,3,4,5,6].map(i => <div key={i} className="skeleton h-32 rounded-xl" />)}
        </div>
      ) : matches.length === 0 ? (
        <div className="text-center py-20 glass-card border border-dark-border rounded-2xl">
          <Swords className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 text-lg font-medium">No matches found</p>
          <p className="text-gray-600 text-sm mt-1">
            {isAuthenticated
              ? <Link href="/matches/new" className="text-brand-400">Create a new match →</Link>
              : 'Login to create matches'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {matches.map((m: any, i) => {
            const sc = statusConfig[m.status] || statusConfig.scheduled;
            return (
              <motion.div
                key={m.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <div
                  onClick={() => {
                    if (m.status === 'live' || ['innings_1', 'innings_2'].includes(m.match_state)) {
                      setSelectedLiveMatch(m);
                    } else {
                      router.push(`/matches/${m.id}`);
                    }
                  }}
                  className="block glass-card border border-dark-border hover:border-brand-500/30 p-5 rounded-xl stat-card cursor-pointer"
                >
                  <div className="flex items-center justify-between mb-3 relative">
                    <span className={`text-xs font-bold px-2.5 py-1 rounded-full border ${sc.color}`}>{sc.label}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-gray-500 text-xs">{m.overs} overs</span>
                      <div onClick={(e) => e.stopPropagation()}>
                        <MatchCardMenu 
                          match={m} 
                          onActionComplete={() => {
                            setLoading(true);
                            const status = filter === 'all' ? undefined : filter;
                            matchesAPI.listMatches(status).then(res => { setMatches(res.data); setLoading(false); }).catch(() => setLoading(false));
                          }} 
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="text-center flex-1">
                      <div className="w-10 h-10 bg-brand-500/20 rounded-full flex items-center justify-center mx-auto mb-2">
                        <span className="text-brand-400 font-bold text-sm">{m.team_a?.name?.[0]}</span>
                      </div>
                      <p className="font-bold text-white text-sm">{m.team_a?.name}</p>
                    </div>
                    <div className="text-gray-500 font-black text-lg mx-4">VS</div>
                    <div className="text-center flex-1">
                      <div className="w-10 h-10 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto mb-2">
                        <span className="text-purple-400 font-bold text-sm">{m.team_b?.name?.[0]}</span>
                      </div>
                      <p className="font-bold text-white text-sm">{m.team_b?.name}</p>
                    </div>
                  </div>
                  {m.result && (
                    <div className="mt-3 pt-3 border-t border-dark-border text-xs text-brand-400 font-medium text-center">{m.result}</div>
                  )}
                  <div className="mt-2 text-xs text-gray-500 text-center">
                    {m.venue} {m.date ? `• ${new Date(m.date).toLocaleDateString()}` : ''}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Live Match Options Modal */}
      <AnimatePresence>
        {selectedLiveMatch && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="absolute inset-0 bg-black/60 backdrop-blur-sm"
              onClick={() => setSelectedLiveMatch(null)}
            />
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 20 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 20 }}
              className="relative w-full max-w-md glass-card border border-dark-border rounded-2xl overflow-hidden"
            >
              <div className="p-6 border-b border-dark-border bg-dark-bg/50">
                <div className="flex items-center justify-between mb-2">
                  <h3 className="text-xl font-black text-white">Live Match Actions</h3>
                  <button
                    onClick={() => setSelectedLiveMatch(null)}
                    className="p-1 text-gray-400 hover:text-white hover:bg-white/10 rounded-lg transition"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
                <p className="text-sm text-gray-400">
                  {selectedLiveMatch.team_a?.name} vs {selectedLiveMatch.team_b?.name}
                </p>
              </div>

              <div className="p-3">
                <button
                  onClick={() => router.push(`/matches/${selectedLiveMatch.id}/score`)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl hover:bg-white/5 transition group"
                >
                  <div className="w-10 h-10 rounded-full bg-brand-500/20 flex items-center justify-center group-hover:scale-110 transition shrink-0">
                    <Play className="w-5 h-5 text-brand-400" />
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-white mb-0.5">Resume Scoring</div>
                    <div className="text-sm text-gray-400 block line-clamp-1">Open the scoring dashboard to record balls</div>
                  </div>
                </button>

                <button
                  onClick={() => router.push(`/matches/${selectedLiveMatch.id}/scorecard`)}
                  className="w-full flex items-center gap-4 p-4 rounded-xl hover:bg-white/5 transition group"
                >
                  <div className="w-10 h-10 rounded-full bg-blue-500/20 flex items-center justify-center group-hover:scale-110 transition shrink-0">
                    <Eye className="w-5 h-5 text-blue-400" />
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-white mb-0.5">View Scorecard</div>
                    <div className="text-sm text-gray-400 block line-clamp-1">See full match details and stats</div>
                  </div>
                </button>

                <button
                  onClick={() => {
                    alert('Streaming feature coming soon!');
                    setSelectedLiveMatch(null);
                  }}
                  className="w-full flex items-center gap-4 p-4 rounded-xl hover:bg-white/5 transition group"
                >
                  <div className="w-10 h-10 rounded-full bg-green-500/20 flex items-center justify-center group-hover:scale-110 transition shrink-0">
                    <div className="w-2.5 h-2.5 rounded-full bg-green-400 animate-pulse" />
                  </div>
                  <div className="text-left">
                    <div className="font-bold text-white mb-0.5">Start Streaming</div>
                    <div className="text-sm text-gray-400 block line-clamp-1">Broadcast this match live</div>
                  </div>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
