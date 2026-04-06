'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Swords, Users, Trophy, Activity, TrendingUp,
  ChevronRight, Loader2, AlertTriangle, UserCircle2,
} from 'lucide-react';
import { useAuthStore } from '@/hooks/useAuth';
import api from '@/services/api';

// ─── Types ──────────────────────────────────────────────────────────────────
interface Match {
  id: number;
  team_a: { id: number; name: string };
  team_b: { id: number; name: string };
  overs: number;
  match_type: string;
  city?: string;
  ground?: string;
  datetime?: string;
  status: 'scheduled' | 'live' | 'completed' | 'abandoned';
  result?: string;
}
interface Team  { id: number; name: string; city: string; player_count?: number; }

const STATUS_BADGE: Record<string, string> = {
  live:      'bg-red-500/20 text-red-400 border border-red-500/30',
  scheduled: 'bg-gold-500/20 text-gold-400 border border-gold-500/30',
  completed: 'bg-gray-500/20 text-gray-400 border border-gray-500/30',
  abandoned: 'bg-gray-600/20 text-gray-500 border border-gray-600/30',
};

const TABS = ['All', 'Live', 'Scheduled', 'Completed'];

// ─── Match Card ──────────────────────────────────────────────────────────────
function MatchCard({ m }: { m: Match }) {
  const sc = STATUS_BADGE[m.status] ?? STATUS_BADGE.scheduled;
  return (
    <Link href={`/matches/${m.id}`}
      className="block glass-card border border-dark-border hover:border-brand-500/30 p-4 rounded-xl stat-card transition-all duration-200">
      <div className="flex items-center justify-between mb-3">
        <span className={`text-xs font-bold px-2.5 py-1 rounded-full ${sc}`}>{m.status.toUpperCase()}</span>
        <span className="text-gray-600 text-xs">{m.match_type} · {m.overs} ov</span>
      </div>
      <div className="flex items-center justify-between">
        <div className="text-center flex-1">
          <div className="w-9 h-9 bg-brand-500/20 rounded-full flex items-center justify-center mx-auto mb-1">
            <span className="text-brand-400 font-bold text-sm">{m.team_a?.name?.[0]}</span>
          </div>
          <p className="font-semibold text-white text-xs truncate">{m.team_a?.name}</p>
        </div>
        <div className="text-gray-600 font-black mx-3 text-sm">VS</div>
        <div className="text-center flex-1">
          <div className="w-9 h-9 bg-purple-500/20 rounded-full flex items-center justify-center mx-auto mb-1">
            <span className="text-purple-400 font-bold text-sm">{m.team_b?.name?.[0]}</span>
          </div>
          <p className="font-semibold text-white text-xs truncate">{m.team_b?.name}</p>
        </div>
      </div>
      {m.result && <p className="mt-2 text-brand-400 text-xs text-center font-medium">{m.result}</p>}
      <p className="mt-1 text-gray-600 text-xs text-center">
        {m.ground || m.city || ''}
        {m.datetime ? ` · ${new Date(m.datetime).toLocaleDateString()}` : ''}
      </p>
    </Link>
  );
}

// ─── Main Page ───────────────────────────────────────────────────────────────
export default function MyCricketPage() {
  const router           = useRouter();
  const { user, isAuthenticated } = useAuthStore();
  const [tab,       setTab]       = useState('All');
  const [matches,   setMatches]   = useState<Match[]>([]);
  const [myTeams,   setMyTeams]   = useState<Team[]>([]);
  const [playedIn,  setPlayedIn]  = useState<Team[]>([]);
  const [playerInfo, setPlayerInfo] = useState<{ id: number; name: string } | null>(null);
  const [stats,     setStats]     = useState({ total: 0 });
  const [loading,   setLoading]   = useState(true);
  const [backendDown, setBackendDown] = useState(false);

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return; }
    loadData();
  }, [isAuthenticated, router]);

  const loadData = async () => {
    setLoading(true);
    try {
      const [matchRes, teamRes] = await Promise.all([
        api.get('/api/matches/mine'),
        api.get('/api/teams/mine'),
      ]);
      setMatches(matchRes.data.matches || []);
      setStats(matchRes.data.stats || { total: 0 });
      setPlayerInfo(matchRes.data.player || null);
      setMyTeams(teamRes.data.my_teams || teamRes.data.teams || []);
      setPlayedIn(teamRes.data.played_in || []);
      setBackendDown(false);
    } catch {
      setBackendDown(true);
    } finally {
      setLoading(false);
    }
  };

  const filtered = tab === 'All' ? matches
    : matches.filter(m => m.status === tab.toLowerCase());

  if (!isAuthenticated) return null;

  if (backendDown) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <div className="glass-card p-8 text-center max-w-sm">
          <AlertTriangle className="w-12 h-12 text-red-400 mx-auto mb-3" />
          <h2 className="text-lg font-bold mb-2">Backend not reachable</h2>
          <button onClick={loadData} className="mt-4 px-6 py-2 bg-brand-500 text-white rounded-xl text-sm">Retry</button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen pt-20 px-4 pb-10 max-w-5xl mx-auto">

      {/* ── Header ── */}
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 bg-brand-500/20 rounded-2xl flex items-center justify-center">
            <UserCircle2 className="w-7 h-7 text-brand-400" />
          </div>
          <div>
            <h1 className="text-2xl font-black text-white">My Cricket</h1>
            <p className="text-gray-500 text-sm">
              {playerInfo ? playerInfo.name : user?.username} · your personal cricket record
            </p>
          </div>
          <Link href="/matches/new"
            className="ml-auto flex items-center gap-2 px-4 py-2.5 bg-brand-500 hover:bg-brand-600 text-white rounded-xl font-medium transition btn-glow text-sm">
            <Swords className="w-4 h-4" /> Start Match
          </Link>
        </div>
      </motion.div>

      {/* ── Stats Bar ── */}
      <div className="grid grid-cols-3 gap-4 mb-8">
        {[
          { icon: Activity, label: 'Matches Played', value: stats.total, color: 'text-brand-400' },
          { icon: Users,    label: 'My Teams',        value: myTeams.length, color: 'text-blue-400' },
          { icon: Trophy,   label: 'Teams Played For', value: myTeams.length + playedIn.length, color: 'text-gold-400' },
        ].map(({ icon: Icon, label, value, color }) => (
          <div key={label} className="glass-card border border-dark-border p-4 rounded-xl text-center">
            <Icon className={`w-5 h-5 mx-auto mb-1 ${color}`} />
            <div className={`text-2xl font-black ${color}`}>{value}</div>
            <div className="text-gray-500 text-xs">{label}</div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* ── Matches (main column) ── */}
        <div className="lg:col-span-2">
          {/* Tabs */}
          <div className="flex gap-2 mb-4 flex-wrap">
            {TABS.map(t => (
              <button key={t} onClick={() => setTab(t)}
                className={`px-4 py-1.5 rounded-lg text-sm font-medium transition ${
                  tab === t ? 'bg-brand-500 text-white' : 'bg-dark-card border border-dark-border text-gray-400 hover:text-white'
                }`}>
                {t}
                {t !== 'All' && (
                  <span className="ml-1.5 text-xs opacity-60">
                    ({matches.filter(m => m.status === t.toLowerCase()).length})
                  </span>
                )}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="space-y-3">
              {[1,2,3,4].map(i => <div key={i} className="skeleton h-28 rounded-xl" />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="glass-card border border-dark-border rounded-xl p-10 text-center">
              <Swords className="w-10 h-10 text-gray-600 mx-auto mb-3" />
              <p className="text-gray-400 font-medium">
                {tab === 'All' ? "You haven't played in any matches yet." : `No ${tab.toLowerCase()} matches.`}
              </p>
              {tab === 'All' && (
                <Link href="/matches/new" className="mt-4 inline-block text-brand-400 text-sm hover:underline">
                  Create your first match →
                </Link>
              )}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {filtered.map((m, i) => (
                <motion.div key={m.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.04 }}>
                  <MatchCard m={m} />
                </motion.div>
              ))}
            </div>
          )}
        </div>

        {/* ── Sidebar ── */}
        <div className="space-y-5">

          {/* My Teams */}
          <div className="glass-card border border-dark-border p-5 rounded-xl">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-bold text-white flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" /> My Teams
              </h2>
              <Link href="/teams" className="text-brand-400 text-xs hover:underline">View all</Link>
            </div>
            {loading ? (
              <div className="space-y-2">{[1,2].map(i => <div key={i} className="skeleton h-10 rounded-lg" />)}</div>
            ) : myTeams.length === 0 ? (
              <div className="text-center py-4">
                <p className="text-gray-600 text-sm mb-3">No teams created yet.</p>
                <Link href="/teams/new"
                  className="inline-flex items-center gap-1 text-brand-400 text-sm hover:underline">
                  Create your first team →
                </Link>
              </div>
            ) : (
              <div className="space-y-2">
                {myTeams.map(t => (
                  <Link key={t.id} href={`/teams/${t.id}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-dark-border hover:border-brand-500/30 hover:bg-brand-500/5 transition">
                    <div>
                      <p className="text-sm font-medium text-white">{t.name}</p>
                      <p className="text-xs text-gray-500">{t.city}{t.player_count !== undefined ? ` · ${t.player_count} players` : ''}</p>
                    </div>
                    <ChevronRight className="w-4 h-4 text-gray-600" />
                  </Link>
                ))}
              </div>
            )}
          </div>

          {/* Teams Played For */}
          {playedIn.length > 0 && (
            <div className="glass-card border border-dark-border p-5 rounded-xl">
              <h2 className="font-bold text-white flex items-center gap-2 mb-4">
                <Trophy className="w-4 h-4 text-gold-400" /> Teams Played For
              </h2>
              <div className="space-y-2">
                {playedIn.map(t => (
                  <Link key={t.id} href={`/teams/${t.id}`}
                    className="flex items-center justify-between p-3 rounded-xl border border-dark-border hover:border-gold-500/30 hover:bg-gold-500/5 transition">
                    <div>
                      <p className="text-sm font-medium text-white">{t.name}</p>
                      <p className="text-xs text-gray-500">{t.city}</p>
                    </div>
                    <span className="text-xs text-gold-400 bg-gold-500/10 px-2 py-0.5 rounded-full">Played</span>
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Quick links */}
          <div className="glass-card border border-dark-border p-5 rounded-xl">
            <h2 className="font-bold text-white mb-3 flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-purple-400" /> Quick Links
            </h2>
            <div className="space-y-1">
              {[
                { href: '/matches/new',  label: '🏏 Start a Match' },
                { href: '/teams/new',    label: '👥 Create a Team' },
                { href: '/players',      label: '📊 Player Rankings' },
                { href: '/analytics',    label: '📈 Analytics' },
              ].map(({ href, label }) => (
                <Link key={href} href={href}
                  className="block px-3 py-2 text-sm text-gray-400 hover:text-white hover:bg-white/5 rounded-lg transition">
                  {label}
                </Link>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}
