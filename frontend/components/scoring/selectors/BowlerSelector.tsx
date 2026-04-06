'use client';

/**
 * BowlerSelector — Select the next bowler.
 *
 * CONTRACT:
 * - Receives the FULL bowling team squad from the caller.
 * - Renders ALL players. NO filtering. NO exclusions.
 * - Backend validates the selection (e.g. same bowler bowling consecutive overs).
 * - Squad source: squads[String(progress.bowling_team_id)] — caller's responsibility.
 * - onSelect receives a raw player_id (number). Page stores it as localBowlerId.
 *
 * SHOWS WHEN: progress.striker_id !== null AND progress.non_striker_id !== null
 *             AND progress.current_bowler_id === null
 *
 * FORBIDDEN:
 *   - .filter() on any player array
 *   - Any check on bowling eligibility
 *   - Any API call
 *   - Any local state
 */

interface SquadPlayer {
  player_id: number;
  name: string;
}

interface BowlerSelectorProps {
  /** Full bowling team squad. DO NOT filter before passing. */
  squad: SquadPlayer[];
  onSelect: (playerId: number) => void;
}

export function BowlerSelector({ squad, onSelect }: BowlerSelectorProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-dark-card border border-red-500/40 rounded-2xl p-6 w-full max-w-sm shadow-[0_0_40px_rgba(239,68,68,0.12)]">

        <div className="mb-6">
          <h2 className="text-xl font-black text-white mb-1">Select Bowler</h2>
          <p className="text-sm text-gray-400">
            Choose the bowler for this over.
          </p>
        </div>

        {/* Full bowling squad — no filter */}
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {squad.length > 0 ? (
            squad.map((player) => (
              <button
                key={player.player_id}
                onClick={() => onSelect(player.player_id)}
                className="w-full text-left px-4 py-3 bg-dark-muted hover:bg-red-500/15 border border-dark-border hover:border-red-500/30 rounded-xl transition-all font-semibold text-gray-200 hover:text-white"
              >
                {player.name}
              </button>
            ))
          ) : (
            <div className="text-center text-gray-500 py-6 text-sm">
              No squad data available
            </div>
          )}
        </div>

      </div>
    </div>
  );
}