'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { ChevronLeft, MapPin, Bot, Activity, Medal } from 'lucide-react';
import { playersAPI, analyticsAPI } from '@/services/api';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip,
  ResponsiveContainer, LineChart, Line
} from 'recharts';

export default function PlayerDetailPage() {
  const params = useParams();
  const playerId = Number(params.id);
  const [player, setPlayer] = useState<any>(null);
  const [analytics, setAnalytics] = useState<any>(null);
  const [history, setHistory] = useState<any[]>([]);
  const [activeTab, setActiveTab] = useState<'overview' | 'batting' | 'bowling' | 'ai'>('overview');

  useEffect(() => {
    Promise.all([
      playersAPI.getPlayer(playerId),
      analyticsAPI.getPlayerAnalytics(playerId),
      playersAPI.getPlayerHistory(playerId),
    ]).then(([p, a, h]) => {
      setPlayer(p.data);
      setAnalytics(a.data);
      setHistory(h.data);
    }).catch(() => {});
  }, [playerId]);

  if (!player) return (
    <div className="min-h-screen pt-20 flex items-center justify-center">
      <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );

  const runsHistory = history.map((h, i) => ({ match: `M${i+1}`, runs: h.batting?.runs || 0, wickets: h.bowling?.wickets || 0 }));
  const srHistory = history.map((h, i) => ({ match: `M${i+1}`, sr: h.batting?.strike_rate || 0 }));

  return (
    <div className="min-h-screen pt-20 px-4 max-w-5xl mx-auto pb-10">
      <div className="flex items-center gap-3 mb-6">
        <Link href="/players" className="text-gray-500 hover:text-white transition"><ChevronLeft className="w-5 h-5" /></Link>
      </div>

      {/* Player hero */}
      <div className="glass-card border border-dark-border p-6 rounded-2xl mb-6">
        <div className="flex items-start gap-5">
          <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-500/30 to-purple-500/30 flex items-center justify-center text-4xl font-black text-brand-400">
            {player.name?.[0]}
          </div>
          <div className="flex-1">
            <h1 className="text-2xl font-black text-white">{player.name}</h1>
            <div className="flex flex-wrap gap-2 mt-2">
              <span className="px-2.5 py-1 bg-blue-500/20 text-blue-400 border border-blue-500/20 rounded-lg text-xs font-medium capitalize">
                {player.role?.replace('_', ' ')}
              </span>
              {player.classification && (
                <span className="px-2.5 py-1 bg-purple-500/20 text-purple-400 border border-purple-500/20 rounded-lg text-xs font-medium flex items-center gap-1">
                  <Bot className="w-3 h-3" /> {player.classification}
                </span>
              )}
              {player.city && (
                <span className="px-2.5 py-1 text-gray-500 text-xs flex items-center gap-1">
                  <MapPin className="w-3 h-3" /> {player.city}
                </span>
              )}
            </div>
            <div className="flex gap-4 mt-3 text-sm text-gray-500">
              {player.batting_style && <span>🏏 {player.batting_style?.replace('_', ' ')}</span>}
              {player.bowling_style && <span>⚡ {player.bowling_style?.replace(/_/g, ' ')}</span>}
              {player.age && <span>Age: {player.age}</span>}
            </div>
          </div>
          {player.rank_score > 0 && (
            <div className="text-right">
              <div className="text-3xl font-black gradient-text">{Math.round(player.rank_score)}</div>
              <div className="text-xs text-gray-500">rank score</div>
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-2 mb-6 overflow-x-auto">
        {(['overview', 'batting', 'bowling', 'ai'] as const).map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition flex-shrink-0 capitalize ${
              activeTab === tab ? 'bg-brand-500 text-white' : 'bg-dark-card border border-dark-border text-gray-400 hover:text-white'
            }`}
          >
            {tab === 'ai' ? '🤖 AI Profile' : tab.charAt(0).toUpperCase() + tab.slice(1)}
          </button>
        ))}
      </div>

      {/* Overview */}
      {activeTab === 'overview' && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {[
            { label: 'Matches', value: player.batting?.matches || analytics?.batting?.matches || 0 },
            { label: 'Total Runs', value: analytics?.batting?.total_runs || 0, color: 'text-brand-400' },
            { label: 'Batting Avg', value: analytics?.batting?.average || 0, color: 'text-blue-400' },
            { label: 'Strike Rate', value: analytics?.batting?.strike_rate || 0, color: 'text-gold-400' },
            { label: 'Highest Score', value: analytics?.batting?.highest_score || 0, color: 'text-purple-400' },
            { label: 'Wickets', value: analytics?.bowling?.wickets || 0, color: 'text-red-400' },
            { label: 'Economy', value: analytics?.bowling?.economy || 0, color: 'text-teal-400' },
            { label: 'Best Bowling', value: analytics?.bowling?.best_bowling || '0/0', color: 'text-orange-400' },
          ].map(({ label, value, color }, i) => (
            <motion.div key={i} initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}
              className="glass-card border border-dark-border p-4 stat-card">
              <p className="text-gray-500 text-xs mb-1">{label}</p>
              <p className={`text-2xl font-black ${color || 'text-white'}`}>{value}</p>
            </motion.div>
          ))}
        </div>
      )}

      {/* Batting history chart */}
      {activeTab === 'batting' && runsHistory.length > 0 && (
        <div className="space-y-6">
          <div className="glass-card border border-dark-border p-6 rounded-xl">
            <h3 className="font-bold text-white mb-4">Runs Per Match</h3>
            <div className="chart-container">
              <ResponsiveContainer>
                <BarChart data={runsHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
                  <XAxis dataKey="match" tick={{ fill: '#64748b', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#111118', border: '1px solid #1e1e2e', borderRadius: '8px', color: '#fff' }} />
                  <Bar dataKey="runs" fill="#22c55e" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
          <div className="glass-card border border-dark-border p-6 rounded-xl">
            <h3 className="font-bold text-white mb-4">Strike Rate Trend</h3>
            <div className="chart-container">
              <ResponsiveContainer>
                <LineChart data={srHistory}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e1e2e" />
                  <XAxis dataKey="match" tick={{ fill: '#64748b', fontSize: 11 }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 11 }} />
                  <Tooltip contentStyle={{ background: '#111118', border: '1px solid #1e1e2e', borderRadius: '8px', color: '#fff' }} />
                  <Line type="monotone" dataKey="sr" stroke="#f59e0b" strokeWidth={2} dot={{ fill: '#f59e0b', r: 4 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      )}

      {/* Bowling */}
      {activeTab === 'bowling' && (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {[
            { label: 'Wickets', value: analytics?.bowling?.wickets || 0, color: 'text-red-400' },
            { label: 'Economy', value: analytics?.bowling?.economy || 0, color: 'text-teal-400' },
            { label: 'Bowling SR', value: analytics?.bowling?.strike_rate || 0, color: 'text-orange-400' },
            { label: 'Avg', value: analytics?.bowling?.average || 0, color: 'text-blue-400' },
            { label: '4-wkt Hauls', value: analytics?.bowling?.four_wicket_hauls || 0, color: 'text-purple-400' },
            { label: '5-wkt Hauls', value: analytics?.bowling?.five_wicket_hauls || 0, color: 'text-gold-400' },
          ].map(({ label, value, color }, i) => (
            <div key={i} className="glass-card border border-dark-border p-4 stat-card">
              <p className="text-gray-500 text-xs mb-1">{label}</p>
              <p className={`text-2xl font-black ${color}`}>{value}</p>
            </div>
          ))}
        </div>
      )}

      {/* AI Profile */}
      {activeTab === 'ai' && analytics && (
        <div className="space-y-4">
          <div className="glass-card border border-purple-500/20 p-6 rounded-xl">
            <h3 className="font-bold text-white mb-4 flex items-center gap-2">
              <Bot className="w-5 h-5 text-purple-400" /> AI Classification
            </h3>
            <div className="grid grid-cols-3 gap-4">
              <div className="text-center p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl">
                <p className="text-gray-500 text-xs mb-1">Classification</p>
                <p className="text-lg font-black text-purple-400">{analytics.classification}</p>
              </div>
              <div className="text-center p-4 bg-brand-500/10 border border-brand-500/20 rounded-xl">
                <p className="text-gray-500 text-xs mb-1">Dot Ball %</p>
                <p className="text-lg font-black text-brand-400">{analytics.dot_ball_percentage}%</p>
              </div>
              <div className="text-center p-4 bg-gold-500/10 border border-gold-500/20 rounded-xl">
                <p className="text-gray-500 text-xs mb-1">Boundary %</p>
                <p className="text-lg font-black text-gold-400">{analytics.boundary_percentage}%</p>
              </div>
            </div>
          </div>
          {analytics.improvement_suggestions?.length > 0 && (
            <div className="glass-card border border-dark-border p-6 rounded-xl">
              <h3 className="font-bold text-white mb-4">🎯 Personalized Suggestions</h3>
              {analytics.improvement_suggestions.map((s: string, i: number) => (
                <div key={i} className="flex gap-3 p-3 mb-2 bg-dark-muted rounded-xl border border-dark-border last:mb-0">
                  <span className="text-brand-400 mt-0.5 flex-shrink-0">→</span>
                  <p className="text-gray-300 text-sm">{s}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
