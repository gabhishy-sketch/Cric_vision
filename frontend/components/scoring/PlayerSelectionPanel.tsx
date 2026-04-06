/**
 * DO NOT USE — BROKEN — DO NOT WIRE TO PHASE 2
 *
 * KNOWN VIOLATIONS:
 *
 * 1. SQUAD KEY TYPE MISMATCH (lines 40, 47):
 *    squads?.[teamAId] where teamAId is a number.
 *    Backend returns squads with STRING keys (JSON spec).
 *    squads[10] returns undefined when key is "10".
 *    Result: ALL dropdowns are ALWAYS EMPTY.
 *    Fix: use squads[String(progress.batting_team_id)]
 *
 * 2. ALL TEAMS IN ALL DROPDOWNS (lines 40-53):
 *    Both team optgroups appear in every dropdown (striker, non-striker, AND bowler).
 *    Bowler must show ONLY bowling team. Batsman must show ONLY batting team.
 *    Fix: split using progress.batting_team_id and progress.bowling_team_id.
 *
 * 3. FRONTEND PLAYER FILTERING (lines 43, 50):
 *    .filter(p => p.player_id !== filterId) is forbidden business logic.
 *    Backend validates uniqueness. Filter must be removed entirely.
 *
 * THIS FILE MUST NOT BE IMPORTED. REPLACE ENTIRELY IN PHASE 2.
 */
import { useMemo } from 'react';

interface Player {
  player_id: number;
  name: string;
}

interface PlayerSelectionPanelProps {
  match: any;
  squads: Record<string, Player[]>;
  batsmanId: number | null;
  setBatsmanId: (id: number | null) => void;
  nonStrikerId: number | null;
  setNonStrikerId: (id: number | null) => void;
  bowlerId: number | null;
  setBowlerId: (id: number | null) => void;
  isScoringLocked?: boolean;
}

export function PlayerSelectionPanel({
  match,
  squads,
  batsmanId,
  setBatsmanId,
  nonStrikerId,
  setNonStrikerId,
  bowlerId,
  setBowlerId,
  isScoringLocked = false
}: PlayerSelectionPanelProps) {
  
  // Create a flattened array of all players to simplify standard render paths
  // while keeping team groupings for UI
  const teamAId = match?.team_a?.id;
  const teamBId = match?.team_b?.id;
  
  const renderOptions = (filterId?: number | null) => {
    return (
      <>
        {squads?.[teamAId] && (
          <optgroup label={match?.team_a?.name || 'Team A'}>
            {squads[teamAId]
              .filter(p => p.player_id !== filterId)
              .map(p => <option key={p.player_id} value={p.player_id}>{p.name}</option>)}
          </optgroup>
        )}
        {squads?.[teamBId] && (
          <optgroup label={match?.team_b?.name || 'Team B'}>
            {squads[teamBId]
              .filter(p => p.player_id !== filterId)
              .map(p => <option key={p.player_id} value={p.player_id}>{p.name}</option>)}
          </optgroup>
        )}
      </>
    );
  };

  return (
    <div className="glass-card border border-dark-border p-5 rounded-xl mb-5">
      <h3 className="text-sm font-bold text-gray-400 mb-3">Current Players</h3>

      <div className="grid grid-cols-3 gap-3">
        {/* Striker */}
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Striker *</label>
          <select
            value={batsmanId || ''}
            onChange={e => setBatsmanId(e.target.value ? Number(e.target.value) : null)}
            disabled={isScoringLocked}
            className="w-full rounded-lg border border-gray-600 bg-gray-800 text-white p-2 disabled:opacity-50"
          >
            <option value="">Select striker</option>
            {renderOptions()}
          </select>
        </div>

        {/* Non Striker */}
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Non-Striker</label>
          <select
            value={nonStrikerId || ''}
            onChange={e => setNonStrikerId(e.target.value ? Number(e.target.value) : null)}
            disabled={isScoringLocked}
            className="w-full rounded-lg border border-gray-600 bg-gray-800 text-white p-2 disabled:opacity-50"
          >
            <option value="">Select non-striker</option>
            {renderOptions(batsmanId)}
          </select>
        </div>

        {/* Bowler */}
        <div>
          <label className="text-xs text-gray-500 mb-1 block">Bowler *</label>
          <select
            value={bowlerId || ''}
            onChange={e => setBowlerId(e.target.value ? Number(e.target.value) : null)}
            disabled={isScoringLocked}
            className="w-full rounded-lg border border-gray-600 bg-gray-800 text-white p-2 disabled:opacity-50"
          >
            <option value="">Select bowler</option>
            {renderOptions()}
          </select>
        </div>
      </div>
    </div>
  );
}
