'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { ChevronLeft, Users, Shield, TrendingUp, BarChart3 } from 'lucide-react';
import { teamsAPI, analyticsAPI } from '@/services/api';

const ROLE_COLORS: Record<string, string> = {
  batsman: 'bg-blue-500/20 text-blue-400',
  bowler: 'bg-red-500/20 text-red-400',
  all_rounder: 'bg-purple-500/20 text-purple-400',
  wicket_keeper: 'bg-gold-500/20 text-gold-400',
};

export default function TeamDetailPage() {
  const params = useParams();
  const teamId = Number(params.id);
  const [team, setTeam] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [activeTab, setActiveTab] = useState<'squad' | 'analytics'>('squad');

  useEffect(() => {
    Promise.all([
      teamsAPI.getTeam(teamId),
      teamsAPI.getAnalytics(teamId).catch(() => ({ data: null })),
    ]).then(([t, a]) => {
      setTeam(t.data);
      setAnalytics(a.data);
    }).catch(() => {});
  }, [teamId]);

  if (!team) return (
    <div className="min-h-screen pt-20 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen pt-20 px-4 max-w-4xl mx-auto pb-10">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/teams" className="text-gray-500 hover:text-white transition">
          <ChevronLeft className="w-5 h-5" />
        </Link>
      </div>

      {/* Team Hero */}
      <div className="glass-card border border-dark-border p-6 rounded-2xl mb-6">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-blue-500/30 to-cyan-500/20 flex items-center justify-center text-4xl font-black text-blue-400">
            {team.name?.[0]}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-black text-white">{team.name}</h1>
            {team.city && <p className="text-gray-500 text-sm mt-1">📍 {team.city}</p>}
            {team.home_ground && <p className="text-gray-500 text-sm">🏟️ {team.home_ground}</p>}
            {team.founded_year && <p className="text-gray-500 text-sm">📅 Est. {team.founded_year}</p>}
          </div>
          <div className="text-right space-y-1">
            {analytics?.win_rate !== undefined && (
              <div>
                <div className="text-2xl font-black text-brand-400">{analytics.win_rate}%</div>
                <div className="text-xs text-gray-500">Win Rate</div>
              </div>
            )}
          </div>
        </div>

        {/* Captaincy */}
        {(team.captain || team.vice_captain) && (
          <div className="flex gap-4 mt-4 pt-4 border-t border-dark-border">
            {team.captain && (
              <div className="flex items-center gap-2 text-sm">
                <Shield className="w-4 h-4 text-gold-400" />
                <span className="text-gray-400">Captain:</span>
                <span className="text-white font-medium">{team.captain.name}</span>
              </div>
            )}
            {team.vice_captain && (
              <div className="flex items-center gap-2 text-sm">
                <Shield className="w-4 h-4 text-gray-400" />
                <span className="text-gray-400">VC:</span>
                <span className="text-white font-medium">{team.vice_captain.name}</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {(['squad', 'analytics'] as const).map(tab => (
          <button
            key={tab}
            onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition capitalize ${
              activeTab === tab ? 'bg-blue-600 text-white' : 'bg-dark-card border border-dark-border text-gray-400 hover:text-white'
            }`}
          >
            {tab === 'squad' ? '👥 Squad' : '📊 Analytics'}
          </button>
        ))}
      </div>

      {/* Squad */}
      {activeTab === 'squad' && (
        <div className="space-y-3">
          {(!team.players || team.players.length === 0) ? (
            <div className="text-center py-10 text-gray-500 glass-card border border-dark-border rounded-xl">
              <Users className="w-8 h-8 mx-auto mb-2 opacity-40" />
              <p>No players in squad yet</p>
            </div>
          ) : (
            team.players.map((p: any, i: number) => (
              <motion.div
                key={p.id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <Link href={`/players/${p.id}`} className="flex items-center gap-4 p-4 glass-card border border-dark-border hover:border-blue-500/30 rounded-xl">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-500/20 to-purple-500/20 flex items-center justify-center text-brand-400 font-bold">
                    {p.name?.[0]}
                  </div>
                  <div className="flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-white">{p.name}</span>
                      {p.is_captain && <span className="text-xs text-gold-400 font-bold">(C)</span>}
                      {p.is_vice_captain && <span className="text-xs text-gray-400">(VC)</span>}
                    </div>
                    <div className="flex gap-2 mt-1">
                      {p.player_role && (
                        <span className={`text-xs px-2 py-0.5 rounded capitalize ${ROLE_COLORS[p.player_role] || 'bg-gray-500/20 text-gray-400'}`}>
                          {p.player_role.replace('_', ' ')}
                        </span>
                      )}
                      {p.city && <span className="text-xs text-gray-500">{p.city}</span>}
                    </div>
                  </div>
                  <div className="text-right text-xs text-gray-500">
                    {p.batting_style && <div>{p.batting_style.replace('_', ' ')}</div>}
                  </div>
                </Link>
              </motion.div>
            ))
          )}
        </div>
      )}

      {/* Analytics */}
      {activeTab === 'analytics' && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {analytics ? (
            [
              { label: 'Matches Played', value: analytics.matches_played || 0 },
              { label: 'Wins', value: analytics.wins || 0, color: 'text-brand-400' },
              { label: 'Losses', value: analytics.losses || 0, color: 'text-red-400' },
              { label: 'Win Rate', value: `${analytics.win_rate || 0}%`, color: 'text-gold-400' },
              { label: 'Avg Score', value: analytics.average_score || 0, color: 'text-blue-400' },
              { label: 'Avg Wickets', value: analytics.average_wickets || 0, color: 'text-purple-400' },
            ].map(({ label, value, color }, i) => (
              <div key={i} className="glass-card border border-dark-border p-4 stat-card">
                <p className="text-gray-500 text-xs mb-1">{label}</p>
                <p className={`text-2xl font-black ${color || 'text-white'}`}>{value}</p>
              </div>
            ))
          ) : (
            <div className="col-span-3 text-center py-10 text-gray-500">No analytics data yet</div>
          )}
        </div>
      )}
    </div>
  );
}
