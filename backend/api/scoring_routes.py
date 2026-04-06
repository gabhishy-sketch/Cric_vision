from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select, and_
from typing import Optional

from database.connection import get_db
from database.models import Player, Match, BallEvent, Team
from services.scoring_service import (
    get_player_batting_stats, get_player_bowling_stats,
    compute_phase_analysis, compute_partnership_stats
)
from ai_models.win_probability import calculate_win_probability
from ai_models.player_classifier import (
    classify_player, calculate_rank_score,
    get_improvement_suggestions, get_captain_suggestions
)

router = APIRouter(prefix="/api/analytics", tags=["analytics"])


@router.get("/player/{player_id}")
async def get_player_analytics(player_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Player).where(Player.id == player_id))
    player = result.scalar_one_or_none()
    if not player:
        raise HTTPException(status_code=404, detail="Player not found")

    batting = await get_player_batting_stats(player_id, db)
    bowling = await get_player_bowling_stats(player_id, db)

    # Dot ball percentage (approximate)
    events_result = await db.execute(
        select(BallEvent).where(BallEvent.batsman_id == player_id)
    )
    events = events_result.scalars().all()
    dot_balls = sum(1 for e in events if e.runs == 0 and not e.is_wide and not e.is_no_ball)
    total_balls_faced = batting.get("balls_faced", 1)
    dot_pct = round(dot_balls / total_balls_faced * 100, 1) if total_balls_faced > 0 else 0

    boundary_balls = sum(1 for e in events if e.runs in [4, 6])
    boundary_pct = round(boundary_balls / total_balls_faced * 100, 1) if total_balls_faced > 0 else 0

    # AI classification
    classification = classify_player(
        batting_sr=batting.get("strike_rate", 0),
        batting_avg=batting.get("average", 0),
        bowling_economy=bowling.get("economy", 0),
        bowling_sr=bowling.get("strike_rate", 0),
        wickets=bowling.get("wickets", 0),
        runs=batting.get("total_runs", 0),
        role=player.player_role.value,
    )

    # Rank score
    rank_score = calculate_rank_score(
        runs=batting.get("total_runs", 0),
        batting_sr=batting.get("strike_rate", 0),
        batting_avg=batting.get("average", 0),
        wickets=bowling.get("wickets", 0),
        bowling_economy=bowling.get("economy", 0),
        matches=batting.get("matches", 1),
    )

    # Suggestions
    suggestions = get_improvement_suggestions(
        batting_sr=batting.get("strike_rate", 0),
        batting_avg=batting.get("average", 0),
        dot_ball_pct=dot_pct,
        economy=bowling.get("economy", 0),
        boundary_pct=boundary_pct,
        role=player.player_role.value,
    )

    # Update DB with classification and rank
    player.player_classification = classification
    player.composite_rank_score = rank_score
    await db.commit()

    return {
        "player_id": player_id,
        "name": player.name,
        "classification": classification,
        "rank_score": rank_score,
        "batting": batting,
        "bowling": bowling,
        "dot_ball_percentage": dot_pct,
        "boundary_percentage": boundary_pct,
        "improvement_suggestions": suggestions,
    }


@router.get("/match/{match_id}/win_probability")
async def get_win_probability(match_id: int, db: AsyncSession = Depends(get_db)):
    result = await db.execute(select(Match).where(Match.id == match_id))
    match = result.scalar_one_or_none()
    if not match:
        raise HTTPException(status_code=404, detail="Match not found")

    from services.scoring_service import compute_scorecard
    scorecard = await compute_scorecard(match_id, db)

    inn1 = scorecard.get("innings", {}).get("inning_1")
    inn2 = scorecard.get("innings", {}).get("inning_2")

    if not inn1 or not inn2:
        team_a_result = await db.execute(select(Team).where(Team.id == match.team_a_id))
        team_a = team_a_result.scalar_one_or_none()
        team_b_result = await db.execute(select(Team).where(Team.id == match.team_b_id))
        team_b = team_b_result.scalar_one_or_none()

        if inn1 and not inn2:
            return {
                "message": "First innings in progress",
                "team_a": {"name": team_a.name if team_a else "Team A", "probability": 50.0},
                "team_b": {"name": team_b.name if team_b else "Team B", "probability": 50.0},
            }
        return {"message": "Match not started yet"}

    target = inn1["total_runs"] + 1
    current_runs = inn2["total_runs"]
    wickets = inn2["wickets"]
    overs_str = inn2["overs"]
    parts = overs_str.split(".")
    overs_float = int(parts[0]) + int(parts[1]) / 6 if len(parts) == 2 else int(parts[0])

    prob = calculate_win_probability(
        current_runs=current_runs,
        wickets_fallen=wickets,
        overs_completed=overs_float,
        target=target,
        total_overs=match.overs,
    )

    # Identify which team is batting second
    batting_second_id = match.batting_first_id
    bowling_team_id = match.team_a_id if batting_second_id == match.team_b_id else match.team_b_id

    bat_result = await db.execute(select(Team).where(Team.id == batting_second_id))
    bat_team = bat_result.scalar_one_or_none()
    bowl_result = await db.execute(select(Team).where(Team.id == bowling_team_id))
    bowl_team = bowl_result.scalar_one_or_none()

    return {
        "batting_team": {
            "id": batting_second_id,
            "name": bat_team.name if bat_team else "Batting Team",
            "probability": prob["batting_team"],
        },
        "bowling_team": {
            "id": bowling_team_id,
            "name": bowl_team.name if bowl_team else "Bowling Team",
            "probability": prob["bowling_team"],
        },
        "details": prob,
    }


@router.get("/match/{match_id}/phase")
async def get_phase_analysis(match_id: int, inning: int = Query(1), db: AsyncSession = Depends(get_db)):
    return await compute_phase_analysis(match_id, inning, db)


@router.get("/match/{match_id}/partnerships")
async def get_partnerships(match_id: int, inning: int = Query(1), db: AsyncSession = Depends(get_db)):
    return await compute_partnership_stats(match_id, inning, db)


@router.get("/match/{match_id}/captain_assistant")
async def captain_assistant(
    match_id: int,
    batsman_id: int = Query(...),
    db: AsyncSession = Depends(get_db)
):
    # Get batsman classification
    p_result = await db.execute(select(Player).where(Player.id == batsman_id))
    player = p_result.scalar_one_or_none()
    classification = player.player_classification if player else "Unknown"

    match_result = await db.execute(select(Match).where(Match.id == match_id))
    match = match_result.scalar_one_or_none()

    from services.scoring_service import compute_scorecard
    scorecard = await compute_scorecard(match_id, db)
    inn = scorecard.get("innings", {}).get("inning_2") or scorecard.get("innings", {}).get("inning_1")

    overs_done = 0
    wickets = 0
    if inn:
        overs_str = inn.get("overs", "0.0")
        parts = overs_str.split(".")
        overs_done = int(parts[0])
        wickets = inn.get("wickets", 0)

    overs_remaining = (match.overs - overs_done) if match else 5
    wickets_remaining = 10 - wickets

    # Get available bowlers from bowling lineup
    bowlers_from_scorecard = inn.get("bowlers", []) if inn else []
    available_bowlers = [
        {"name": b["name"], "classification": "Medium Pacer", "economy": b.get("economy")}
        for b in bowlers_from_scorecard
    ]

    suggestions = get_captain_suggestions(
        batsman_id=batsman_id,
        batsman_classification=classification,
        available_bowlers=available_bowlers,
        overs_remaining=overs_remaining,
        wickets_remaining=wickets_remaining,
    )

    return {
        "batsman": player.name if player else f"Player {batsman_id}",
        "batsman_classification": classification,
        "suggestions": suggestions,
    }


@router.get("/team/{team_id}")
async def get_team_analytics(team_id: int, db: AsyncSession = Depends(get_db)):
    from services.scoring_service import get_team_stats
    result = await db.execute(select(Team).where(Team.id == team_id))
    team = result.scalar_one_or_none()
    if not team:
        raise HTTPException(status_code=404, detail="Team not found")

    stats = await get_team_stats(team_id, db)

    # Get match-by-match results for graph
    matches_result = await db.execute(
        select(Match).where(
            ((Match.team_a_id == team_id) | (Match.team_b_id == team_id)) &
            (Match.status == "completed")
        ).order_by(Match.match_date).limit(20)
    )
    matches = matches_result.scalars().all()

    match_history = []
    for m in matches:
        result_str = "W" if m.winner_id == team_id else "L"
        match_history.append({
            "match_id": m.id,
            "date": m.match_date.isoformat() if m.match_date else None,
            "result": result_str,
        })

    return {
        "team_id": team_id,
        "team_name": team.name,
        "stats": stats,
        "match_history": match_history,
    }
