'use client';

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MoreVertical, Play, Eye, Trash2, Flag, Radio } from 'lucide-react';
import { matchesAPI } from '@/services/api';
import { useParams, useRouter } from 'next/navigation';

interface MatchActionsMenuProps {
  matchData: any;
  onRefresh?: () => void;
}

export function MatchActionsMenu({ matchData, onRefresh }: MatchActionsMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [loading, setLoading] = useState(false);
  
  const params = useParams();
  const router = useRouter();
  const matchId = Number(params.id);

  const handleResumeScoring = () => {
    router.push(`/matches/${matchId}/score`);
    setIsOpen(false);
  };

  const handleViewScorecard = () => {
    router.push(`/matches/${matchId}`);
    setIsOpen(false);
  };

  const handleDeleteMatch = async () => {
    setLoading(true);
    try {
      await matchesAPI.deleteMatch(matchId);
      router.push('/matches');
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to delete match');
    } finally {
      setLoading(false);
      setShowDeleteModal(false);
      setIsOpen(false);
    }
  };

  const handleAbandonMatch = async () => {
    setLoading(true);
    try {
      await matchesAPI.abandonMatch(matchId);
      onRefresh?.();
    } catch (error: any) {
      alert(error.response?.data?.detail || 'Failed to abandon match');
    } finally {
      setLoading(false);
      setIsOpen(false);
    }
  };

  const handleStartStreaming = () => {
    // TODO: Implement streaming functionality
    alert('Streaming feature coming soon!');
    setIsOpen(false);
  };

  const canDelete = ['scheduled', 'toss_pending'].includes(matchData?.match_state);
  const canAbandon = !['completed', 'abandoned'].includes(matchData?.match_state);

  return (
    <>
      <div className="relative">
        {/* Menu Button */}
        <button
          onClick={() => setIsOpen(!isOpen)}
          className="p-2 rounded-lg text-gray-400 hover:text-white hover:bg-dark-card border border-transparent hover:border-dark-border transition"
        >
          <MoreVertical className="w-5 h-5" />
        </button>

        {/* Dropdown Menu */}
        <AnimatePresence>
          {isOpen && (
            <>
              {/* Backdrop */}
              <div
                className="fixed inset-0 z-40"
                onClick={() => setIsOpen(false)}
              />
              
              {/* Menu */}
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: -10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95, y: -10 }}
                transition={{ duration: 0.15 }}
                className="absolute right-0 top-12 w-56 glass-card border border-dark-border rounded-xl p-2 z-50"
              >
                <div className="text-xs font-bold text-gray-500 px-3 py-2 uppercase tracking-wider">
                  Match Actions
                </div>
                
                {/* Resume Scoring */}
                {['innings_1', 'innings_2'].includes(matchData?.match_state) && (
                  <button
                    onClick={handleResumeScoring}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:text-white hover:bg-dark-card transition"
                  >
                    <Play className="w-4 h-4 text-brand-400" />
                    Resume scoring
                  </button>
                )}

                {/* View Scorecard */}
                <button
                  onClick={handleViewScorecard}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:text-white hover:bg-dark-card transition"
                >
                  <Eye className="w-4 h-4 text-blue-400" />
                  View scorecard
                </button>

                {/* Start Streaming */}
                <button
                  onClick={handleStartStreaming}
                  className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:text-green-400 hover:bg-green-500/10 transition"
                >
                  <Radio className="w-4 h-4" />
                  Start streaming
                </button>

                {/* Abandon Match */}
                {canAbandon && (
                  <button
                    onClick={handleAbandonMatch}
                    disabled={loading}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:text-amber-400 hover:bg-amber-500/10 transition disabled:opacity-50"
                  >
                    <Flag className="w-4 h-4" />
                    {loading ? 'Abandoning...' : 'Abandon match'}
                  </button>
                )}

                {/* Delete Match */}
                {canDelete && (
                  <button
                    onClick={() => setShowDeleteModal(true)}
                    className="w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm text-gray-300 hover:text-red-400 hover:bg-red-500/10 transition"
                  >
                    <Trash2 className="w-4 h-4" />
                    Delete match
                  </button>
                )}
              </motion.div>
            </>
          )}
        </AnimatePresence>
      </div>

      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteModal && (
          <>
            {/* Backdrop */}
            <div className="fixed inset-0 bg-black/50 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ duration: 0.2 }}
                className="glass-card border border-dark-border rounded-2xl p-6 max-w-sm w-full"
              >
                <h3 className="text-lg font-bold text-white mb-3">Delete this match?</h3>
                <p className="text-gray-400 text-sm mb-6">This action cannot be undone.</p>
                
                <div className="flex gap-3">
                  <button
                    onClick={() => setShowDeleteModal(false)}
                    disabled={loading}
                    className="flex-1 py-2.5 px-4 bg-dark-card border border-dark-border text-gray-300 rounded-lg hover:text-white transition disabled:opacity-50"
                  >
                    Cancel
                  </button>
                  <button
                    onClick={handleDeleteMatch}
                    disabled={loading}
                    className="flex-1 py-2.5 px-4 bg-red-600 hover:bg-red-700 text-white rounded-lg font-medium transition disabled:opacity-50"
                  >
                    {loading ? 'Deleting...' : 'Delete Match'}
                  </button>
                </div>
              </motion.div>
            </div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
