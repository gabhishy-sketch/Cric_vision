import React, { useState } from 'react';
import { MoreVertical, Edit2, Trash2, XCircle, Play, PauseCircle, StopCircle, Eye, Download } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { matchLifecycleController } from '@/controllers/match/matchLifecycleController';
import { DeleteMatchDialog } from '@/components/matches/dialogs/DeleteMatchDialog';
import { AbandonMatchDialog } from '@/components/matches/dialogs/AbandonMatchDialog';
import { MatchControlsDialog } from '@/components/matches/dialogs/MatchControlsDialog';
import { useAuthStore } from '@/hooks/useAuth';

interface MatchCardMenuProps {
  match: any;
  onActionComplete: () => void;
}

export function MatchCardMenu({ match, onActionComplete }: MatchCardMenuProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const user = useAuthStore((state) => state.user);
  
  const [showDelete, setShowDelete] = useState(false);
  const [showAbandon, setShowAbandon] = useState(false);
  const [showPauseControls, setShowPauseControls] = useState(false);

  const isOwner = match?.permissions?.is_owner ?? false;

  // Status derived from match.match_state (backend enum) — not from match.status string.
  // DO NOT re-add isPaused: backend state machine has no paused state.
  const matchState = match?.match_state || 'scheduled';
  const isScheduled = matchState === 'scheduled' || matchState === 'toss_pending';
  const isLive = matchState === 'innings_1' || matchState === 'innings_2' || matchState === 'innings_break';
  const isAbandoned = matchState === 'abandoned';
  const isCompleted = matchState === 'completed';

  const handleAction = async (actionFn: () => Promise<any>, successMsg: string) => {
    try {
      setLoading(true);
      await actionFn();
      alert(successMsg);
      onActionComplete();
    } catch (e: any) {
      alert(`Error: ${e.message || 'Failed to perform action'}`);
    } finally {
      setLoading(false);
      setIsOpen(false);
      setShowDelete(false);
    }
  };

  const handleAbandon = async (reason: string) => {
    try {
      setLoading(true);
      await matchLifecycleController.abandonMatch(match, reason);
      alert('Match successfully abandoned');
      onActionComplete();
    } catch (e: any) {
      alert(`Error: ${e.message || 'Failed to abandon match'}`);
    } finally {
      setLoading(false);
      setIsOpen(false);
      setShowAbandon(false);
    }
  };

  const menuButton = (onClick: () => void, icon: React.ReactNode, text: string, colorClass: string = "text-gray-300", borderTop: boolean = false) => (
    <button 
      onClick={() => { setIsOpen(false); onClick(); }}
      className={`w-full flex items-center gap-3 px-4 py-3 text-sm ${colorClass} hover:bg-gray-800 transition ${borderTop ? 'border-t border-dark-border' : ''}`}
    >
      {icon} {text}
    </button>
  );

  return (
    <div className="relative">
      <button 
        onClick={() => setIsOpen(!isOpen)} 
        disabled={loading}
        className="p-2 text-gray-400 hover:text-white rounded-full hover:bg-gray-800 transition shadow-none"
      >
        <MoreVertical className="w-5 h-5" />
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-56 bg-gray-900 border border-dark-border rounded-xl shadow-2xl z-50 overflow-hidden">
          
          {/* SCHEDULED */}
          {isScheduled && (
            isOwner ? (
              <>
                {menuButton(() => router.push(`/matches/${match.id}/edit`), <Edit2 className="w-4 h-4" />, "Edit Match")}
                {menuButton(() => router.push(`/matches/${match.id}/toss`), <Play className="w-4 h-4" />, "Start Match", "text-green-400")}
                {/* cancelMatch removed — endpoint does not exist in backend state machine */}
                {menuButton(() => setShowDelete(true), <Trash2 className="w-4 h-4" />, "Delete Match", "text-red-500", true)}
              </>
            ) : (
              <>
                {menuButton(() => router.push(`/matches/${match.id}/scorecard`), <Eye className="w-4 h-4" />, "View Scorecard", "text-blue-400")}
              </>
            )
          )}

          {/* LIVE */}
          {isLive && (
            isOwner ? (
              <>
                {menuButton(() => router.push(`/matches/${match.id}/score`), <Play className="w-4 h-4" />, "Open Score", "text-green-400")}
                {/* Pause removed — backend state machine has no pause/resume transitions */}
                {menuButton(() => setShowAbandon(true), <StopCircle className="w-4 h-4" />, "Abandon Match", "text-red-400")}
                {menuButton(() => setShowDelete(true), <Trash2 className="w-4 h-4" />, "Delete Match", "text-red-500", true)}
              </>
            ) : (
              <>
                {menuButton(() => router.push(`/matches/${match.id}/scorecard`), <Eye className="w-4 h-4" />, "View Scorecard", "text-blue-400")}
              </>
            )
          )}

          {/* PAUSED state does not exist in backend — section removed */}

          {/* ABANDONED */}
          {isAbandoned && (
            isOwner ? (
              <>
                {menuButton(() => router.push(`/matches/${match.id}/scorecard`), <Eye className="w-4 h-4" />, "View Scorecard", "text-blue-400")}
                {menuButton(() => setShowDelete(true), <Trash2 className="w-4 h-4" />, "Delete Match", "text-red-500", true)}
              </>
            ) : (
              <>
                {menuButton(() => router.push(`/matches/${match.id}/scorecard`), <Eye className="w-4 h-4" />, "View Scorecard", "text-blue-400")}
              </>
            )
          )}

          {/* COMPLETED */}
          {isCompleted && (
            <>
              {menuButton(() => router.push(`/matches/${match.id}/scorecard`), <Eye className="w-4 h-4" />, "View Scorecard", "text-blue-400")}
              {isOwner && menuButton(() => alert('Exporting PDF... feature coming soon.'), <Download className="w-4 h-4" />, "Export Scorecard", "text-gray-300")}
            </>
          )}
          
        </div>
      )}

      {showDelete && (
        <DeleteMatchDialog 
          loading={loading}
          onCancel={() => setShowDelete(false)}
          onConfirm={() => handleAction(() => matchLifecycleController.deleteMatch(match), 'Match Deleted')}
        />
      )}

      {showAbandon && (
        <AbandonMatchDialog 
           loading={loading}
           onCancel={() => setShowAbandon(false)}
           onConfirm={handleAbandon}
        />
      )}

      {showPauseControls && (
        <MatchControlsDialog
           match={match}
           onClose={() => setShowPauseControls(false)}
           onRefresh={onActionComplete}
        />
      )}
    </div>
  );
}
