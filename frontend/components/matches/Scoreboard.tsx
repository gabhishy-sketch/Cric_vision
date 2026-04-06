'use client';

interface ScoreboardProps {
  match: { team_a?: { id: number; name: string }; team_b?: { id: number; name: string } };
  scorecard: { innings?: { inning_1?: InningData; inning_2?: InningData } } | null;
  currentInning: 1 | 2;
  battingTeamName?: string | null;
  strikerId?: number | null;
  nonStrikerId?: number | null;
  bowlerId?: number | null;
  playerMap?: Record<number, string>;
  target?: number | null;
}

interface InningData {
  total_runs: number;
  wickets: number;
  overs: string;
  current_run_rate?: number;
  required_run_rate?: number;
  runs_needed?: number;
  batsmen?: { player_id: number; name: string; runs: number; balls: number }[];
  bowlers?: { player_id: number; name: string }[];
}

export function Scoreboard({
  match,
  scorecard,
  currentInning,
  battingTeamName,
  strikerId,
  nonStrikerId,
  bowlerId,
  playerMap = {},
  target,
}: ScoreboardProps) {
  const inn = currentInning === 1
    ? scorecard?.innings?.inning_1
    : scorecard?.innings?.inning_2;

  // battingTeamName is provided by caller from progress.batting_team_id → squads lookup.
  // NO derivation from batting_first_id here.

  const getName = (id: number) => playerMap[id] ?? `Player ${id}`;

  if (!inn) {
    return (
      <div className="glass-card border border-dark-border p-5 rounded-2xl">
        <div className="text-gray-500 text-sm font-medium">
          {battingTeamName ?? '—'} — Innings {currentInning} not started
        </div>
      </div>
    );
  }

  return (
    <div className="glass-card border border-dark-border rounded-2xl overflow-hidden">
      {/* Main score line: Team 45/2 (5.3) */}
      <div className="p-5 border-b border-dark-border">
        <div className="flex flex-wrap items-baseline gap-3">
          <span className="text-lg font-bold text-white">{battingTeamName}</span>
          <span className="text-4xl font-black text-white tabular-nums">
            {inn.total_runs}
          </span>
          <span className="text-2xl font-bold text-gray-400">/</span>
          <span className="text-2xl font-bold text-gray-400">{inn.wickets}</span>
          <span className="text-gray-500 font-medium">({inn.overs})</span>
          {target != null && currentInning === 2 && (
            <span className="text-amber-400 text-sm font-semibold ml-auto">
              Target {target}
            </span>
          )}
        </div>
        <div className="flex gap-4 mt-2 text-sm text-gray-500">
          <span>CRR: {inn.current_run_rate ?? 0}</span>
          {inn.required_run_rate != null && (
            <span className="text-amber-400">RRR: {inn.required_run_rate}</span>
          )}
          {inn.runs_needed != null && (
            <span className="text-gold-400">Need {inn.runs_needed} runs</span>
          )}
        </div>
      </div>

      {/* Striker, Non-striker, Bowler */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-0 divide-y sm:divide-y-0 sm:divide-x divide-dark-border">
        <div className="p-4">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
            Striker
          </div>
          {strikerId != null ? (
            <div className="text-white font-semibold">{getName(strikerId)}</div>
          ) : (
            <div className="text-gray-500 text-sm">—</div>
          )}
          {strikerId != null && inn.batsmen && (
            <div className="text-xs text-brand-400 mt-0.5">
              {inn.batsmen.find((b) => b.player_id === strikerId)?.runs ?? 0} (
              {inn.batsmen.find((b) => b.player_id === strikerId)?.balls ?? 0})
            </div>
          )}
        </div>
        <div className="p-4">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
            Non-striker
          </div>
          {nonStrikerId != null ? (
            <div className="text-white font-semibold">{getName(nonStrikerId)}</div>
          ) : (
            <div className="text-gray-500 text-sm">—</div>
          )}
          {nonStrikerId != null && inn.batsmen && (
            <div className="text-xs text-gray-400 mt-0.5">
              {inn.batsmen.find((b) => b.player_id === nonStrikerId)?.runs ?? 0} (
              {inn.batsmen.find((b) => b.player_id === nonStrikerId)?.balls ?? 0})
            </div>
          )}
        </div>
        <div className="p-4">
          <div className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-1">
            Bowler
          </div>
          {bowlerId != null ? (
            <div className="text-red-400 font-semibold">{getName(bowlerId)}</div>
          ) : (
            <div className="text-gray-500 text-sm">—</div>
          )}
        </div>
      </div>
    </div>
  );
}
