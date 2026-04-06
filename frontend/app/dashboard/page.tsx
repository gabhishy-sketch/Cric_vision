'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Activity, Trophy, Users, Swords, TrendingUp, Plus, ChevronRight, Zap } from 'lucide-react';
import { matchesAPI, tournamentsAPI, playersAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';

const itemVariants = {
  hidden: { opacity: 0, y: 20 },
  visible: { opacity: 1, y: 0 },
};

export default function DashboardPage() {
  const { user } = useAuthStore();
  const [liveMatches, setLiveMatches] = useState<any[]>([]);
  const [recentMatches, setRecentMatches] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [rankings, setRankings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [live, recent, tours, ranks] = await Promise.all([
          matchesAPI.listMatches('live'),
          matchesAPI.listMatches('completed'),
          tournamentsAPI.listTournaments(),
          playersAPI.getRankings(5),
        ]);
        setLiveMatches(live.data.slice(0, 3));
        setRecentMatches(recent.data.slice(0, 4));
        setTournaments(tours.data.slice(0, 3));
        setRankings(ranks.data);
      } catch (_) {}
      setLoading(false);
    }
    load();
  }, []);

  const quickActions = [
    { href: '/matches/new', icon: Swords, label: 'New Match', color: 'bg-brand-500/20 text-brand-400 border-brand-500/30' },
    { href: '/teams', icon: Users, label: 'My Teams', color: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
    { href: '/tournaments/new', icon: Trophy, label: 'Tournament', color: 'bg-gold-500/20 text-gold-400 border-gold-500/30' },
    { href: '/analytics', icon: TrendingUp, label: 'Analytics', color: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  ];

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      {/* Header */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <h1 className="text-3xl font-black text-white">
          Welcome back, <span className="gradient-text">{user?.full_name || user?.username}</span> 🏏
        </h1>
        <p className="text-gray-500 mt-1">Here's what's happening in your cricket world today.</p>
      </motion.div>

      {/* Quick Actions */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mb-8">
        {quickActions.map(({ href, icon: Icon, label, color }, i) => (
          <motion.div
            key={href}
            variants={itemVariants}
            initial="hidden"
            animate="visible"
            transition={{ delay: i * 0.08 }}
          >
            <Link href={href} className={`flex items-center gap-3 p-4 glass-card border ${color} rounded-xl hover:scale-105 transition-all duration-200 stat-card`}>
              <Icon className="w-5 h-5" />
              <span className="font-medium text-sm text-white">{label}</span>
            </Link>
          </motion.div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Live Matches */}
        <div className="lg:col-span-2 space-y-6">
          {liveMatches.length > 0 && (
            <div className="glass-card p-6 border border-dark-border">
              <div className="flex items-center justify-between mb-4">
                <div className="flex items-center gap-2">
                  <span className="live-pulse text-red-400 text-sm font-bold">LIVE</span>
                </div>
                <Link href="/matches?status=live" className="text-brand-400 text-sm flex items-center gap-1 hover:gap-2 transition-all">
                  View all <ChevronRight className="w-3.5 h-3.5" />
                </Link>
              </div>
              {liveMatches.map((m: any) => (
                <Link key={m.id} href={`/matches/${m.id}`} className="block p-4 bg-dark-muted rounded-xl border border-red-500/20 hover:border-red-500/40 transition mb-3 last:mb-0">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-bold text-white text-sm">{m.team_a?.name} vs {m.team_b?.name}</p>
                      <p className="text-gray-500 text-xs mt-0.5">{m.venue} • {m.overs} overs</p>
                    </div>
                    <div className="text-brand-400 text-sm font-bold">LIVE →</div>
                  </div>
                </Link>
              ))}
            </div>
          )}

          {/* Recent Matches */}
          <div className="glass-card p-6 border border-dark-border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Activity className="w-4 h-4 text-brand-400" /> Recent Matches
              </h2>
              <Link href="/matches" className="text-brand-400 text-sm flex items-center gap-1 hover:gap-2 transition-all">
                View all <ChevronRight className="w-3.5 h-3.5" />
              </Link>
            </div>
            {loading ? (
              <div className="space-y-3">
                {[1,2,3].map(i => <div key={i} className="skeleton h-16 w-full" />)}
              </div>
            ) : recentMatches.length === 0 ? (
              <div className="text-center py-8 text-gray-500">
                <Swords className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No matches yet. <Link href="/matches/new" className="text-brand-400">Create one →</Link></p>
              </div>
            ) : (
              recentMatches.map((m: any) => (
                <Link key={m.id} href={`/matches/${m.id}`} className="block p-4 rounded-xl border border-dark-border hover:border-brand-500/30 hover:bg-brand-500/5 transition mb-2 last:mb-0">
                  <div className="flex justify-between items-center">
                    <div>
                      <p className="font-semibold text-white text-sm">{m.team_a?.name} vs {m.team_b?.name}</p>
                      <p className="text-gray-500 text-xs mt-0.5">
                        {m.venue || 'TBD'} • {m.date ? new Date(m.date).toLocaleDateString() : ''}
                      </p>
                    </div>
                    <div className={`text-xs font-medium px-2 py-1 rounded-lg ${
                      m.status === 'live' ? 'bg-red-500/20 text-red-400' :
                      m.status === 'completed' ? 'bg-gray-500/20 text-gray-400' :
                      'bg-gold-500/20 text-gold-400'
                    }`}>
                      {m.status?.toUpperCase()}
                    </div>
                  </div>
                  {m.result && <p className="text-brand-400 text-xs mt-1 font-medium">{m.result}</p>}
                </Link>
              ))
            )}
          </div>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Top Players */}
          <div className="glass-card p-6 border border-dark-border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-gold-400" /> Top Ranked
              </h2>
              <Link href="/players" className="text-brand-400 text-xs">View all</Link>
            </div>
            {loading ? (
              <div className="space-y-3">{[1,2,3,4,5].map(i => <div key={i} className="skeleton h-10 w-full" />)}</div>
            ) : (
              rankings.map((p: any, i: number) => (
                <Link key={p.player_id} href={`/players/${p.player_id}`} className="flex items-center gap-3 py-2.5 border-b border-dark-border last:border-0 hover:text-brand-400 transition group">
                  <span className={`w-6 h-6 text-xs font-bold flex items-center justify-center rounded-full ${
                    i === 0 ? 'bg-gold-500/20 text-gold-400' :
                    i === 1 ? 'bg-gray-400/20 text-gray-300' :
                    i === 2 ? 'bg-amber-700/20 text-amber-600' :
                    'bg-dark-muted text-gray-500'
                  }`}>
                    {i + 1}
                  </span>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-white group-hover:text-brand-400 transition truncate">{p.name}</p>
                    <p className="text-xs text-gray-500">{p.classification}</p>
                  </div>
                  <span className="text-xs text-brand-400 font-bold">{p.rank_score}</span>
                </Link>
              ))
            )}
          </div>

          {/* Tournaments */}
          <div className="glass-card p-6 border border-dark-border">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-4 h-4 text-gold-400" /> Tournaments
              </h2>
              <Link href="/tournaments" className="text-brand-400 text-xs">View all</Link>
            </div>
            {tournaments.map((t: any) => (
              <Link key={t.id} href={`/tournaments/${t.id}`} className="block p-3 rounded-xl border border-dark-border hover:border-gold-500/30 hover:bg-gold-500/5 transition mb-2 last:mb-0">
                <p className="font-medium text-sm text-white truncate">{t.name}</p>
                <p className="text-xs text-gray-500 mt-0.5">{t.format?.toUpperCase()} • {t.venue || 'TBD'}</p>
              </Link>
            ))}
            <Link href="/tournaments/new" className="mt-2 flex items-center gap-2 text-sm text-brand-400 hover:text-brand-300 transition">
              <Plus className="w-4 h-4" /> Create tournament
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
