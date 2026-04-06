'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { Trophy, Medal, Table2, Swords, ChevronLeft, Users } from 'lucide-react';
import { tournamentsAPI } from '@/services/api';

export default function TournamentDetailPage() {
  const params = useParams();
  const tournamentId = Number(params.id);
  const [tournament, setTournament] = useState<any>(null);
  const [pointsTable, setPointsTable] = useState<any[]>([]);
  const [fixtures, setFixtures] = useState<any[]>([]);
  const [leaderboards, setLeaderboards] = useState<any>({});
  const [activeTab, setActiveTab] = useState<'table' | 'fixtures' | 'leaderboards'>('table');

  useEffect(() => {
    Promise.all([
      tournamentsAPI.getTournament(tournamentId),
      tournamentsAPI.getPointsTable(tournamentId),
      tournamentsAPI.getFixtures(tournamentId),
      tournamentsAPI.getLeaderboards(tournamentId),
    ]).then(([t, pt, fx, lb]) => {
      setTournament(t.data);
      setPointsTable(pt.data);
      setFixtures(fx.data);
      setLeaderboards(lb.data);
    }).catch(() => {});
  }, [tournamentId]);

  if (!tournament) return (
    <div className="min-h-screen pt-20 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-gold-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  return (
    <div className="min-h-screen pt-20 px-4 max-w-5xl mx-auto pb-10">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/tournaments" className="text-gray-500 hover:text-white transition"><ChevronLeft className="w-5 h-5" /></Link>
        <div>
          <h1 className="text-2xl font-black text-white">{tournament.name}</h1>
          <p className="text-gray-500 text-sm">{tournament.format?.toUpperCase()} • {tournament.overs_per_match} overs • {tournament.venue}</p>
        </div>
      </div>

      {/* Prize */}
      {tournament.prize_pool && (
        <div className="glass-card border border-gold-500/25 p-4 rounded-xl mb-6 flex items-center gap-3">
          <Trophy className="w-5 h-5 text-gold-400" />
          <span className="text-gold-400 font-bold">{tournament.prize_pool}</span>
          <span className="text-gray-500 text-sm ml-auto">{tournament.teams?.length || 0} teams</span>
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 mb-6">
        {(['table', 'fixtures', 'leaderboards'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition capitalize ${
              activeTab === tab ? 'bg-gold-500 text-black' : 'bg-dark-card border border-dark-border text-gray-400 hover:text-white'
            }`}
          >
            {tab === 'table' ? '📊 Points Table' : tab === 'fixtures' ? '📅 Fixtures' : '🏆 Leaderboards'}
          </button>
        ))}
      </div>

      {/* Points Table */}
      {activeTab === 'table' && (
        <div className="glass-card border border-dark-border rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="text-left">#</th>
                  <th className="text-left">Team</th>
                  <th>P</th><th>W</th><th>L</th><th>Pts</th><th>NRR</th>
                </tr>
              </thead>
              <tbody>
                {pointsTable.map((row: any, i) => (
                  <tr key={row.team_id} className={i < 4 ? 'border-l-2 border-brand-500' : ''}>
                    <td className="font-bold text-gray-400">{i + 1}</td>
                    <td className="font-semibold text-white">{row.team_name}</td>
                    <td className="text-center text-gray-400">{row.played}</td>
                    <td className="text-center text-brand-400 font-bold">{row.won}</td>
                    <td className="text-center text-red-400">{row.lost}</td>
                    <td className="text-center font-black text-white">{row.points}</td>
                    <td className={`text-center font-medium ${row.nrr >= 0 ? 'text-brand-400' : 'text-red-400'}`}>
                      {row.nrr >= 0 ? '+' : ''}{row.nrr}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="px-4 py-2 text-xs text-gray-600 border-t border-dark-border">
            🟢 Top 4 qualify for playoffs
          </div>
        </div>
      )}

      {/* Fixtures */}
      {activeTab === 'fixtures' && (
        <div className="space-y-3">
          {fixtures.length === 0 ? (
            <div className="text-center py-10 text-gray-500">No fixtures generated yet</div>
          ) : fixtures.map((f: any, i) => (
            <motion.div key={f.match_id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.04 }}>
              <Link href={`/matches/${f.match_id}`} className="block glass-card border border-dark-border hover:border-brand-500/30 p-4 rounded-xl">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 flex-1">
                    <span className="font-bold text-white text-sm">{f.team_a?.name}</span>
                    <span className="text-gray-500 text-xs font-bold">VS</span>
                    <span className="font-bold text-white text-sm">{f.team_b?.name}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {f.date && <span className="text-xs text-gray-500">{new Date(f.date).toLocaleDateString()}</span>}
                    <span className={`text-xs px-2 py-0.5 rounded font-bold border ${
                      f.status === 'live' ? 'bg-red-500/20 text-red-400 border-red-500/30' :
                      f.status === 'completed' ? 'bg-gray-500/20 text-gray-400 border-gray-500/30' :
                      'bg-gold-500/20 text-gold-400 border-gold-500/30'
                    }`}>{f.status?.toUpperCase()}</span>
                  </div>
                </div>
                {f.result && <p className="text-brand-400 text-xs mt-1">{f.result}</p>}
              </Link>
            </motion.div>
          ))}
        </div>
      )}

      {/* Leaderboards */}
      {activeTab === 'leaderboards' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {[
            { title: '🟠 Orange Cap — Most Runs', data: leaderboards.orange_cap, valueKey: 'runs', labelKey: 'name', subKey: 'strike_rate', subLabel: 'SR' },
            { title: '🟣 Purple Cap — Most Wickets', data: leaderboards.purple_cap, valueKey: 'wickets', labelKey: 'name', subKey: 'economy', subLabel: 'Eco' },
            { title: '⚡ Best Strike Rate', data: leaderboards.best_strike_rate, valueKey: 'strike_rate', labelKey: 'name', subKey: 'runs', subLabel: 'Runs' },
            { title: '🎯 Best Economy', data: leaderboards.best_economy, valueKey: 'economy', labelKey: 'name', subKey: 'wickets', subLabel: 'Wkts' },
          ].map(({ title, data, valueKey, labelKey, subKey, subLabel }) => (
            <div key={title} className="glass-card border border-dark-border p-5 rounded-xl">
              <h3 className="font-bold text-white mb-3 text-sm">{title}</h3>
              <div className="space-y-2">
                {(data || []).map((item: any, i: number) => (
                  <div key={i} className="flex items-center gap-3 py-1.5">
                    <span className={`w-5 h-5 text-xs font-bold flex items-center justify-center rounded-full ${
                      i === 0 ? 'bg-gold-500/25 text-gold-400' : 'bg-dark-muted text-gray-500'
                    }`}>{i + 1}</span>
                    <span className="text-white text-sm flex-1 truncate">{item[labelKey]}</span>
                    <div className="text-right">
                      <span className="text-brand-400 font-bold text-sm">{item[valueKey]}</span>
                      <span className="text-gray-500 text-xs ml-1">{subLabel}: {item[subKey]}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
