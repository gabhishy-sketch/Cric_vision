'use client';

interface Player {
  player_id: number;
  name: string;
}

interface NextBatsmanDialogProps {
  squad: Player[];
  nonStrikerId: number | null;
  onSelect: (playerId: number) => void;
}

export function NextBatsmanDialog({ squad, nonStrikerId, onSelect }: NextBatsmanDialogProps) {
  const availablePlayers = squad.filter((p) => p.player_id !== nonStrikerId);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 animate-in fade-in">
      <div className="bg-dark-card border border-red-500/50 rounded-2xl p-6 w-full max-w-sm shadow-[0_0_30px_rgba(239,68,68,0.2)] slide-in-from-bottom-4">
        <h2 className="text-xl font-black text-white mb-2">New Batsman Needed</h2>
        <p className="text-sm text-gray-400 mb-6">Wicket has fallen. Select the incoming striker to continue scoring.</p>

        <div className="space-y-2 max-h-64 overflow-y-auto pr-2 custom-scrollbar">
          {availablePlayers.length > 0 ? (
            availablePlayers.map((player) => (
              <button
                key={player.player_id}
                onClick={() => onSelect(player.player_id)}
                className="w-full text-left px-4 py-3 bg-gray-800 hover:bg-red-500/20 hover:text-red-400 border border-transparent hover:border-red-500/30 rounded-xl transition-all font-bold text-gray-200"
              >
                {player.name}
              </button>
            ))
          ) : (
            <div className="text-center text-gray-500 py-4">No available players</div>
          )}
        </div>
      </div>
    </div>
  );
}
