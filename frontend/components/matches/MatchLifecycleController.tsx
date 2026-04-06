import { useEffect, useState, useMemo } from 'react';
import { matchesAPI } from '@/services/api';
import { TossSelector } from './TossSelector';
import { ScoringPanel } from './ScoringPanel';
import { Scoreboard } from './Scoreboard';
import { BallTimeline } from './BallTimeline';
import { PlayerSelectors } from './PlayerSelectors';
import { MatchTimeline } from './MatchTimeline';

interface ControllerProps {
  matchId: number;
  matchData: any;
  scorecard: any;
  onRefresh: () => void;
  timelineRefreshTrigger?: number;
}

export function MatchLifecycleController({
  matchId,
  matchData,
  scorecard,
  onRefresh,
  timelineRefreshTrigger = 0,
}: ControllerProps) {
  const [loading, setLoading] = useState(false);
  const [squads, setSquads] = useState<Record<number, { player_id: number; name: string; batting?: { is_out?: boolean } }[]> | null>(null);

  const [strikerId, setStrikerId] = useState<number | null>(null);
  const [nonStrikerId, setNonStrikerId] = useState<number | null>(null);
  const [bowlerId, setBowlerId] = useState<number | null>(null);

  useEffect(() => {
    if (['innings_1', 'innings_2'].includes(matchData?.match_state)) {
      matchesAPI.getSquad(matchId).then((res) => setSquads(res.data.squads ?? {}));
    }
  }, [matchId, matchData?.match_state]);

  const playerMap = useMemo(() => {
    if (!squads) return {};
    const map: Record<number, string> = {};
    Object.values(squads).forEach((list) => {
      list?.forEach((p) => { map[p.player_id] = p.name; });
    });
    return map;
  }, [squads]);

  const handleStartMatch = async () => {
    setLoading(true);
    try {
      await matchesAPI.startMatch(matchId);
      onRefresh();
    } catch (err) {
      alert('Failed to start match');
    } finally {
      setLoading(false);
    }
  };

  const handleStartSecondInnings = async () => {
    setLoading(true);
    try {
      await matchesAPI.startSecondInnings(matchId);
      // Reset local scoring selection
      setStrikerId(null);
      setNonStrikerId(null);
      setBowlerId(null);
      onRefresh();
    } catch (err) {
      alert('Failed to start second innings');
    } finally {
      setLoading(false);
    }
  };

  const state = matchData?.match_state || 'scheduled';

  // 1️⃣ SCHEDULED
  if (state === 'scheduled') {
    return (
      <div className="glass-card border border-dark-border p-8 rounded-2xl text-center mb-6">
        <h2 className="text-2xl font-black text-white mb-2">Match Not Started</h2>
        <p className="text-gray-400 mb-6">Ensure playing XIs are set before starting the match.</p>
        <button
          onClick={handleStartMatch}
          disabled={loading}
          className="px-8 py-4 bg-brand-500 hover:bg-brand-600 text-white font-black text-lg rounded-xl btn-glow transition disabled:opacity-50"
        >
          {loading ? 'Starting...' : 'Start Match'}
        </button>
      </div>
    );
  }

  // 2️⃣ TOSS PENDING
  if (state === 'toss_pending') {
    return <TossSelector matchId={matchId} teamA={matchData.team_a} teamB={matchData.team_b} onComplete={onRefresh} />;
  }

  // 3️⃣ INNINGS BREAK
  if (state === 'innings_break') {
    const target =
      scorecard?.innings?.inning_2?.target ??
      (scorecard?.innings?.inning_1 ? (scorecard.innings.inning_1.total_runs + 1) : null);
    return (
      <div className="glass-card border border-dark-border p-8 rounded-2xl text-center mb-6">
        <h2 className="text-2xl font-black text-gold-400 mb-2">Innings Break</h2>
        <p className="text-gray-400 mb-6">
          First innings completed. Target: {target ?? '—'}
        </p>
        <button
          onClick={handleStartSecondInnings}
          disabled={loading}
          className="px-8 py-4 bg-brand-500 hover:bg-brand-600 text-white font-black text-lg rounded-xl btn-glow transition disabled:opacity-50"
        >
          {loading ? 'Starting...' : 'Start 2nd Innings'}
        </button>
      </div>
    );
  }

  // 4️⃣ COMPLETED — hide scoring, show result + timeline
  if (state === 'completed') {
    const inn1 = scorecard?.innings?.inning_1;
    const inn2 = scorecard?.innings?.inning_2;
    return (
      <div className="mb-6 space-y-6">
        <div className="glass-card border border-brand-500/30 bg-brand-500/5 p-8 rounded-2xl text-center">
          <h2 className="text-3xl font-black text-white mb-2">Match Finished</h2>
          <p className="text-xl text-brand-400 font-bold mb-4">{matchData.result}</p>
          {(inn1 || inn2) && (
            <div className="flex flex-wrap justify-center gap-6 text-sm text-gray-400 mb-6">
              {inn1 && (
                <span>
                  {matchData.batting_first_id === matchData.team_a_id ? matchData.team_a?.name : matchData.team_b?.name}{' '}
                  {inn1.total_runs}/{inn1.wickets} ({inn1.overs})
                </span>
              )}
              {inn2 && (
                <span>
                  {matchData.batting_first_id === matchData.team_a_id ? matchData.team_b?.name : matchData.team_a?.name}{' '}
                  {inn2.total_runs}/{inn2.wickets} ({inn2.overs})
                </span>
              )}
            </div>
          )}
        </div>
        <BallTimeline matchId={matchId} refreshTrigger={timelineRefreshTrigger} maxBalls={60} />
        <MatchTimeline matchId={matchId} refreshTrigger={timelineRefreshTrigger} />
      </div>
    );
  }

  // 5️⃣ ACTIVE INNINGS (1 or 2)
  const isBattingActive = state === 'innings_1' || state === 'innings_2';

  if (isBattingActive) {


    const currentInningNum = state === 'innings_1' ? 1 : 2;
    const currentInnData = currentInningNum === 1 ? scorecard?.innings?.inning_1 : scorecard?.innings?.inning_2;
    const trigger = (currentInnData?.total_runs ?? 0) + (currentInnData?.wickets ?? 0) * 10;

    return (
      <div className="mb-6 space-y-6">
        {/* Professional scoreboard at top */}
        <Scoreboard
          match={matchData}
          scorecard={scorecard}
          currentInning={currentInningNum as 1 | 2}
          strikerId={null}
          nonStrikerId={null}
          bowlerId={null}
          playerMap={playerMap}
          target={currentInningNum === 2 ? scorecard?.innings?.inning_2?.target : undefined}
        />

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <BallTimeline matchId={matchId} refreshTrigger={trigger + timelineRefreshTrigger} maxBalls={24} />
          <MatchTimeline matchId={matchId} refreshTrigger={trigger + timelineRefreshTrigger} />
        </div>
      </div>
    );
  }

  return null;
}
