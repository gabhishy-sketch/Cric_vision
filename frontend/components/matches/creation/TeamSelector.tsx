'use client';
import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { X, Users, Loader2, Check, Plus } from 'lucide-react';
import { teamsAPI } from '@/services/api';

export interface Team { id: number; name: string; city: string; player_count?: number; }

export function TeamSelector({
  label, selected, onSelect, exclude,
}: {
  label: string; selected: Team | null; onSelect: (t: Team) => void; exclude?: number;
}) {
  const [myTeams, setMyTeams]     = useState<Team[]>([]);
  const [playedIn, setPlayedIn]   = useState<Team[]>([]);
  const [creating, setCreating]   = useState(false);
  const [loading, setLoading]     = useState(true);
  const [newName, setNewName]     = useState('');
  const [newCity, setNewCity]     = useState('');
  const [saving, setSaving]       = useState(false);
  const [err, setErr]             = useState('');

  useEffect(() => {
    teamsAPI.myTeams()
      .then(r => {
        setMyTeams((r.data.my_teams || []).filter((t: Team) => t.id !== exclude));
        setPlayedIn((r.data.played_in || []).filter((t: Team) => t.id !== exclude));
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [exclude]);

  const handleCreate = async () => {
    if (!newName.trim() || !newCity.trim()) { setErr('Name and city are required'); return; }
    setSaving(true); setErr('');
    try {
      const r = await teamsAPI.createTeam({ name: newName.trim(), city: newCity.trim(), add_self: true });
      const team: Team = { id: r.data.team_id, name: newName.trim(), city: newCity.trim() };
      setMyTeams(prev => [team, ...prev]);
      onSelect(team);
      setCreating(false);
      setNewName(''); setNewCity('');
    } catch (e: any) {
      setErr(e.response?.data?.detail || 'Failed to create team');
    } finally { setSaving(false); }
  };

  const renderTeamBtn = (t: Team) => (
    <button key={t.id} onClick={() => onSelect(t)}
      className={`w-full p-4 rounded-xl border text-left transition-all duration-200 mb-2 last:mb-0 ${
        selected?.id === t.id
          ? 'border-brand-500 bg-brand-500/10'
          : 'border-dark-border hover:border-brand-500/40 hover:bg-brand-500/5'
      }`}>
      <p className="font-semibold text-white text-sm">{t.name}</p>
      <p className="text-gray-500 text-xs">{t.city}{t.player_count !== undefined ? ` • ${t.player_count} players` : ''}</p>
    </button>
  );

  return (
    <div>
      <h2 className="text-xl font-bold text-white mb-1">{label}</h2>
      <p className="text-gray-500 text-sm mb-5">Select a team or create a new one</p>

      {selected && (
        <div className="mb-4 p-4 border border-brand-500/40 bg-brand-500/10 rounded-xl flex items-center justify-between">
          <div>
            <p className="font-bold text-white">{selected.name}</p>
            <p className="text-gray-500 text-xs">{selected.city}</p>
          </div>
          <button onClick={() => onSelect(null as any)} className="text-gray-500 hover:text-red-400">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {loading ? <div className="space-y-2 mb-4">{[1,2].map(i => <div key={i} className="skeleton h-16 rounded-xl" />)}</div>
        : (myTeams.length === 0 && playedIn.length === 0) && !creating ? (
          <div className="text-center py-8 text-gray-500 mb-4">
            <Users className="w-10 h-10 mx-auto mb-2 opacity-40" />
            <p className="text-sm mb-3">You haven't created or played in any teams yet.</p>
          </div>
        ) : (
          <div className="max-h-64 overflow-y-auto pr-1 mb-4">
            {myTeams.length > 0 && (
              <div className="mb-4">
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">My Teams</p>
                {myTeams.map(renderTeamBtn)}
              </div>
            )}
            {playedIn.length > 0 && (
              <div>
                <p className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Teams Played For (Opponents)</p>
                {playedIn.map(renderTeamBtn)}
              </div>
            )}
          </div>
        )
      }

      {/* Inline team creation */}
      <AnimatePresence>
        {creating && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }} className="mb-4 p-4 border border-dark-border rounded-xl bg-dark-muted">
            <p className="text-sm font-medium text-white mb-3">Create New Team</p>
            {err && <p className="text-red-400 text-xs mb-2">{err}</p>}
            <input value={newName} onChange={e => setNewName(e.target.value)} placeholder="Team name *"
              className="w-full px-4 py-2.5 bg-dark-card border border-dark-border rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-brand-500 mb-2" />
            <input value={newCity} onChange={e => setNewCity(e.target.value)} placeholder="City *"
              className="w-full px-4 py-2.5 bg-dark-card border border-dark-border rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-brand-500 mb-3" />
            <div className="flex gap-2">
              <button onClick={handleCreate} disabled={saving}
                className="flex-1 py-2 bg-brand-500 hover:bg-brand-600 text-white text-sm font-medium rounded-xl transition flex items-center justify-center gap-2">
                {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Check className="w-3 h-3" />}
                {saving ? 'Creating...' : 'Create'}
              </button>
              <button onClick={() => { setCreating(false); setErr(''); }}
                className="px-4 py-2 border border-dark-border text-gray-400 text-sm rounded-xl hover:text-white transition">
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button onClick={() => setCreating(true)}
        className="w-full py-3 border border-dashed border-brand-500/40 rounded-xl text-brand-400 text-sm font-medium hover:border-brand-500 hover:bg-brand-500/5 transition flex items-center justify-center gap-2">
        <Plus className="w-4 h-4" /> Create New Team
      </button>
    </div>
  );
}
