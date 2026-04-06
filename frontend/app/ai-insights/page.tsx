'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { analyticsAPI, playersAPI, matchesAPI } from '@/services/api';
import { Bot, Zap, Brain, Activity, Target } from 'lucide-react';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';

const PROB_COLORS = ['#22c55e', '#8b5cf6'];

export default function AIInsightsPage() {
  const [rankings, setRankings] = useState<any[]>([]);
  const [liveMatches, setLiveMatches] = useState<any[]>([]);
  const [selectedMatch, setSelectedMatch] = useState<number | null>(null);
  const [winProb, setWinProb] = useState<any>(null);
  const [captainTips, setCaptainTips] = useState<any>(null);
  const [selectedPlayer, setSelectedPlayer] = useState<number | null>(null);
  const [playerInsights, setPlayerInsights] = useState<any>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    Promise.all([
      playersAPI.getRankings(10),
      matchesAPI.listMatches('live'),
    ]).then(([r, m]) => {
      setRankings(r.data);
      setLiveMatches(m.data);
      if (r.data.length > 0) setSelectedPlayer(r.data[0].player_id);
      if (m.data.length > 0) setSelectedMatch(m.data[0].id);
    }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!selectedPlayer) return;
    setPlayerInsights(null);
    analyticsAPI.getPlayerAnalytics(selectedPlayer).then(r => setPlayerInsights(r.data)).catch(() => {});
  }, [selectedPlayer]);

  useEffect(() => {
    if (!selectedMatch) return;
    setWinProb(null);
    analyticsAPI.getWinProbability(selectedMatch).then(r => setWinProb(r.data)).catch(() => {});
  }, [selectedMatch]);

  const pieData = winProb?.batting_team ? [
    { name: winProb.batting_team.name, value: winProb.batting_team.probability },
    { name: winProb.bowling_team?.name, value: winProb.bowling_team?.probability },
  ] : [];

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      <div className="mb-8">
        <h1 className="text-3xl font-black text-white flex items-center gap-2">
          <Bot className="w-7 h-7 text-purple-400" /> AI Insights
        </h1>
        <p className="text-gray-500 mt-1">Machine learning powered predictions, win probability, and performance intelligence</p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Win Probability */}
        <div className="glass-card border border-purple-500/20 p-6 rounded-xl">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Activity className="w-5 h-5 text-purple-400" /> Live Win Probability
          </h2>
          {liveMatches.length === 0 ? (
            <div className="py-10 text-center text-gray-500">
              <Activity className="w-8 h-8 mx-auto mb-2 opacity-40" />
              No live matches currently.<br />
              <span className="text-xs">Win probability updates in real-time during live games</span>
            </div>
          ) : (
            <>
              <div className="flex gap-2 mb-4 overflow-x-auto">
                {liveMatches.map((m: any) => (
                  <button
                    key={m.id}
                    onClick={() => setSelectedMatch(m.id)}
                    className={`flex-shrink-0 px-3 py-1.5 rounded-lg text-xs border transition ${
                      selectedMatch === m.id ? 'bg-purple-500 border-purple-400 text-white' : 'border-dark-border text-gray-400'
                    }`}
                  >
                    {m.team_a?.name} vs {m.team_b?.name}
                  </button>
                ))}
              </div>
              {winProb?.batting_team ? (
                <div>
                  <div className="h-52">
                    <ResponsiveContainer>
                      <PieChart>
                        <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={4} dataKey="value">
                          {pieData.map((_, i) => <Cell key={i} fill={PROB_COLORS[i]} />)}
                        </Pie>
                        <Tooltip formatter={(v: any) => `${v}%`} contentStyle={{ background: '#111118', border: '1px solid #1e1e2e', borderRadius: '8px', color: '#fff' }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="flex justify-around mt-2">
                    {pieData.map((d, i) => (
                      <div key={i} className="text-center">
                        <div className="text-2xl font-black" style={{ color: PROB_COLORS[i] }}>{d.value}%</div>
                        <div className="text-xs text-gray-500">{d.name}</div>
                      </div>
                    ))}
                  </div>
                  {winProb.details?.runs_needed && (
                    <div className="mt-4 p-3 bg-dark-muted rounded-lg text-sm text-gray-400 text-center">
                      Need <strong className="text-white">{winProb.details.runs_needed}</strong> off <strong className="text-white">{winProb.details.balls_remaining}</strong> balls
                      • RRR: <strong className="text-amber-400">{winProb.details.required_run_rate}</strong>
                    </div>
                  )}
                </div>
              ) : <div className="skeleton h-48 rounded-xl" />}
            </>
          )}
        </div>

        {/* Player rankings & classification */}
        <div className="glass-card border border-brand-500/20 p-6 rounded-xl">
          <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
            <Brain className="w-5 h-5 text-brand-400" /> Smart Player Rankings
          </h2>
          <div className="space-y-2">
            {rankings.map((p: any, i: number) => (
              <motion.div
                key={p.player_id}
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.04 }}
                onClick={() => setSelectedPlayer(p.player_id)}
                className={`flex items-center gap-3 p-3 rounded-xl cursor-pointer transition border ${
                  selectedPlayer === p.player_id
                    ? 'border-brand-500/40 bg-brand-500/10'
                    : 'border-transparent hover:border-dark-border hover:bg-dark-muted'
                }`}
              >
                <span className={`w-6 h-6 text-xs font-bold flex items-center justify-center rounded-full flex-shrink-0 ${
                  i === 0 ? 'bg-gold-500/25 text-gold-400' :
                  i === 1 ? 'bg-gray-400/20 text-gray-300' :
                  i === 2 ? 'bg-amber-700/20 text-amber-600' :
                  'bg-dark-muted text-gray-500'
                }`}>{i + 1}</span>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">{p.name}</p>
                  <p className="text-xs text-gray-500">{p.role}</p>
                </div>
                <div className="text-right">
                  <div className="text-sm font-bold text-brand-400">{p.rank_score}</div>
                  {p.classification && (
                    <div className="text-xs text-purple-400 truncate max-w-[100px]">{p.classification}</div>
                  )}
                </div>
              </motion.div>
            ))}
          </div>
        </div>

        {/* Player AI Insights */}
        {playerInsights && (
          <div className="lg:col-span-2 glass-card border border-gold-500/20 p-6 rounded-xl">
            <h2 className="text-lg font-bold text-white mb-4 flex items-center gap-2">
              <Zap className="w-5 h-5 text-gold-400" /> AI Profile: {playerInsights.name}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="p-4 bg-purple-500/10 border border-purple-500/20 rounded-xl text-center">
                <p className="text-gray-500 text-xs mb-1">AI Classification</p>
                <p className="text-xl font-black text-purple-400">{playerInsights.classification}</p>
              </div>
              <div className="p-4 bg-brand-500/10 border border-brand-500/20 rounded-xl text-center">
                <p className="text-gray-500 text-xs mb-1">Composite Rank Score</p>
                <p className="text-xl font-black text-brand-400">{playerInsights.rank_score}</p>
              </div>
              <div className="p-4 bg-gold-500/10 border border-gold-500/20 rounded-xl text-center">
                <p className="text-gray-500 text-xs mb-1">Dot Ball %</p>
                <p className="text-xl font-black text-gold-400">{playerInsights.dot_ball_percentage}%</p>
              </div>
            </div>
            {playerInsights.improvement_suggestions?.length > 0 && (
              <div className="mt-4">
                <h3 className="font-bold text-white mb-3 flex items-center gap-2">
                  <Target className="w-4 h-4 text-gold-400" /> Personalized Suggestions
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {playerInsights.improvement_suggestions.map((s: string, i: number) => (
                    <div key={i} className="flex gap-3 p-3 bg-dark-muted rounded-xl border border-dark-border">
                      <span className="text-brand-400 mt-0.5">→</span>
                      <p className="text-gray-300 text-sm">{s}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
