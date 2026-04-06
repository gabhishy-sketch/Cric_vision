'use client';
import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ChevronLeft } from 'lucide-react';
import { matchesAPI } from '@/services/api';
import { BallTimelinePanel } from '@/components/scoring/BallTimelinePanel';

export default function ScorecardPage() {
  const params = useParams();
  const matchId = Number(params.id);

  const [match, setMatch] = useState<any>(null);
  const [scorecard, setScorecard] = useState<any>(null);

  useEffect(() => {
    async function load() {
      try {
        const res = await matchesAPI.getMatch(matchId);
        setMatch(res.data);
        setScorecard(res.data.scorecard);
      } catch (e) {
        console.error("Failed to load scorecard", e);
      }
    }
    load();
  }, [matchId]);

  if (!match || !scorecard) {
    return (
      <div className="min-h-screen pt-20 flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-brand-500 border-t-transparent rounded-full animate-spin"/>
      </div>
    );
  }

  const renderInning = (inn: any, num: 1 | 2) => {
    if (!inn) return null;

    // battingTeamName comes directly from inn.batting_team_name (backend-provided).
    // NO derivation from batting_first_id, team_a_id, or team_b_id.
    const battingTeamName = inn.batting_team_name ?? `Innings ${num}`;

    return (
      <div key={num} className="glass-card border border-dark-border rounded-2xl overflow-hidden mb-6">
        {/* Innings Header */}
        <div className="bg-dark-muted border-b border-dark-border p-4 flex justify-between items-center">
          <h3 className="font-bold text-white text-lg">{battingTeamName} {num === 1 ? '1st' : '2nd'} Innings</h3>
          <div className="text-right">
            <span className="text-xl font-black text-white">{inn.total_runs}/{inn.wickets}</span>
            <span className="text-gray-400 text-sm ml-2">({inn.overs} ov)</span>
          </div>
        </div>

        {/* Batting Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-500 uppercase bg-dark-card border-b border-dark-border">
              <tr>
                <th className="px-4 py-3 font-semibold">Batter</th>
                <th className="px-4 py-3 font-semibold">R</th>
                <th className="px-4 py-3 font-semibold">B</th>
                <th className="px-4 py-3 font-semibold">4s</th>
                <th className="px-4 py-3 font-semibold">6s</th>
                <th className="px-4 py-3 font-semibold text-right">SR</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {(inn.batsmen || []).map((b: any, i: number) => (
                <tr key={i} className="hover:bg-dark-muted/50 transition-colors">
                  <td className="px-4 py-3">
                    <p className="font-semibold text-white">{b.name} {b.is_captain && '(C)'}</p>
                    {b.is_out ? (
                      <p className="text-xs text-gray-500">{b.dismissal_text || 'Out'}</p>
                    ) : (
                      <p className="text-xs text-brand-400 font-medium">not out</p>
                    )}
                  </td>
                  <td className="px-4 py-3 font-bold text-white">{b.runs}</td>
                  <td className="px-4 py-3 text-gray-400">{b.balls}</td>
                  <td className="px-4 py-3 text-gray-400">{b.fours || 0}</td>
                  <td className="px-4 py-3 text-gray-400">{b.sixes || 0}</td>
                  <td className="px-4 py-3 text-right text-gray-400">
                    {b.strike_rate ?? '0.00'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Extras Summary */}
        <div className="border-t border-b border-dark-border p-3 px-4 bg-dark-card flex items-center justify-between">
          <span className="text-sm font-bold text-gray-400">EXTRAS</span>
          <span className="text-sm font-semibold text-white">
            {inn.extras?.total || 0} <span className="text-gray-500 text-xs font-normal">
              (wd {inn.extras?.wides || 0}, nb {inn.extras?.no_balls || 0}, b {inn.extras?.byes || 0}, lb {inn.extras?.leg_byes || 0})
            </span>
          </span>
        </div>

        {/* Bowling Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs text-gray-500 uppercase bg-dark-card border-b border-dark-border">
              <tr>
                <th className="px-4 py-3 font-semibold">Bowler</th>
                <th className="px-4 py-3 font-semibold">O</th>
                <th className="px-4 py-3 font-semibold">M</th>
                <th className="px-4 py-3 font-semibold">R</th>
                <th className="px-4 py-3 font-semibold">W</th>
                <th className="px-4 py-3 font-semibold text-right">ECON</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-dark-border">
              {(inn.bowlers || []).map((b: any, i: number) => (
                <tr key={i} className="hover:bg-dark-muted/50 transition-colors">
                  <td className="px-4 py-3 font-semibold text-white">{b.name}</td>
                  <td className="px-4 py-3 text-gray-400">{b.overs}</td>
                  <td className="px-4 py-3 text-gray-400">{b.maidens || 0}</td>
                  <td className="px-4 py-3 text-gray-400">{b.runs_conceded}</td>
                  <td className="px-4 py-3 font-bold text-red-400">{b.wickets}</td>
                  <td className="px-4 py-3 text-right text-gray-400">
                    {b.economy ?? '0.00'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Fall of Wickets */}
        {(inn.fall_of_wickets && inn.fall_of_wickets.length > 0) && (
          <div className="border-t border-dark-border p-4 bg-dark-card/50">
            <h4 className="text-xs font-bold text-gray-500 uppercase tracking-wider mb-2">Fall of Wickets</h4>
            <div className="flex flex-wrap gap-2 text-sm text-gray-400">
              {inn.fall_of_wickets.map((fow: any, i: number) => (
                <span key={i}>
                  <span className="font-semibold text-white">{fow.runs}-{fow.wicket_number}</span>
                  <span className="text-xs"> ({fow.batsman_name}, {fow.over}.{fow.ball})</span>
                  {i < inn.fall_of_wickets.length - 1 && <span className="mx-1 text-gray-600">|</span>}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="min-h-screen pt-20 px-4 max-w-4xl mx-auto pb-10">
      
      {/* Header */}
      <div className="flex items-center gap-4 mb-6">
        <Link href={`/matches/${matchId}`} className="p-2 bg-dark-card border border-dark-border rounded-xl">
          <ChevronLeft className="w-5 h-5 text-gray-400" />
        </Link>
        <div>
          <h1 className="text-xl font-bold font-heading text-white">Full Scorecard</h1>
          <p className="text-sm text-gray-500">
            {match.team_a?.name} vs {match.team_b?.name} • {match.status.replace('_', ' ').toUpperCase()}
          </p>
        </div>
      </div>

      {renderInning(scorecard?.innings?.inning_1, 1)}
      {renderInning(scorecard?.innings?.inning_2, 2)}

      <div className="mt-8">
        <h2 className="text-lg font-bold text-white mb-4 pl-1">Ball Timeline History</h2>
        <BallTimelinePanel matchId={matchId} maxBalls={120} refreshTrigger={0} />
      </div>

    </div>
  );
}
