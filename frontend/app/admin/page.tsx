'use client';
import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Shield, Users, Activity, Trophy, Swords, Zap } from 'lucide-react';
import { adminAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';
import { useRouter } from 'next/navigation';

export default function AdminPage() {
  const { user, isAuthenticated } = useAuthStore();
  const router = useRouter();
  const [stats, setStats] = useState<any>(null);
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'admin') {
      router.push('/');
      return;
    }
    Promise.all([adminAPI.getStats(), adminAPI.getUsers()])
      .then(([s, u]) => { setStats(s.data); setUsers(u.data); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [isAuthenticated, user, router]);

  const toggleUser = async (userId: number) => {
    await adminAPI.toggleUser(userId);
    setUsers(prev => prev.map(u => u.id === userId ? { ...u, is_active: !u.is_active } : u));
  };

  if (!user || user.role !== 'admin') return null;

  const statCards = stats ? [
    { label: 'Total Users', value: stats.total_users, icon: Users, color: 'text-blue-400', bg: 'bg-blue-500/10' },
    { label: 'Total Players', value: stats.total_players, icon: Users, color: 'text-brand-400', bg: 'bg-brand-500/10' },
    { label: 'Total Teams', value: stats.total_teams, icon: Users, color: 'text-purple-400', bg: 'bg-purple-500/10' },
    { label: 'Total Matches', value: stats.total_matches, icon: Swords, color: 'text-gold-400', bg: 'bg-gold-500/10' },
    { label: 'Live Matches', value: stats.live_matches, icon: Activity, color: 'text-red-400', bg: 'bg-red-500/10' },
    { label: 'Tournaments', value: stats.total_tournaments, icon: Trophy, color: 'text-orange-400', bg: 'bg-orange-500/10' },
    { label: 'Total Balls', value: (stats.total_balls_recorded || 0).toLocaleString(), icon: Zap, color: 'text-teal-400', bg: 'bg-teal-500/10' },
  ] : [];

  return (
    <div className="min-h-screen pt-20 px-4 max-w-7xl mx-auto pb-10">
      <div className="flex items-center gap-3 mb-8">
        <div className="w-10 h-10 bg-gold-500/20 rounded-xl flex items-center justify-center">
          <Shield className="w-5 h-5 text-gold-400" />
        </div>
        <div>
          <h1 className="text-3xl font-black text-white">Admin Dashboard</h1>
          <p className="text-gray-500 text-sm">Platform overview & user management</p>
        </div>
      </div>

      {/* Platform Stats */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[1,2,3,4,5,6,7].map(i => <div key={i} className="skeleton h-24 rounded-xl" />)}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {statCards.map(({ label, value, icon: Icon, color, bg }, i) => (
            <motion.div
              key={label}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
              className="glass-card border border-dark-border p-5 stat-card"
            >
              <div className={`w-9 h-9 rounded-xl ${bg} flex items-center justify-center mb-3`}>
                <Icon className={`w-4 h-4 ${color}`} />
              </div>
              <div className={`text-2xl font-black ${color}`}>{value}</div>
              <div className="text-gray-500 text-xs mt-1">{label}</div>
            </motion.div>
          ))}
        </div>
      )}

      {/* User Management */}
      <div className="glass-card border border-dark-border rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-dark-border flex items-center justify-between">
          <h2 className="font-bold text-white flex items-center gap-2">
            <Users className="w-4 h-4 text-brand-400" /> User Management
          </h2>
          <span className="text-xs text-gray-500">{users.length} users</span>
        </div>
        <div className="overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th className="text-left">Username</th>
                <th className="text-left">Email</th>
                <th>Role</th>
                <th>Status</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {users.map((u: any) => (
                <tr key={u.id}>
                  <td className="font-medium text-white">@{u.username}</td>
                  <td className="text-gray-400 text-sm">{u.email}</td>
                  <td className="text-center">
                    <span className={`text-xs px-2 py-0.5 rounded font-medium border ${
                      u.role === 'admin' ? 'bg-gold-500/20 text-gold-400 border-gold-500/20' : 'bg-blue-500/20 text-blue-400 border-blue-500/20'
                    }`}>{u.role}</span>
                  </td>
                  <td className="text-center">
                    <span className={`text-xs font-medium ${u.is_active ? 'text-brand-400' : 'text-red-400'}`}>
                      {u.is_active ? '● Active' : '● Inactive'}
                    </span>
                  </td>
                  <td className="text-center">
                    <button
                      onClick={() => toggleUser(u.id)}
                      className={`text-xs px-3 py-1 rounded-lg border transition ${
                        u.is_active
                          ? 'border-red-500/30 text-red-400 hover:bg-red-500/10'
                          : 'border-brand-500/30 text-brand-400 hover:bg-brand-500/10'
                      }`}
                    >
                      {u.is_active ? 'Deactivate' : 'Activate'}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
