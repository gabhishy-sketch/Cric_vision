'use client';

interface PublicScoreboardProps {
  match: any;
  scorecard: any;
}

export function PublicScoreboard({ match, scorecard }: PublicScoreboardProps) {
  const inn1 = scorecard?.innings?.inning_1;
  const inn2 = scorecard?.innings?.inning_2;

  if (!inn1 && !inn2) return null;

  return (
    <div className="glass-card border border-dark-border p-6 rounded-2xl mb-6">
      {inn1 && (
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-400 text-sm font-medium">
              {match.batting_first_id === match.team_a_id
                ? match.team_a?.name
                : match.team_b?.name}{' '}
              (1st Innings)
            </h3>
            <span className="text-gray-500 text-sm">{inn1.overs} ov</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-black text-white">{inn1.total_runs}</span>
            <span className="text-2xl font-bold text-gray-400">/{inn1.wickets}</span>
            <span className="text-sm text-gray-500 ml-2">CRR: {inn1.current_run_rate}</span>
          </div>
        </div>
      )}

      {inn2 && (
        <div className="border-t border-dark-border pt-4">
          <div className="flex items-center justify-between mb-2">
            <h3 className="text-gray-400 text-sm font-medium">
              {match.batting_first_id !== match.team_a_id
                ? match.team_a?.name
                : match.team_b?.name}{' '}
              (2nd Innings)
            </h3>
            <span className="text-gray-500 text-sm">{inn2.overs} ov</span>
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-5xl font-black text-white">{inn2.total_runs}</span>
            <span className="text-2xl font-bold text-gray-400">/{inn2.wickets}</span>
          </div>
        </div>
      )}
    </div>
  );
}
