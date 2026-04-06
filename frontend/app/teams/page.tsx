'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Users, Plus, Shield, Search } from 'lucide-react';
import { teamsAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';

export default function TeamsPage() {
  const { isAuthenticated } = useAuthStore();
  const [teams, setTeams] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    teamsAPI.listTeams()
      .then(r => setTeams(r.data))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = teams.filter(t =>
    t.name.toLowerCase().includes(search.toLowerCase()) ||
    (t.city || '').toLowerCase().includes(search.toLowerCase())
  );

  const TEAM_COLORS = [
    'from-blue-500/30 to-cyan-500/20',
    'from-brand-500/30 to-emerald-500/20',
    'from-purple-500/30 to-violet-500/20',
    'from-orange-500/30 to-amber-500/20',
    'from-red-500/30 to-rose-500/20',
    'from-teal-500/30 to-cyan-500/20',
  ];

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-2">
            <Users className="w-7 h-7 text-blue-400" /> Teams
          </h1>
          <p className="text-gray-500 mt-1">Cricket squads, players, and team analytics</p>
        </div>
        <div className="flex gap-3">
          <div className="relative">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input
              value={search}
              onChange={e => setSearch(e.target.value)}
              placeholder="Search teams..."
              className="pl-10 pr-4 py-2.5 bg-dark-card border border-dark-border rounded-xl text-white text-sm focus:outline-none focus:border-brand-500 transition w-52"
            />
          </div>
          {isAuthenticated && (
            <Link href="/teams/new"
              className="flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white rounded-xl font-medium transition text-sm">
              <Plus className="w-4 h-4" /> New Team
            </Link>
          )}
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1,2,3,4,5,6].map(i => <div key={i} className="skeleton h-44 rounded-xl" />)}
        </div>
      ) : filtered.length === 0 ? (
        <div className="text-center py-20 glass-card border border-dark-border rounded-2xl">
          <Users className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 text-lg">No teams found</p>
          {isAuthenticated && (
            <Link href="/teams/new" className="mt-4 inline-block text-blue-400 hover:text-blue-300 transition">
              Create your first team →
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((team: any, i) => (
            <motion.div
              key={team.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <Link href={`/teams/${team.id}`}
                className="block glass-card border border-dark-border hover:border-blue-500/30 p-6 rounded-xl stat-card">
                {/* Team badge */}
                <div className={`w-16 h-16 rounded-2xl bg-gradient-to-br ${TEAM_COLORS[i % TEAM_COLORS.length]} flex items-center justify-center text-3xl font-black text-white mb-4`}>
                  {team.name?.[0]}
                </div>
                <h3 className="font-bold text-white text-lg mb-1">{team.name}</h3>
                {team.city && <p className="text-gray-500 text-sm mb-3">📍 {team.city}</p>}
                <div className="flex items-center gap-3">
                  <div className="flex items-center gap-1.5 text-xs text-gray-400">
                    <Users className="w-3.5 h-3.5" />
                    <span>{team.player_count || team.players?.length || 0} players</span>
                  </div>
                  {team.captain_name && (
                    <div className="flex items-center gap-1.5 text-xs text-gold-400">
                      <Shield className="w-3.5 h-3.5" />
                      <span>{team.captain_name}</span>
                    </div>
                  )}
                </div>
                {team.wins !== undefined && (
                  <div className="mt-3 pt-3 border-t border-dark-border flex gap-4 text-xs">
                    <span className="text-brand-400 font-bold">{team.wins || 0}W</span>
                    <span className="text-red-400 font-bold">{team.losses || 0}L</span>
                    <span className="text-gray-500">{(team.wins || 0) + (team.losses || 0)} matches</span>
                  </div>
                )}
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
