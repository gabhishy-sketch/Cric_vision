'use client';

/**
 * StrikerSelector — Select the opening/incoming striker.
 *
 * CONTRACT:
 * - Receives the FULL batting team squad from the caller.
 * - Renders ALL players. NO filtering. NO is_out check. NO exclusions.
 * - Backend validates the selection. Frontend does not.
 * - Squad source: squads[String(progress.batting_team_id)] — caller's responsibility.
 * - onSelect receives a raw player_id (number). Page stores it as localStrikerId.
 *
 * SHOWS WHEN: progress.striker_id === null
 *
 * FORBIDDEN:
 *   - .filter() on any player array
 *   - Any check on p.is_out, p.batting.is_out, or any status field
 *   - Any API call
 *   - Any local state
 */

interface SquadPlayer {
  player_id: number;
  name: string;
}

interface StrikerSelectorProps {
  /** Full batting team squad. DO NOT filter before passing. */
  squad: SquadPlayer[];
  onSelect: (playerId: number) => void;
}

export function StrikerSelector({ squad, onSelect }: StrikerSelectorProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="bg-dark-card border border-brand-500/40 rounded-2xl p-6 w-full max-w-sm shadow-[0_0_40px_rgba(0,255,136,0.15)]">

        <div className="mb-6">
          <h2 className="text-xl font-black text-white mb-1">Select Striker</h2>
          <p className="text-sm text-gray-400">
            Choose the batsman who will face the next ball.
          </p>
        </div>

        {/* Full squad — no filter */}
        <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
          {squad.length > 0 ? (
            squad.map((player) => (
              <button
                key={player.player_id}
                onClick={() => onSelect(player.player_id)}
                className="w-full text-left px-4 py-3 bg-dark-muted hover:bg-brand-500/15 border border-dark-border hover:border-brand-500/40 rounded-xl transition-all font-semibold text-gray-200 hover:text-white"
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