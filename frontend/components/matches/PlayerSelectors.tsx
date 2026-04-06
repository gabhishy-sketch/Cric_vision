'use client';

interface SquadPlayer {
  player_id: number;
  name: string;
  batting?: { is_out?: boolean };
}

interface PlayerSelectorsProps {
  battingSquad: SquadPlayer[];
  bowlingSquad: SquadPlayer[];
  strikerId: number | null;
  nonStrikerId: number | null;
  bowlerId: number | null;
  onStrikerChange: (id: number | null) => void;
  onNonStrikerChange: (id: number | null) => void;
  onBowlerChange: (id: number | null) => void;
  disabled?: boolean;
}

export function PlayerSelectors({
  battingSquad,
  bowlingSquad,
  strikerId,
  nonStrikerId,
  bowlerId,
  onStrikerChange,
  onNonStrikerChange,
  onBowlerChange,
  disabled = false,
}: PlayerSelectorsProps) {
  const battingOptions = battingSquad.filter((p) => !p.batting?.is_out);
  const nonStrikerOptions = battingOptions.filter((p) => p.player_id !== strikerId);

  return (
    <div className="glass-card border border-dark-border p-4 rounded-2xl overflow-x-auto">
      <div className="flex flex-col sm:flex-row gap-4 min-w-0">
        <div className="flex-1 min-w-[140px]">
          <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">
            Striker
          </label>
          <select
            value={strikerId ?? ''}
            onChange={(e) => onStrikerChange(e.target.value ? Number(e.target.value) : null)}
            disabled={disabled}
            className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2.5 text-sm text-white focus:border-brand-500 focus:ring-1 focus:ring-brand-500 outline-none disabled:opacity-60"
          >
            <option value="">Select batsman</option>
            {battingOptions.map((p) => (
              <option key={p.player_id} value={p.player_id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[140px]">
          <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">
            Non-striker
          </label>
          <select
            value={nonStrikerId ?? ''}
            onChange={(e) => onNonStrikerChange(e.target.value ? Number(e.target.value) : null)}
            disabled={disabled}
            className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2.5 text-sm text-white focus:border-brand-500 outline-none disabled:opacity-60"
          >
            <option value="">Select batsman</option>
            {nonStrikerOptions.map((p) => (
              <option key={p.player_id} value={p.player_id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1 min-w-[140px]">
          <label className="block text-xs font-bold text-gray-500 mb-1.5 uppercase tracking-wider">
            Bowler
          </label>
          <select
            value={bowlerId ?? ''}
            onChange={(e) => onBowlerChange(e.target.value ? Number(e.target.value) : null)}
            disabled={disabled}
            className="w-full bg-dark-bg border border-dark-border rounded-lg px-3 py-2.5 text-sm text-white focus:border-red-500 focus:ring-1 focus:ring-red-500 outline-none disabled:opacity-60"
          >
            <option value="">Select bowler</option>
            {bowlingSquad.map((p) => (
              <option key={p.player_id} value={p.player_id}>
                {p.name}
              </option>
            ))}
          </select>
        </div>
      </div>
    </div>
  );
}
