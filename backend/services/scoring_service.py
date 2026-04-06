from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_, func
from typing import List, Dict, Any, Optional
from database.models import BallEvent, Match, Player, Team, MatchPlayer, PlayerStats


async def get_player_batting_stats(player_id: int, db: AsyncSession) -> Dict:
    result = await db.execute(
        select(BallEvent).where(BallEvent.batsman_id == player_id)
    )
    events = result.scalars().all()

    if not events:
        return {
            "matches": 0, "innings": 0, "total_runs": 0, "balls_faced": 0,
            "highest_score": 0, "average": 0, "strike_rate": 0,
            "fours": 0, "sixes": 0, "fifties": 0, "hundreds": 0, "not_outs": 0
        }

    # Group by match
    match_innings = {}
    for e in events:
        key = (e.match_id, e.inning)
        if key not in match_innings:
            match_innings[key] = {"runs": 0, "balls": 0, "dismissed": False, "fours": 0, "sixes": 0}
        if not e.is_wide:
            match_innings[key]["runs"] += e.runs
            match_innings[key]["balls"] += 1
            if e.runs == 4:
                match_innings[key]["fours"] += 1
            if e.runs == 6:
                match_innings[key]["sixes"] += 1
        if e.is_wicket and e.dismissal_type and e.batsman_id == player_id:
            match_innings[key]["dismissed"] = True

    innings_list = list(match_innings.values())
    total_runs = sum(i["runs"] for i in innings_list)
    total_balls = sum(i["balls"] for i in innings_list)
    dismissals = sum(1 for i in innings_list if i["dismissed"])
    not_outs = len(innings_list) - dismissals
    highest_score = max(i["runs"] for i in innings_list) if innings_list else 0
    fours = sum(i["fours"] for i in innings_list)
    sixes = sum(i["sixes"] for i in innings_list)
    fifties = sum(1 for i in innings_list if 50 <= i["runs"] < 100)
    hundreds = sum(1 for i in innings_list if i["runs"] >= 100)

    return {
        "matches": len(set(e.match_id for e in events)),
        "innings": len(innings_list),
        "total_runs": total_runs,
        "balls_faced": total_balls,
        "highest_score": highest_score,
        "average": round(total_runs / dismissals, 2) if dismissals > 0 else total_runs,
        "strike_rate": round(total_runs / total_balls * 100, 2) if total_balls > 0 else 0,
        "fours": fours,
        "sixes": sixes,
        "fifties": fifties,
        "hundreds": hundreds,
        "not_outs": not_outs,
        "dismissals": dismissals,
    }


async def get_player_bowling_stats(player_id: int, db: AsyncSession) -> Dict:
    result = await db.execute(
        select(BallEvent).where(BallEvent.bowler_id == player_id)
    )
    events = result.scalars().all()

    if not events:
        return {
            "matches": 0, "innings": 0, "overs": 0, "runs_given": 0,
            "wickets": 0, "average": 0, "economy": 0, "strike_rate": 0,
            "best_bowling": "0/0", "four_wicket_hauls": 0, "five_wicket_hauls": 0
        }

    match_innings = {}
    for e in events:
        key = (e.match_id, e.inning)
        if key not in match_innings:
            match_innings[key] = {"runs": 0, "balls": 0, "wickets": 0}
        match_innings[key]["runs"] += e.runs + e.extra_runs
        if not e.is_wide and not e.is_no_ball:
            match_innings[key]["balls"] += 1
        if e.is_wicket:
            match_innings[key]["wickets"] += 1

    innings_list = list(match_innings.values())
    total_runs = sum(i["runs"] for i in innings_list)
    total_balls = sum(i["balls"] for i in innings_list)
    total_wickets = sum(i["wickets"] for i in innings_list)
    four_wkts = sum(1 for i in innings_list if i["wickets"] >= 4)
    five_wkts = sum(1 for i in innings_list if i["wickets"] >= 5)
    best = max(innings_list, key=lambda x: (x["wickets"], -x["runs"])) if innings_list else {"wickets": 0, "runs": 0}

    return {
        "matches": len(set(e.match_id for e in events)),
        "innings": len(innings_list),
        "overs": round(total_balls / 6, 1),
        "runs_given": total_runs,
        "wickets": total_wickets,
        "average": round(total_runs / total_wickets, 2) if total_wickets > 0 else 0,
        "economy": round(total_runs / (total_balls / 6), 2) if total_balls > 0 else 0,
        "strike_rate": round(total_balls / total_wickets, 2) if total_wickets > 0 else 0,
        "best_bowling": f"{best['wickets']}/{best['runs']}",
        "four_wicket_hauls": four_wkts,
        "five_wicket_hauls": five_wkts,
    }


async def _batch_get_players(player_ids: set, db: AsyncSession) -> Dict[int, Player]:
    """Fetch multiple players in one query and return id->player dict."""
    if not player_ids:
        return {}
    result = await db.execute(select(Player).where(Player.id.in_(player_ids)))
    return {p.id: p for p in result.scalars().all()}


async def compute_scorecard(match_id: int, db: AsyncSession) -> Dict:
    match_result = await db.execute(select(Match).where(Match.id == match_id))
    match = match_result.scalar_one_or_none()
    if not match:
        return {}

    innings_data = {}

    for inning in [1, 2]:
        events_result = await db.execute(
            select(BallEvent).where(
                and_(BallEvent.match_id == match_id, BallEvent.inning == inning)
            ).order_by(BallEvent.over_number, BallEvent.ball_number)
        )
        events = events_result.scalars().all()

        if not events:
            innings_data[f"inning_{inning}"] = None
            continue

        # Totals
        total_runs = sum(e.runs + e.extra_runs for e in events)
        wickets = sum(1 for e in events if e.is_wicket)
        legal_balls = sum(1 for e in events if not e.is_wide and not e.is_no_ball)
        overs_completed = legal_balls // 6
        balls_remaining = legal_balls % 6
        overs_string = f"{overs_completed}.{balls_remaining}"

        # Batting stats per player
        batsman_stats = {}
        for e in events:
            bid = e.batsman_id
            if bid not in batsman_stats:
                batsman_stats[bid] = {"runs": 0, "balls": 0, "fours": 0, "sixes": 0, "dismissed": False, "dismissal_type": None}
            if not e.is_wide:
                # Ball faced only on legal deliveries (not no-ball)
                if not e.is_no_ball:
                    batsman_stats[bid]["balls"] += 1
                # Batsman gets runs ONLY if not bye/leg-bye
                if not e.is_bye and not e.is_leg_bye:
                    batsman_stats[bid]["runs"] += e.runs
                    if e.runs == 4:
                        batsman_stats[bid]["fours"] += 1
                    if e.runs == 6:
                        batsman_stats[bid]["sixes"] += 1
            # Step 5.1: Wicket attribution using dismissed_player_id
            if e.is_wicket and e.dismissal_type:
                if e.dismissal_type == DismissalType.run_out:
                    dismissed_id = e.dismissed_player_id or e.batsman_id  # fallback
                else:
                    dismissed_id = e.batsman_id  # non-runout = always striker
                # Ensure dismissed player has a stats entry
                if dismissed_id not in batsman_stats:
                    batsman_stats[dismissed_id] = {"runs": 0, "balls": 0, "fours": 0, "sixes": 0, "dismissed": False, "dismissal_type": None}
                batsman_stats[dismissed_id]["dismissed"] = True
                batsman_stats[dismissed_id]["dismissal_type"] = e.dismissal_type.value

        # Bowling stats per player
        bowler_stats = {}
        for e in events:
            bid = e.bowler_id
            if bid not in bowler_stats:
                bowler_stats[bid] = {"runs": 0, "balls": 0, "wickets": 0, "wides": 0, "no_balls": 0}
            # Bowler charged for bat runs + extras, but NOT bye/leg-bye runs
            if e.is_bye or e.is_leg_bye:
                bowler_stats[bid]["runs"] += e.extra_runs
            else:
                bowler_stats[bid]["runs"] += e.runs + e.extra_runs
            if not e.is_wide and not e.is_no_ball:
                bowler_stats[bid]["balls"] += 1
            if e.is_wide:
                bowler_stats[bid]["wides"] += 1
            if e.is_no_ball:
                bowler_stats[bid]["no_balls"] += 1
            if e.is_wicket and (not e.dismissal_type or e.dismissal_type not in (
                DismissalType.run_out, DismissalType.retired_hurt, DismissalType.obstructing
            )):
                bowler_stats[bid]["wickets"] += 1

        # BATCH fetch all player names in ONE query instead of N queries
        all_player_ids = set(batsman_stats.keys()) | set(bowler_stats.keys())
        players_map = await _batch_get_players(all_player_ids, db)

        # Enrich batsmen
        enriched_batsmen = []
        for pid, stats in batsman_stats.items():
            p = players_map.get(pid)
            sr = round(stats["runs"] / stats["balls"] * 100, 2) if stats["balls"] > 0 else 0
            enriched_batsmen.append({
                "player_id": pid,
                "name": p.name if p else f"Player {pid}",
                **stats,
                "strike_rate": sr,
            })

        # Enrich bowlers
        enriched_bowlers = []
        for pid, stats in bowler_stats.items():
            p = players_map.get(pid)
            overs_bowl = f"{stats['balls'] // 6}.{stats['balls'] % 6}"
            economy = round(stats["runs"] / (stats["balls"] / 6), 2) if stats["balls"] > 0 else 0
            enriched_bowlers.append({
                "player_id": pid,
                "name": p.name if p else f"Player {pid}",
                "overs": overs_bowl,
                "runs": stats["runs"],
                "wickets": stats["wickets"],
                "economy": economy,
                "wides": stats["wides"],
                "no_balls": stats["no_balls"],
            })

        # Current run rate
        overs_decimal = overs_completed + balls_remaining / 6
        crr = round(total_runs / overs_decimal, 2) if overs_decimal > 0 else 0

        innings_data[f"inning_{inning}"] = {
            "total_runs": total_runs,
            "wickets": wickets,
            "overs": overs_string,
            "legal_balls": legal_balls,
            "current_run_rate": crr,
            "batsmen": enriched_batsmen,
            "bowlers": enriched_bowlers,
        }

    # Required run rate for inning 2
    if innings_data.get("inning_1") and innings_data.get("inning_2"):
        inn1 = innings_data["inning_1"]
        inn2 = innings_data["inning_2"]
        target = inn1["total_runs"] + 1
        runs_needed = target - inn2["total_runs"]
        overs_remaining = (match.overs * 6 - inn2["legal_balls"]) / 6
        rrr = round(runs_needed / overs_remaining, 2) if overs_remaining > 0 else 0
        innings_data["inning_2"]["target"] = target
        innings_data["inning_2"]["runs_needed"] = runs_needed
        innings_data["inning_2"]["required_run_rate"] = rrr

    return {
        "match_id": match_id,
        "overs": match.overs,
        "innings": innings_data,
    }


async def get_team_stats(team_id: int, db: AsyncSession) -> Dict:
    """Get team's win/loss record and overall stats"""
    matches_result = await db.execute(
        select(Match).where(
            ((Match.team_a_id == team_id) | (Match.team_b_id == team_id)) &
            (Match.status == "completed")
        )
    )
    matches = matches_result.scalars().all()

    wins = sum(1 for m in matches if m.winner_id == team_id)
    losses = len(matches) - wins
    win_pct = round(wins / len(matches) * 100, 1) if matches else 0

    return {
        "matches_played": len(matches),
        "wins": wins,
        "losses": losses,
        "win_percentage": win_pct,
    }


async def compute_phase_analysis(match_id: int, inning: int, db: AsyncSession) -> Dict:
    """Analyze powerplay, middle overs, death overs"""
    events_result = await db.execute(
        select(BallEvent).where(
            and_(BallEvent.match_id == match_id, BallEvent.inning == inning)
        )
    )
    events = events_result.scalars().all()

    phases = {
        "powerplay": {"overs": "1-6", "runs": 0, "wickets": 0, "balls": 0},
        "middle": {"overs": "7-15", "runs": 0, "wickets": 0, "balls": 0},
        "death": {"overs": "16-20", "runs": 0, "wickets": 0, "balls": 0},
    }

    for e in events:
        ov = e.over_number
        if 1 <= ov <= 6:
            phase = "powerplay"
        elif 7 <= ov <= 15:
            phase = "middle"
        else:
            phase = "death"
        phases[phase]["runs"] += e.runs + e.extra_runs
        if not e.is_wide and not e.is_no_ball:
            phases[phase]["balls"] += 1
        if e.is_wicket:
            phases[phase]["wickets"] += 1

    for phase in phases.values():
        overs_d = phase["balls"] / 6
        phase["run_rate"] = round(phase["runs"] / overs_d, 2) if overs_d > 0 else 0

    return phases


async def compute_partnership_stats(match_id: int, inning: int, db: AsyncSession) -> List[Dict]:
    """Compute partnership runs between pairs of batsmen"""
    events_result = await db.execute(
        select(BallEvent).where(
            and_(BallEvent.match_id == match_id, BallEvent.inning == inning)
        ).order_by(BallEvent.over_number, BallEvent.ball_number)
    )
    events = events_result.scalars().all()

    partnerships = []
    current = {"batsman1": None, "batsman2": None, "runs": 0, "balls": 0}

    for e in events:
        if current["batsman1"] is None:
            current["batsman1"] = e.batsman_id
        if e.non_striker_id and current["batsman2"] is None:
            current["batsman2"] = e.non_striker_id

        current["runs"] += e.runs + e.extra_runs
        if not e.is_wide and not e.is_no_ball:
            current["balls"] += 1

        if e.is_wicket:
            partnerships.append({
                "batsman1_id": current["batsman1"],
                "batsman2_id": current["batsman2"],
                "runs": current["runs"],
                "balls": current["balls"],
            })
            current = {"batsman1": None, "batsman2": None, "runs": 0, "balls": 0}

    if current["runs"] > 0:
        partnerships.append(current)

    return partnerships


async def detect_highlights(match_id: int, db: AsyncSession) -> List[Dict]:
    """Auto-detect match highlights"""
    highlights = []
    events_result = await db.execute(
        select(BallEvent).where(BallEvent.match_id == match_id)
        .order_by(BallEvent.over_number, BallEvent.ball_number)
    )
    events = events_result.scalars().all()

    if not events:
        return highlights

    # Collect all player IDs we'll need in advance
    player_ids_needed = set()
    batsman_runs_preview = {}
    batsman_milestones_preview = set()
    for e in events:
        player_ids_needed.add(e.batsman_id)
        player_ids_needed.add(e.bowler_id)

    # BATCH fetch all players in ONE query
    players_map = await _batch_get_players(player_ids_needed, db)

    # Track batsman runs
    batsman_runs = {}
    batsman_milestones = set()
    over_runs = {}

    for e in events:
        key = (e.inning, e.batsman_id)
        batsman_runs[key] = batsman_runs.get(key, 0) + (e.runs if not e.is_wide else 0)

        for milestone in [50, 100, 150]:
            if batsman_runs[key] >= milestone and (key, milestone) not in batsman_milestones:
                batsman_milestones.add((key, milestone))
                p = players_map.get(e.batsman_id)
                highlights.append({
                    "type": "MILESTONE",
                    "description": f"🏏 {p.name if p else 'Batsman'} scores {milestone} runs!",
                    "inning": e.inning,
                    "over": e.over_number,
                })

        if e.is_wicket:
            bowler = players_map.get(e.bowler_id)
            batsman = players_map.get(e.batsman_id)
            highlights.append({
                "type": "WICKET",
                "description": f"🎯 {bowler.name if bowler else 'Bowler'} dismisses {batsman.name if batsman else 'Batsman'}!",
                "inning": e.inning,
                "over": e.over_number,
                "dismissal_type": e.dismissal_type.value if e.dismissal_type else None,
            })

        over_key = (e.inning, e.over_number)
        over_runs[over_key] = over_runs.get(over_key, 0) + e.runs + e.extra_runs

    # Best over
    if over_runs:
        best_over = max(over_runs, key=lambda k: over_runs[k])
        highlights.append({
            "type": "BEST_OVER",
            "description": f"⚡ Biggest over! Over {best_over[1]} in inning {best_over[0]}: {over_runs[best_over]} runs",
        })

    return highlights


# ─────────────────────────────────────────────
# Deterministic State Reconstruction
# ─────────────────────────────────────────────

async def recalculate_score(match_id: int, db: AsyncSession):
    """
    Rebuild completely deterministic MatchState, MatchProgress, Innings, 
    and MatchPlayer stats entirely from chronological BallEvents.
    Used for UNDO operations and corruption recovery.
    """
    from database.models import Match, MatchPlayer, Innings, MatchProgress, MatchState

    # Fetch ball events in exact order
    events_res = await db.execute(
        select(BallEvent)
        .where(BallEvent.match_id == match_id)
        .order_by(BallEvent.id.asc())
    )
    events = events_res.scalars().all()

    # Reset Innings runs, wickets, overs, balls to 0
    in_res = await db.execute(select(Innings).where(Innings.match_id == match_id))
    innings_list = in_res.scalars().all()
    in_map = {i.innings_number: i for i in innings_list}
    for i in innings_list:
        i.runs = 0
        i.wickets = 0
        i.overs = 0.0
        i.balls = 0
        i.is_completed = False

    # Reset MatchPlayer stats to 0 (excluding static squad config: team_id, position)
    mp_res = await db.execute(select(MatchPlayer).where(MatchPlayer.match_id == match_id))
    for mp in mp_res.scalars().all():
        mp.runs = 0
        mp.balls_faced = 0
        mp.fours = 0
        mp.sixes = 0
        mp.is_out = False
        mp.dismissal_type = None
        
        mp.overs_bowled = 0.0
        mp.balls_bowled = 0
        mp.runs_conceded = 0
        mp.wickets = 0
        mp.wides = 0
        mp.no_balls = 0
        
        mp.catches = 0
        mp.runouts = 0
        mp.stumpings = 0

    # Reset MatchProgress
    prog_res = await db.execute(
        select(MatchProgress).where(MatchProgress.match_id == match_id).with_for_update()
    )
    progress = prog_res.scalar_one_or_none()
    
    # We will simulate the match to re-populate progress
    if progress:
        progress.current_over = 0
        progress.current_ball = 0

    # Let's import the same logical updater to stay DRY, but run it iteratively
    from services.match_service import update_player_match_stats

    # Simulated runtime tracking
    curr_inning = 1
    
    for ball in events:
        curr_inning = ball.inning
        # Update map tracking
        inning = in_map.get(curr_inning)
        if not inning: continue
        
        # 1. Update MatchPlayer stats
        await update_player_match_stats(match_id, ball, db)
        
        # Phase 4: NO aggregate mutations on inning.runs/wickets/balls/overs.
        # BallEvent is the single source of truth — compute_scorecard() derives values.

        is_legal = not(ball.is_wide or ball.is_no_ball)

        # 3. Track latest progress state
        if progress:
            progress.striker_id = ball.batsman_id
            progress.non_striker_id = ball.non_striker_id
            progress.current_bowler_id = ball.bowler_id
            
            if is_legal:
                progress.current_ball += 1
                if progress.current_ball == 6:
                    progress.current_over += 1
                    progress.current_ball = 0
                    
            # Basic rotation for progress display (if runs odd -> switch striker)
            # This is approximate because real rotation is tracked per event by scorer clicking.
            # Usually 'Undo' reinstates the state before the undone ball.
            # But the 'events' loop here ends exactly AFTER the very last valid ball.
            # So the next UI state will require the user to pick striker/bowler if over changed or wicket fell anyway.
            
    await db.commit()
    return True


# ─────────────────────────────────────────────
# Career Stats Updater (PlayerStats)
# ─────────────────────────────────────────────

async def update_player_stats_for_match(match_id: int, db: AsyncSession) -> None:
    """
    Aggregate MatchPlayer rows for a completed match into PlayerStats.

    This is intentionally simple and idempotent-at-call-site: callers are
    expected to invoke it once when the match is marked completed.
    """
    mp_res = await db.execute(
        select(MatchPlayer).where(MatchPlayer.match_id == match_id)
    )
    match_players = mp_res.scalars().all()
    if not match_players:
        return

    for mp in match_players:
        ps_res = await db.execute(
            select(PlayerStats).where(PlayerStats.player_id == mp.player_id)
        )
        ps = ps_res.scalar_one_or_none()
        if not ps:
            ps = PlayerStats(player_id=mp.player_id)
            db.add(ps)

        ps.matches += 1
        ps.runs += mp.runs
        ps.balls_faced += mp.balls_faced
        ps.fours += mp.fours
        ps.sixes += mp.sixes

        ps.wickets += mp.wickets
        ps.balls_bowled += mp.balls_bowled
        ps.runs_conceded += mp.runs_conceded

