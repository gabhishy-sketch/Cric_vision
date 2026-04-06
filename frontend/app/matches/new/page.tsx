'use client';
import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ChevronRight, ChevronLeft, Swords, Check,
  Loader2, X, AlertTriangle, Trophy, MapPin, Calendar
} from 'lucide-react';
import { matchesAPI, tournamentsAPI } from '@/services/api';
import { useAuthStore } from '@/hooks/useAuth';
import Link from 'next/link';

import { TeamSelector, Team } from '@/components/matches/creation/TeamSelector';
import { SquadSelector } from '@/components/matches/creation/SquadSelector';
import { WizardStepper } from '@/components/matches/creation/WizardStepper';

const MATCH_TYPES   = ['T20', 'T10', 'ODI', 'Test', 'Box Cricket', 'Custom'];
const OVERS_OPTIONS = [1, 2, 3, 5, 6, 7, 8, 10, 12, 15, 20, 25, 30, 35, 40, 50];

// ─── Main Wizard ─────────────────────────────────────────────────────────────
export default function NewMatchWizard() {
  const router        = useRouter();
  const { isAuthenticated } = useAuthStore();

  const [step, setStep] = useState(1);
  const [teamA,  setTeamA]  = useState<Team | null>(null);
  const [teamB,  setTeamB]  = useState<Team | null>(null);
  const [squadA, setSquadA] = useState<number[]>([]);
  const [squadB, setSquadB] = useState<number[]>([]);

  // Match config
  const [matchType,     setMatchType]     = useState('T20');
  const [overs,         setOvers]         = useState(20);
  const [city,          setCity]          = useState('');
  const [ground,        setGround]        = useState('');
  const [matchDatetime, setMatchDatetime] = useState('');
  const [tournamentId,  setTournamentId]  = useState('');
  const [tournaments,   setTournaments]   = useState<any[]>([]);

  const [submitting, setSubmitting] = useState(false);
  const [error,      setError]      = useState('');
  const [createdMatchId, setCreatedMatchId] = useState<number | null>(null);

  useEffect(() => {
    if (!isAuthenticated) { router.push('/login'); return; }
    tournamentsAPI.listTournaments().then(r => setTournaments(r.data || [])).catch(() => {});
  }, [isAuthenticated, router]);

  const canProceed = () => {
    if (step === 1) return !!teamA;
    if (step === 2) return squadA.length >= 1;
    if (step === 3) return !!teamB;
    if (step === 4) return squadB.length >= 1;
    return true;
  };

  const handleCreate = async () => {
    if (!teamA || !teamB) return;
    setSubmitting(true); setError('');
    try {
      // Step 1: Create the match
      const res = await matchesAPI.createMatch({
        team_a_id:      teamA.id,
        team_b_id:      teamB.id,
        overs,
        match_type:     matchType,
        city:           city || undefined,
        ground:         ground || undefined,
        match_datetime: matchDatetime ? new Date(matchDatetime).toISOString() : undefined,
        tournament_id:  tournamentId ? Number(tournamentId) : undefined,
      });
      const matchId = res.data.match_id;

      // Step 2: Set squads (non-blocking failures OK — match already created)
      await Promise.allSettled([
        squadA.length > 0 && matchesAPI.setSquad(matchId, { team_id: teamA.id, player_ids: squadA }),
        squadB.length > 0 && matchesAPI.setSquad(matchId, { team_id: teamB.id, player_ids: squadB }),
      ]);

      setCreatedMatchId(matchId);
      setStep(7);
    } catch (e: any) {
      setError(e.response?.data?.detail || 'Failed to create match. Please check your teams and try again.');
    } finally { setSubmitting(false); }
  };

  const slideVariants = {
    enter:  { x: 40,  opacity: 0 },
    center: { x: 0,   opacity: 1 },
    exit:   { x: -40, opacity: 0 },
  };

  return (
    <div className="min-h-screen pt-20 px-4 pb-10">
      <div className="max-w-2xl mx-auto">
        <div className="glass-card border border-dark-border p-6 sm:p-8 rounded-2xl">
          {/* Header */}
          <div className="flex items-center gap-3 mb-6">
            <div className="w-10 h-10 bg-brand-500/20 rounded-xl flex items-center justify-center">
              <Swords className="w-5 h-5 text-brand-400" />
            </div>
            <div>
              <h1 className="text-2xl font-black text-white">Start a Match</h1>
              <p className="text-gray-500 text-sm">Set up your game step by step</p>
            </div>
          </div>

          <WizardStepper step={step} />

          {error && (
            <div className="mb-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2 text-red-400 text-sm">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
              <button onClick={() => setError('')} className="ml-auto"><X className="w-4 h-4" /></button>
            </div>
          )}

          <AnimatePresence mode="wait">
            <motion.div key={step} variants={slideVariants} initial="enter" animate="center" exit="exit"
              transition={{ duration: 0.2 }}>

              {/* ── Step 1: Team A ── */}
              {step === 1 && (
                <TeamSelector label="Select Team A" selected={teamA} onSelect={setTeamA} exclude={teamB?.id} />
              )}

              {/* ── Step 2: Team A Squad ── */}
              {step === 2 && teamA && (
                <SquadSelector team={teamA} selected={squadA} onChange={setSquadA} />
              )}

              {/* ── Step 3: Team B ── */}
              {step === 3 && (
                <TeamSelector label="Select Team B" selected={teamB} onSelect={setTeamB} exclude={teamA?.id} />
              )}

              {/* ── Step 4: Team B Squad ── */}
              {step === 4 && teamB && (
                <SquadSelector team={teamB} selected={squadB} onChange={setSquadB} />
              )}

              {/* ── Step 5: Match Setup ── */}
              {step === 5 && (
                <div>
                  <h2 className="text-xl font-bold text-white mb-1">Match Configuration</h2>
                  <p className="text-gray-500 text-sm mb-5">Configure the match settings</p>
                  <div className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Match Type</label>
                        <select value={matchType} onChange={e => setMatchType(e.target.value)}
                          className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-brand-500 transition">
                          {MATCH_TYPES.map(m => <option key={m} value={m}>{m}</option>)}
                        </select>
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Overs</label>
                        <select value={overs} onChange={e => setOvers(Number(e.target.value))}
                          className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-brand-500 transition">
                          {OVERS_OPTIONS.map(o => <option key={o} value={o}>{o} overs</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-4">
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">
                          <MapPin className="w-3.5 h-3.5 inline mr-1" />City
                        </label>
                        <input value={city} onChange={e => setCity(e.target.value)} placeholder="e.g. Mumbai"
                          className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition" />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-400 mb-1.5">Ground / Venue</label>
                        <input value={ground} onChange={e => setGround(e.target.value)} placeholder="e.g. Wankhede"
                          className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white placeholder-gray-600 focus:outline-none focus:border-brand-500 transition" />
                      </div>
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1.5">
                        <Calendar className="w-3.5 h-3.5 inline mr-1" />Date & Time
                      </label>
                      <input type="datetime-local" value={matchDatetime} onChange={e => setMatchDatetime(e.target.value)}
                        className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-brand-500 transition" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-400 mb-1.5">
                        <Trophy className="w-3.5 h-3.5 inline mr-1" />Tournament (optional)
                      </label>
                      <select value={tournamentId} onChange={e => setTournamentId(e.target.value)}
                        className="w-full px-4 py-3 bg-dark-muted border border-dark-border rounded-xl text-white focus:outline-none focus:border-brand-500 transition">
                        <option value="">No tournament</option>
                        {tournaments.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              {/* ── Step 6: Confirm ── */}
              {step === 6 && (
                <div>
                  <h2 className="text-xl font-bold text-white mb-1">Confirm Match</h2>
                  <p className="text-gray-500 text-sm mb-5">Review everything before starting</p>
                  <div className="space-y-4">
                    {/* Teams comparison */}
                    <div className="grid grid-cols-2 gap-4">
                      {[{team: teamA, squad: squadA, color: 'brand'}, {team: teamB, squad: squadB, color: 'purple'}].map(
                        ({ team, squad, color }) => (
                          <div key={team!.id} className={`p-4 rounded-xl border border-${color}-500/30 bg-${color}-500/5`}>
                            <p className={`font-bold text-white text-sm mb-0.5`}>{team!.name}</p>
                            <p className="text-gray-500 text-xs mb-2">{team!.city}</p>
                            <p className={`text-xs font-medium text-${color === 'brand' ? 'brand' : 'purple'}-400`}>
                              {squad.length} player{squad.length !== 1 ? 's' : ''} selected
                            </p>
                          </div>
                        )
                      )}
                    </div>
                    {/* Match details */}
                    <div className="p-4 border border-dark-border rounded-xl space-y-2">
                      {[
                        ['Match Type', matchType],
                        ['Overs', `${overs} overs per side`],
                        city  && ['City', city],
                        ground && ['Ground', ground],
                        matchDatetime && ['Date', new Date(matchDatetime).toLocaleString()],
                      ].filter(Boolean).map(([k, v]: any) => (
                        <div key={k} className="flex justify-between text-sm">
                          <span className="text-gray-500">{k}</span>
                          <span className="text-white font-medium">{v}</span>
                        </div>
                      ))}
                    </div>
                    <div className="p-3 bg-gold-500/5 border border-gold-500/20 rounded-xl text-xs text-gold-400">
                      🏏 After creating the match, you'll be redirected to record the toss and start scoring.
                    </div>
                  </div>
                </div>
              )}

              {/* ── Step 7: Done ── */}
              {step === 7 && createdMatchId && (
                <div className="text-center py-4">
                  <div className="w-20 h-20 bg-brand-500/20 rounded-full flex items-center justify-center mx-auto mb-5">
                    <Check className="w-10 h-10 text-brand-400" />
                  </div>
                  <h2 className="text-2xl font-black text-white mb-2">Match Created! 🏏</h2>
                  <p className="text-gray-500 mb-6">
                    {teamA?.name} vs {teamB?.name} — {overs} overs {matchType}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3 justify-center">
                    <Link href={`/matches/${createdMatchId}/toss`}
                      className="flex items-center justify-center gap-2 px-8 py-3.5 bg-brand-500 hover:bg-brand-600 text-white font-bold rounded-xl transition btn-glow">
                      <Swords className="w-4 h-4" /> Go to Toss →
                    </Link>
                    <button onClick={() => { setStep(1); setTeamA(null); setTeamB(null); setSquadA([]); setSquadB([]); setCreatedMatchId(null); }}
                      className="px-6 py-3.5 border border-dark-border text-gray-400 hover:text-white text-sm font-medium rounded-xl transition">
                      Create Another
                    </button>
                  </div>
                </div>
              )}

            </motion.div>
          </AnimatePresence>

          {/* Navigation */}
          {step < 7 && (
            <div className="flex items-center justify-between mt-8 pt-6 border-t border-dark-border">
              <button
                onClick={() => setStep(s => Math.max(1, s - 1))}
                className={`flex items-center gap-2 px-5 py-2.5 border border-dark-border text-gray-400 hover:text-white rounded-xl transition text-sm font-medium ${step === 1 ? 'invisible' : ''}`}>
                <ChevronLeft className="w-4 h-4" /> Back
              </button>

              {step < 6 ? (
                <button
                  onClick={() => setStep(s => s + 1)}
                  disabled={!canProceed()}
                  className="flex items-center gap-2 px-6 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold rounded-xl transition btn-glow text-sm">
                  Next <ChevronRight className="w-4 h-4" />
                </button>
              ) : step === 6 ? (
                <button
                  onClick={handleCreate}
                  disabled={submitting}
                  className="flex items-center gap-2 px-8 py-2.5 bg-brand-500 hover:bg-brand-600 disabled:opacity-50 text-white font-bold rounded-xl transition btn-glow">
                  {submitting ? <><Loader2 className="w-4 h-4 animate-spin" />Creating...</> : <>🏏 Start Match</>}
                </button>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
