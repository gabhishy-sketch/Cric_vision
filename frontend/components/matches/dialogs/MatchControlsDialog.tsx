import React, { useState } from 'react';
import { X, Flag } from 'lucide-react';
import { matchLifecycleController } from '@/controllers/match/matchLifecycleController';
import { AbandonMatchDialog } from './AbandonMatchDialog';
import { useAuthStore } from '@/hooks/useAuth';

interface MatchControlsDialogProps {
  match: any;
  onClose: () => void;
  onRefresh: () => void;
}

export function MatchControlsDialog({ match, onClose, onRefresh }: MatchControlsDialogProps) {
  const [loading, setLoading] = useState(false);
  const [showAbandon, setShowAbandon] = useState(false);
  const [showAddScorerModal, setShowAddScorerModal] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedUser, setSelectedUser] = useState<any>(null);
  const user = useAuthStore((state) => state.user);
  
  const canScore = match?.permissions?.can_score ?? false;
  const isOwner = match?.permissions?.is_owner ?? false;

  if (!canScore) return null;

  const [users, setUsers] = useState<any[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(false);

  React.useEffect(() => {
    if (!searchQuery) {
      setUsers([]);
      return;
    }

    const fetchUsers = async () => {
      setLoadingUsers(true);
      try {
        const { userService } = await import('@/services/api/userService');
        const res = await userService.searchUsers(searchQuery);
        setUsers(res.data);
      } catch (e) {
        setUsers([]);
      } finally {
        setLoadingUsers(false);
      }
    };

    const debounce = setTimeout(fetchUsers, 300);
    return () => clearTimeout(debounce);
  }, [searchQuery]);

  const handleAddScorerClick = () => {
    setShowAddScorerModal(true);
  };

  const submitAddScorer = async () => {
    if (!selectedUser) return;
    
    try {
      setLoading(true);
      const { matchService } = await import('@/services/api/matchService');
      const res = await matchService.addScorer(match.id, selectedUser.id);
      alert(res?.data?.message || "Scorer added successfully");
      setShowAddScorerModal(false);
      setSelectedUser(null);
      setSearchQuery('');
      onRefresh();
    } catch (err: any) {
      alert(err.response?.data?.detail || "Failed to add scorer.");
    } finally {
      setLoading(false);
    }
  };

  const handleAbandon = async (reason: string) => {
    try {
      setLoading(true);
      await matchLifecycleController.abandonMatch(match, reason);
      onRefresh();
      onClose();
      setShowAbandon(false);
    } catch (e: any) {
      alert(e.message || 'Failed to abandon match');
      setLoading(false);
    }
  };

  if (showAddScorerModal) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
        <div className="bg-gray-900 border border-dark-border rounded-xl p-6 w-full max-w-sm relative flex flex-col max-h-[90vh]">
          <button 
            onClick={() => {
                setShowAddScorerModal(false);
                setSelectedUser(null);
                setSearchQuery('');
            }}
            className="absolute top-4 right-4 text-gray-400 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>

          <h2 className="text-xl font-bold text-white mb-6 text-center">Add Scorer</h2>

          <input
            type="text"
            placeholder="Search by name or phone"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full bg-gray-800 border border-dark-border rounded-lg p-3 text-white mb-4 focus:outline-none focus:border-brand-500 shrink-0"
          />

          <div className="overflow-y-auto mb-6 flex-1 min-h-[150px] space-y-2 border border-dark-border/50 rounded-lg p-2 bg-gray-800/50">
            {loadingUsers ? (
              <p className="text-gray-500 text-center py-4 text-sm">Searching users...</p>
            ) : users.length === 0 && searchQuery ? (
              <p className="text-gray-500 text-center py-4 text-sm">No users found.</p>
            ) : (
              users.map(u => (
                <button
                  key={u.id}
                  onClick={() => setSelectedUser(u)}
                  className={`w-full flex items-center justify-between p-3 rounded-lg border transition ${
                    selectedUser?.id === u.id 
                      ? 'bg-brand-500/20 border-brand-500 text-brand-400' 
                      : 'bg-gray-800 border-dark-border text-gray-300 hover:bg-gray-700'
                  }`}
                >
                  <div className="flex flex-col items-start gap-1 text-left">
                    <span className="font-bold text-sm">{u.name}</span>
                    <span className="text-xs opacity-70">ID: {u.id} • {u.phone}</span>
                  </div>
                  {selectedUser?.id === u.id && <div className="w-2 h-2 rounded-full bg-brand-500" />}
                </button>
              ))
            )}
          </div>

          <button
            onClick={submitAddScorer}
            disabled={!selectedUser || loading}
            className="w-full shrink-0 py-3 bg-brand-500 hover:bg-brand-600 text-white rounded-lg font-bold transition disabled:opacity-50"
          >
            {loading ? "Adding..." : "Add Selected Scorer"}
          </button>
        </div>
      </div>
    );
  }

  if (showAbandon) {
    return (
      <AbandonMatchDialog 
        loading={loading}
        onConfirm={handleAbandon} 
        onCancel={() => setShowAbandon(false)} 
      />
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-gray-900 border border-dark-border rounded-xl p-6 w-full max-w-sm relative">
        <button 
          onClick={onClose} 
          className="absolute top-4 right-4 text-gray-400 hover:text-white"
        >
          <X className="w-5 h-5" />
        </button>

        <h2 className="text-xl font-bold text-white mb-6 text-center">Match Controls</h2>

        {/* NOTE: Pause/Resume removed — backend state machine does not support these transitions. */}

        <button 
          onClick={() => setShowAbandon(true)} 
          disabled={loading}
          className="w-full py-3 bg-red-600/20 text-red-500 hover:bg-red-600/30 rounded-lg font-bold transition mb-4"
        >
          Abandon Match
        </button>

        {isOwner && (
          <button 
            onClick={handleAddScorerClick} 
            disabled={loading}
            className="w-full py-3 flex items-center justify-center gap-2 bg-brand-500/10 text-brand-400 border border-brand-500/20 hover:bg-brand-500/20 rounded-lg font-bold transition"
          >
            <UserPlus className="w-5 h-5" /> Add Scorer
          </button>
        )}
      </div>
    </div>
  );
}

// Play and UserPlus imports are still required.
import { Play, UserPlus } from 'lucide-react';

