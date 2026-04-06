'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { analyticsAPI, playersAPI } from '@/services/api';
import { BarChart3, TrendingUp, Bot, Medal } from 'lucide-react';
import {
  AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, ResponsiveContainer, RadarChart, Radar, PolarGrid,
  PolarAngleAxis, PolarRadiusAxis, Legend
} from 'recharts';

const GRADIENT_GREEN = '#22c55e';
const GRADIENT_GOLD = '#f59e0b';
const GRADIENT_PURPLE = '#8b5cf6';

export default function AnalyticsPage() {
  const [rankings, setRankings] = useState<any[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<number | null>(null);
  const [playerAnalytics, setPlayerAnalytics] = useState<any | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const res = await playersAPI.getRankings(20);
        setRankings(res.data);
        if (res.data.length > 0) {
          setSelectedPlayerId(res.data[0].player_id);
        }
      } catch (_) {}
      setLoading(false);
    }
    load();
  }, []);

  useEffect(() => {
    if (!selectedPlayerId) return;
    setPlayerAnalytics(null);
    analyticsAPI.getPlayerAnalytics(selectedPlayerId).then(r => setPlayerAnalytics(r.data)).catch(() => {});
  }, [selectedPlayerId]);

  const radarData = playerAnalytics ? [
    { metric: 'Batting Avg', value: Math.min(100, playerAnalytics.batting?.average || 0) },
    { metric: 'Strike Rate', value: Math.min(100, (playerAnalytics.batting?.strike_rate || 0) / 2) },
    { metric: 'Wickets/Match', value: Math.min(100, (playerAnalytics.bowling?.wickets / Math.max(1, playerAnalytics.bowling?.matches)) * 20) },
    { metric: 'Economy', value: Math.min(100, Math.max(0, 100 - (playerAnalytics.bowling?.economy || 10) * 6)) },
    { metric: 'Boundary %', value: playerAnalytics.boundary_percentage || 0 },
    { metric: 'Dot Ball %', value: Math.max(0, 100 - (playerAnalytics.dot_ball_percentage || 40)) },
  ] : [];

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white flex items-center gap-2">
          <BarChart3 className="w-7 h-7 text-brand-400" /> Analytics Dashboard
        </h1>
        <p className="text-gray-500 mt-1">Deep-dive into player performance, trends, and team insights</p>
      </div>

      {/* Player selector */}
      <div className="glass-card border border-dark-border p-4 rounded-xl mb-6">
        <label className="text-sm font-medium text-gray-400 mb-2 block">Select Player to Analyze</label>
        <div className="flex gap-2 overflow-x-auto pb-1">
          {rankings.slice(0, 10).map((p: any) => (
            <button
              key={p.player_id}
              onClick={() => setSelectedPlayerId(p.player_id)}
              className={`flex-shrink-0 px-3 py-1.5 rounded-xl text-sm font-medium border transition ${
                selectedPlayerId === p.player_id
                  ? 'bg-brand-500 border-brand-500 text-white'
                  : 'border-dark-border text-gray-400 hover:text-white bg-dark-card'
              }`}
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {playerAnalytics ? (
        <>
          {/* Player overview */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
            {[
              { label: 'Total Runs', value: playerAnalytics.batting?.total_runs || 0, color: 'text-brand-400', icon: TrendingUp },
              { label: 'Batting Avg', value: playerAnalytics.batting?.average || 0, color: 'text-blue-400', icon: BarChart3 },
              { label: 'Strike Rate', value: playerAnalytics.batting?.strike_rate || 0, color: 'text-gold-400', icon: TrendingUp },
              { label: 'Wickets', value: playerAnalytics.bowling?.wickets || 0, color: 'text-red-400', icon: Bot },
            ].map(({ label, value, color, icon: Icon }, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.08 }}
                className="glass-card border border-dark-border p-5 stat-card"
              >
                <div className="flex items-center justify-between mb-3">
                  <span className="text-gray-500 text-xs font-medium">{label}</span>
                  <Icon className={`w-4 h-4 ${color}`} />
                </div>
                <div className={`text-3xl font-black ${color}`}>{value}</div>
              </motion.div>
            ))}
          </div>

          {/* AI Classification Banner */}
          <div className="glass-card border border-purple-500/20 p-5 rounded-xl mb-6 flex items-center justify-between">
            <div>
              <div className="text-xs text-gray-500 mb-1">AI Classification</div>
              <div className="flex items-center gap-2">
                <Bot className="w-5 h-5 text-purple-400" />
                <span className="text-xl font-black text-white">{playerAnalytics.classification}</span>
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs text-gray-500 mb-1">Rank Score</div>
              <div className="text-2xl font-black gradient-text">{playerAnalytics.rank_score}</div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 mb-6">
            {/* Radar chart */}
            <div className="glass-card border border-dark-border p-6 rounded-xl">
              <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                <Medal className="w-4 h-4 text-gold-400" /> Performance Radar
              </h3>
              <div className="chart-container">
                <ResponsiveContainer>
                  <RadarChart data={radarData}>
                    <PolarGrid stroke="#1e1e2e" />
                    <PolarAngleAxis dataKey="metric" tick={{ fill: '#64748b', fontSize: 11 }} />
                    <PolarRadiusAxis tick={{ fill: '#64748b', fontSize: 10 }} domain={[0, 100]} />
                    <Radar name={playerAnalytics.name} dataKey="value" stroke={GRADIENT_GREEN} fill={GRADIENT_GREEN} fillOpacity={0.15} />
                  </RadarChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Batting breakdown */}
            <div className="glass-card border border-dark-border p-6 rounded-xl">
              <h3 className="font-bold text-white mb-4">Batting Breakdown</h3>
              <div className="chart-container">
                <ResponsiveContainer>
                  <BarChart data={[
                    { name: 'Runs', value: playerAnalytics.batting?.total_runs || 0 },
                    { name: 'HS', value: playerAnalytics.batting?.highest_score || 0 },
                    { name: '50s', value: (playerAnalytics.batting?.fifties || 0) * 10 },
                    { name: '100s', value: (playerAnalytics.batting?.hundreds || 0) * 30 },
                    { name: '4s', value: playerAnalytics.batting?.fours || 0 },
                    { name: '6s', value: playerAnalytics.batting?.sixes || 0 },
                  ]}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
                    <XAxis dataKey="name" tick={{ fill: '#64748b', fontSize: 11 }} />
                    <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
                    <Tooltip contentStyle={{ background: '#111118', border: '1px solid #1e1e2e', borderRadius: '8px', color: '#fff' }} />
                    <Bar dataKey="value" fill={GRADIENT_GREEN} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          {/* Improvement suggestions */}
          {playerAnalytics.improvement_suggestions?.length > 0 && (
            <div className="glass-card border border-purple-500/20 p-6 rounded-xl">
              <h3 className="font-bold text-white mb-4 flex items-center gap-2">
                <Bot className="w-4 h-4 text-purple-400" /> AI Improvement Suggestions
              </h3>
              <div className="space-y-3">
                {playerAnalytics.improvement_suggestions.map((s: string, i: number) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, x: -20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.1 }}
                    className="flex items-start gap-3 p-3 bg-purple-500/5 border border-purple-500/10 rounded-xl"
                  >
                    <span className="text-purple-400 text-sm mt-0.5">•</span>
                    <p className="text-gray-300 text-sm">{s}</p>
                  </motion.div>
                ))}
              </div>
            </div>
          )}
        </>
      ) : selectedPlayerId ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {[1,2,3,4].map(i => <div key={i} className="skeleton h-48 rounded-xl" />)}
        </div>
      ) : (
        <div className="text-center py-20 text-gray-500">Select a player to view analytics</div>
      )}
    </div>
  );
}
