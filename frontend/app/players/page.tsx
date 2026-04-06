'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Users, Search, Zap } from 'lucide-react';
import { playersAPI } from '@/services/api';

const ROLE_COLORS: Record<string, string> = {
  batsman: 'bg-blue-500/20 text-blue-400 border-blue-500/20',
  bowler: 'bg-red-500/20 text-red-400 border-red-500/20',
  all_rounder: 'bg-purple-500/20 text-purple-400 border-purple-500/20',
  wicket_keeper: 'bg-gold-500/20 text-gold-400 border-gold-500/20',
};

export default function PlayersPage() {
  const [rankings, setRankings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    playersAPI.getRankings(50).then(r => setRankings(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  const filtered = rankings.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    (p.classification || '').toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      <div className="flex items-center justify-between mb-8 flex-wrap gap-4">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-2">
            <Users className="w-7 h-7 text-blue-400" /> Players
          </h1>
          <p className="text-gray-500 mt-1">Ranked by composite AI score — batting, bowling & match impact</p>
        </div>
        <div className="relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
          <input
            value={search}
            onChange={e => setSearch(e.target.value)}
            placeholder="Search players..."
            className="pl-10 pr-4 py-2.5 bg-dark-card border border-dark-border rounded-xl text-white text-sm focus:outline-none focus:border-brand-500 transition w-64"
          />
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[...Array(9)].map((_, i) => <div key={i} className="skeleton h-28 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((p: any, i) => (
            <motion.div
              key={p.player_id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: Math.min(i * 0.03, 0.5) }}
            >
              <Link href={`/players/${p.player_id}`} className="block glass-card border border-dark-border hover:border-brand-500/30 p-5 rounded-xl stat-card">
                <div className="flex items-start gap-3">
                  <div className="relative">
                    <div className="w-12 h-12 rounded-full bg-gradient-to-br from-brand-500/20 to-purple-500/20 flex items-center justify-center text-lg font-black text-brand-400">
                      {p.name?.[0]}
                    </div>
                    {i < 3 && (
                      <div className={`absolute -top-1 -right-1 w-5 h-5 rounded-full flex items-center justify-center text-xs font-black ${
                        i === 0 ? 'bg-gold-500 text-black' :
                        i === 1 ? 'bg-gray-300 text-black' :
                        'bg-amber-700 text-white'
                      }`}>{i + 1}</div>
                    )}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="font-bold text-white truncate">{p.name}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className={`text-xs px-2 py-0.5 rounded border font-medium ${ROLE_COLORS[p.role] || 'bg-gray-500/20 text-gray-400 border-gray-500/20'}`}>
                        {p.role?.replace('_', ' ')}
                      </span>
                    </div>
                    {p.classification && (
                      <p className="text-xs text-purple-400 mt-1 flex items-center gap-1">
                        <Zap className="w-3 h-3" /> {p.classification}
                      </p>
                    )}
                  </div>
                  <div className="text-right">
                    <div className="text-lg font-black text-brand-400">{p.rank_score}</div>
                    <div className="text-xs text-gray-500">rank score</div>
                  </div>
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
