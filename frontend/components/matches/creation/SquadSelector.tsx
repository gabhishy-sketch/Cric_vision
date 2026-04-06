'use client';
import { useState, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Loader2, Plus, Check } from 'lucide-react';
import { teamsAPI, playersAPI } from '@/services/api';
import { Team } from './TeamSelector';

export interface Player  { id: number; name: string; player_role: string; is_ghost: boolean; phone?: string; }

export function SquadSelector({
  team, selected, onChange,
}: {
  team: Team; selected: number[]; onChange: (ids: number[]) => void;
}) {
  const [players, setPlayers]   = useState<Player[]>([]);
  const [query, setQuery]       = useState('');
  const [results, setResults]   = useState<Player[]>([]);
  const [searching, setSearching] = useState(false);
  const [creating, setCreating] = useState(false);
  const [ghostName, setGhostName] = useState('');
  const [ghostPhone, setGhostPhone] = useState('');
  const [saving, setSaving]     = useState(false);
  const [err, setErr]           = useState('');

  useEffect(() => {
    teamsAPI.getTeam(team.id)
      .then(r => setPlayers(r.data.players || []))
      .catch(() => {});
  }, [team.id]);

  const search = useCallback(async (q: string) => {
    if (q.length < 2) { setResults([]); return; }
    setSearching(true);
    try {
      const r = await playersAPI.searchPlayers(q, true);
      setResults((r.data || []).filter((p: Player) => !players.find(ep => ep.id === p.id)));
    } catch {} finally { setSearching(false); }
  }, [players]);

  useEffect(() => {
    const t = setTimeout(() => search(query), 300);
    return () => clearTimeout(t);
  }, [query, search]);

  const addToRoster = async (p: Player) => {
    try {
      await teamsAPI.addPlayer(team.id, { player_id: p.id });
      setPlayers(prev => [...prev, p]);
      setResults(prev => prev.filter(r => r.id !== p.id));
      setQuery('');
    } catch (e: any) {
      setPlayers(prev => prev.find(ep => ep.id === p.id) ? prev : [...prev, p]);
    }
  };

  const createGhost = async () => {
    if (!ghostName.trim()) { setErr('Name required'); return; }
    setSaving(true); setErr('');
    try {
      const r = await playersAPI.createPlayer({ name: ghostName.trim(), phone: ghostPhone.trim() || '' });
      const ghost: Player = { id: r.data.id, name: ghostName.trim(), player_role: 'all_rounder', is_ghost: true };
      await teamsAPI.addPlayer(team.id, { player_id: ghost.id }).catch(() => {});
      setPlayers(prev => [...prev, ghost]);
      toggle(ghost.id);
      setCreating(false); setGhostName(''); setGhostPhone('');
    } catch (e: any) {
      setErr(e.response?.data?.detail || 'Failed to create player');
    } finally { setSaving(false); }
  };

  const toggle = (id: number) =>
    onChange(selected.includes(id) ? selected.filter(x => x !== id) : [...selected, id]);

  return (
    <div>
      <div className="flex items-center justify-between mb-1">
        <h2 className="text-xl font-bold text-white">{team.name} — Playing XI</h2>
        <span className={`text-sm font-bold px-3 py-1 rounded-full ${selected.length === 11 ? 'bg-brand-500/20 text-brand-400' : 'bg-dark-muted text-gray-500'}`}>
          {selected.length}/11
        </span>
      </div>
      <p className="text-gray-500 text-sm mb-4">Select up to 11 players. Ghost players can be added without accounts.</p>

      {/* Existing roster */}
      <div className="space-y-2 max-h-48 overflow-y-auto pr-1 mb-4">
        {players.length === 0 && <p className="text-gray-600 text-sm text-center py-4">No players in roster yet. Search or add ghost players below.</p>}
        {players.map(p => (
          <button key={p.id} onClick={() => toggle(p.id)}
            className={`w-full p-3 rounded-xl border text-left flex items-center justify-between transition-all ${
              selected.includes(p.id) ? 'border-brand-500 bg-brand-500/10' : 'border-dark-border hover:border-brand-500/30'
            }`}>
            <div className="flex items-center gap-3">
              <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                selected.includes(p.id) ? 'border-brand-500 bg-brand-500' : 'border-dark-border'
              }`}>
                {selected.includes(p.id) && <Check className="w-3 h-3 text-white" />}
              </div>
              <div>
                <p className="text-sm font-medium text-white">{p.name}{p.is_ghost && <span className="ml-2 text-xs text-gold-400 bg-gold-500/10 px-1.5 py-0.5 rounded">Ghost</span>}</p>
                <p className="text-xs text-gray-500 capitalize">{p.player_role?.replace('_', ' ')}</p>
              </div>
            </div>
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="relative mb-3">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500" />
        <input value={query} onChange={e => setQuery(e.target.value)}
          placeholder="Search players by name or phone..."
          className="w-full pl-9 pr-4 py-2.5 bg-dark-muted border border-dark-border rounded-xl text-white text-sm placeholder-gray-600 focus:outline-none focus:border-brand-500" />
        {searching && <Loader2 className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 animate-spin text-gray-500" />}
      </div>
      {results.length > 0 && (
        <div className="mb-3 border border-dark-border rounded-xl overflow-hidden">
          {results.slice(0, 5).map(p => (
            <button key={p.id} onClick={() => addToRoster(p)}
              className="w-full p-3 flex items-center justify-between hover:bg-brand-500/5 transition border-b border-dark-border last:border-0 text-left">
              <div>
                <p className="text-sm text-white">{p.name}</p>
                <p className="text-xs text-gray-500">{p.player_role}</p>
              </div>
              <Plus className="w-4 h-4 text-brand-400" />
            </button>
          ))}
        </div>
      )}

      {/* Add ghost player */}
      <AnimatePresence>
        {creating && (
          <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }} className="mb-3 p-4 border border-dark-border rounded-xl bg-dark-muted">
            <p className="text-sm font-medium text-gold-400 mb-2">Add Ghost Player</p>
            {err && <p className="text-red-400 text-xs mb-2">{err}</p>}
            <input value={ghostName} onChange={e => setGhostName(e.target.value)} placeholder="Player name *"
              className="w-full px-3 py-2 bg-dark-card border border-dark-border rounded-xl text-white text-sm mb-2 placeholder-gray-600 focus:outline-none focus:border-brand-500" />
            <input value={ghostPhone} onChange={e => setGhostPhone(e.target.value)} placeholder="Phone (optional — for auto-linking)"
              className="w-full px-3 py-2 bg-dark-card border border-dark-border rounded-xl text-white text-sm mb-3 placeholder-gray-600 focus:outline-none focus:border-brand-500" />
            <div className="flex gap-2">
              <button onClick={createGhost} disabled={saving}
                className="flex-1 py-2 bg-gold-500/80 hover:bg-gold-500 text-black text-sm font-bold rounded-xl transition flex items-center justify-center gap-1">
                {saving ? <Loader2 className="w-3 h-3 animate-spin" /> : <Plus className="w-3 h-3" />}
                Add Ghost Player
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
        className="w-full py-2.5 border border-dashed border-gold-500/30 rounded-xl text-gold-400 text-sm hover:border-gold-500/60 transition flex items-center justify-center gap-2">
        <Plus className="w-4 h-4" /> Add Ghost Player (no account needed)
      </button>
    </div>
  );
}
