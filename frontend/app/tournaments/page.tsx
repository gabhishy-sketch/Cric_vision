'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Trophy, Plus, Calendar, MapPin } from 'lucide-react';
import { tournamentsAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';

export default function TournamentsPage() {
  const { isAuthenticated } = useAuthStore();
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    tournamentsAPI.listTournaments().then(r => setTournaments(r.data)).catch(() => {}).finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      <div className="flex items-center justify-between mb-8">
        <div>
          <h1 className="text-3xl font-black text-white flex items-center gap-2">
            <Trophy className="w-7 h-7 text-gold-400" /> Tournaments
          </h1>
          <p className="text-gray-500 mt-1">League tables, knockout brackets, and live leaderboards</p>
        </div>
        {isAuthenticated && (
          <Link href="/tournaments/new" className="flex items-center gap-2 px-4 py-2.5 bg-gold-500 hover:bg-gold-600 text-black font-bold rounded-xl text-sm transition">
            <Plus className="w-4 h-4" /> New Tournament
          </Link>
        )}
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1,2,3,4,5,6].map(i => <div key={i} className="skeleton h-48 rounded-xl" />)}
        </div>
      ) : tournaments.length === 0 ? (
        <div className="text-center py-20 glass-card border border-dark-border rounded-2xl">
          <Trophy className="w-12 h-12 text-gray-600 mx-auto mb-3" />
          <p className="text-gray-400 text-lg">No tournaments yet</p>
          {isAuthenticated && (
            <Link href="/tournaments/new" className="mt-4 inline-block text-gold-400 hover:text-gold-300 transition">
              Create one →
            </Link>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {tournaments.map((t: any, i) => (
            <motion.div
              key={t.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <Link href={`/tournaments/${t.id}`} className="block glass-card border border-dark-border hover:border-gold-500/30 p-5 rounded-xl stat-card">
                <div className="flex items-start justify-between mb-3">
                  <div className="w-12 h-12 bg-gold-500/20 rounded-xl flex items-center justify-center">
                    <Trophy className="w-6 h-6 text-gold-400" />
                  </div>
                  <span className="text-xs font-bold px-2 py-1 bg-gold-500/15 text-gold-400 rounded-lg border border-gold-500/20 uppercase">
                    {t.format}
                  </span>
                </div>
                <h3 className="font-bold text-white mb-1 leading-tight">{t.name}</h3>
                <div className="flex items-center gap-3 text-xs text-gray-500 mt-2">
                  {t.venue && <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{t.venue}</span>}
                </div>
                {t.start_date && (
                  <div className="flex items-center gap-1 text-xs text-gray-500 mt-1">
                    <Calendar className="w-3 h-3" />
                    {new Date(t.start_date).toLocaleDateString()}
                  </div>
                )}
                {t.prize_pool && (
                  <div className="mt-3 text-xs font-bold text-gold-400">🏆 {t.prize_pool}</div>
                )}
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
