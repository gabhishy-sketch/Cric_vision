"""
services/match_player_service.py

Per-match player statistics maintenance.

MatchPlayer rows are created when a playing XI is set for a match,
then incrementally updated as each ball is recorded.

This gives O(1) reads for:
- Career stat summaries
- Player match history
- Ghost player history (preserved before registration)
"""

from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import List, Optional

from database.models import MatchPlayer, BallEvent, DismissalType, Match, MatchStatus, MatchState, Innings


# ─────────────────────────────────────────────
# Set Playing XI
# ─────────────────────────────────────────────

async def set_playing_xi(
    match_id: int,
    team_id: int,
    player_ids: List[int],
    db: AsyncSession,
) -> List[MatchPlayer]:
    """
    Register the playing XI for a team in a match.
    Creates one MatchPlayer row per player (if not already exists).
    Safe to call multiple times — idempotent (UPSERT semantics).
    """
    created = []
    for position, player_id in enumerate(player_ids, start=1):
        # Check if row already exists
        existing_result = await db.execute(
            select(MatchPlayer).where(
                MatchPlayer.match_id == match_id,
                MatchPlayer.player_id == player_id,
            )
        )
        existing = existing_result.scalar_one_or_none()

        if existing:
            # Update team_id and position if re-submitted
            existing.team_id         = team_id
            existing.batting_position = position
            existing.is_playing_xi   = True
            created.append(existing)
        else:
            mp = MatchPlayer(
                match_id=match_id,
                player_id=player_id,
                team_id=team_id,
                batting_position=position,
                is_playing_xi=True,
            )
            db.add(mp)
            created.append(mp)

    await db.flush()
    return created


# ─────────────────────────────────────────────
# Update Stats From Ball Event
# ─────────────────────────────────────────────

async def update_player_match_stats(
    match_id: int,
    ball: BallEvent,
    db: AsyncSession,
) -> None:
    """
    Incrementally update MatchPlayer aggregate stats from a single BallEvent.
    Called immediately after each ball is saved.

    Handles:
    - Batsman runs/balls/boundaries
    - Bowler overs/runs/wickets/wides/no-balls
    - Fielder catches/run-outs/stumpings
    - Dismissal recording on batsman row
    """
    # ── Batsman update ─────────────────────────────────────────────────────
    batsman_mp = await _get_or_create_mp(match_id, ball.batsman_id, db)

    if not ball.is_wide:
        # Batsman faces ball only on legal deliveries (not wide, not no-ball)
        if not ball.is_no_ball:
            batsman_mp.balls_faced += 1

        # Batsman gets runs ONLY if not bye/leg-bye
        if not ball.is_bye and not ball.is_leg_bye:
            batsman_mp.runs += ball.runs
            if ball.runs == 4:
                batsman_mp.fours += 1
            if ball.runs == 6:
                batsman_mp.sixes += 1

    # Step 5.1: Wicket attribution using dismissed_player_id
    if ball.is_wicket and ball.dismissal_type:
        # Determine who got out
        if ball.dismissal_type == DismissalType.run_out:
            dismissed_id = ball.dismissed_player_id or ball.batsman_id  # fallback if NULL
        else:
            dismissed_id = ball.batsman_id  # non-runout = always striker

        dismissed_mp = await _get_or_create_mp(match_id, dismissed_id, db)
        dismissed_mp.is_out = True
        dismissed_mp.dismissal_type = ball.dismissal_type.value

    # ── Bowler update ──────────────────────────────────────────────────────
    bowler_mp = await _get_or_create_mp(match_id, ball.bowler_id, db)

    # Bowler charged for bat runs + extras, but NOT bye/leg-bye runs
    if ball.is_bye or ball.is_leg_bye:
        bowler_mp.runs_conceded += ball.extra_runs
    else:
        bowler_mp.runs_conceded += ball.runs + ball.extra_runs
    if ball.is_wide:
        bowler_mp.wides += 1
    elif ball.is_no_ball:
        bowler_mp.no_balls += 1
    else:
        # Legal ball — increment ball count and recalculate overs
        bowler_mp.balls_bowled += 1
        bowler_mp.overs_bowled  = bowler_mp.balls_bowled // 6 + (bowler_mp.balls_bowled % 6) / 10

    if ball.is_wicket and ball.dismissal_type not in (
        DismissalType.run_out, DismissalType.retired_hurt, DismissalType.obstructing
    ):
        bowler_mp.wickets += 1

    # ── Fielder update ─────────────────────────────────────────────────────
    if ball.is_wicket and ball.fielder_id:
        fielder_mp = await _get_or_create_mp(match_id, ball.fielder_id, db)

        if ball.dismissal_type == DismissalType.caught:
            fielder_mp.catches += 1
        elif ball.dismissal_type == DismissalType.run_out:
            fielder_mp.runouts += 1
        elif ball.dismissal_type == DismissalType.stumped:
            fielder_mp.stumpings += 1

    # No explicit flush — caller (record_ball) will commit the full transaction


# ─────────────────────────────────────────────
# Internal helper
# ─────────────────────────────────────────────

async def _get_or_create_mp(
    match_id: int,
    player_id: int,
    db: AsyncSession,
) -> MatchPlayer:
    """
    Get existing MatchPlayer row. Raises if player is not part of this match.
    Players MUST be added via set_squad (playing XI) before scoring begins.
    """
    result = await db.execute(
        select(MatchPlayer).where(
            MatchPlayer.match_id == match_id,
            MatchPlayer.player_id == player_id,
        )
    )
    mp = result.scalar_one_or_none()

    if mp is None:
        from fastapi import HTTPException
        raise HTTPException(
            status_code=400,
            detail=f"Player {player_id} is not part of match {match_id}. Set squad first."
        )

    return mp


# ─────────────────────────────────────────────
# Toss Service Logic
# ─────────────────────────────────────────────

async def conduct_toss_service(db: AsyncSession, match: Match, data):
    """
    Process Toss results, define batting strategies, initialize 1st Innings 
    and progress Match timeline to Live.
    """
    match.toss_winner_id = data.toss_winner_id
    match.toss_decision = data.decision

    if data.decision == "bat":
        match.batting_first_id = data.toss_winner_id
    else:
        # Determine opponent team
        if data.toss_winner_id == match.team_a_id:
            match.batting_first_id = match.team_b_id
        else:
            match.batting_first_id = match.team_a_id

    # Update state
    match.status = MatchStatus.live
    match.match_state = MatchState.innings_1
    
    # Initialize First Innings structurally saving dependencies
    innings = Innings(
        match_id=match.id,
        innings_number=1,
        batting_team_id=match.batting_first_id,
        bowling_team_id=match.team_b_id if match.batting_first_id == match.team_a_id else match.team_a_id,
        runs=0,
        wickets=0,
        overs=0.0,
        balls=0,
    )
    db.add(innings)

    await db.commit()
